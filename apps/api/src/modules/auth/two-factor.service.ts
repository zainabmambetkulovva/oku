import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { hashToken } from './tokens';
import { TelegramService } from './telegram.service';

export const LOGIN_CODE_TTL_MS = 5 * 60 * 1000;
export const LINK_CODE_TTL_MS = 15 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;

const LINK_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Второй шаг входа администратора: 6-значный код приходит в Telegram-бот.
 * В базе хранится только хэш кода; код живёт 5 минут и принимается не более 5 раз.
 * Привязка Telegram: администратор получает короткий код и отправляет его боту,
 * сервер находит это сообщение и запоминает чат.
 */
@Injectable()
export class TwoFactorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly telegram: TelegramService,
  ) {}

  get configured(): boolean {
    return this.telegram.enabled;
  }

  /** Нужен ли второй шаг для этого пользователя. */
  required(user: { role: string; telegramChatId: string | null }): boolean {
    return user.role === 'ADMIN' && Boolean(user.telegramChatId) && this.telegram.enabled;
  }

  async status(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { telegramChatId: true, telegramUsername: true },
    });
    return {
      configured: this.telegram.enabled,
      botUsername: this.telegram.botUsername ?? null,
      linked: Boolean(user.telegramChatId),
      username: user.telegramUsername,
    };
  }

  // ─── Вход ─────────────────────────────────────────────────────────────────

  /** Создаёт код входа и отправляет его в Telegram. Возвращает id попытки. */
  async startLogin(userId: string, chatId: string): Promise<string> {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.authChallenge.deleteMany({ where: { userId, purpose: 'login' } });
    const challenge = await this.prisma.authChallenge.create({
      data: {
        userId,
        purpose: 'login',
        codeHash: hashToken(code),
        expiresAt: new Date(Date.now() + LOGIN_CODE_TTL_MS),
      },
    });
    try {
      await this.telegram.sendMessage(
        chatId,
        `OKU24: код входа в админ-панель — ${code}\nДействует 5 минут. Никому его не сообщайте.`,
      );
    } catch (error) {
      await this.prisma.authChallenge.delete({ where: { id: challenge.id } });
      throw error;
    }
    return challenge.id;
  }

  /** Проверяет код; возвращает id пользователя, если всё верно. */
  async verifyLogin(challengeId: string, code: string): Promise<string> {
    const challenge = await this.prisma.authChallenge.findUnique({ where: { id: challengeId } });
    if (
      !challenge ||
      challenge.purpose !== 'login' ||
      challenge.consumedAt ||
      challenge.expiresAt < new Date()
    ) {
      throw new UnauthorizedException('Code expired. Sign in again.');
    }
    if (challenge.attempts >= MAX_CODE_ATTEMPTS) {
      throw new HttpException('Too many attempts. Sign in again.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const { attempts } = await this.prisma.authChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
      select: { attempts: true },
    });
    if (!safeEqual(hashToken(code.trim()), challenge.codeHash)) {
      if (attempts >= MAX_CODE_ATTEMPTS) {
        await this.prisma.authChallenge.delete({ where: { id: challenge.id } });
      }
      throw new UnauthorizedException('Invalid code');
    }
    // Одноразовость: повторное применение того же кода невозможно
    const used = await this.prisma.authChallenge.updateMany({
      where: { id: challenge.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (used.count !== 1) throw new UnauthorizedException('Code expired. Sign in again.');
    return challenge.userId;
  }

  // ─── Привязка Telegram ─────────────────────────────────────────────────────

  async startLink(userId: string) {
    if (!this.telegram.enabled) throw new BadRequestException('Telegram bot is not configured');
    const bytes = randomBytes(8);
    const code = Array.from(bytes, (byte) => LINK_ALPHABET[byte % LINK_ALPHABET.length]).join('');
    await this.prisma.authChallenge.deleteMany({ where: { userId, purpose: 'telegram-link' } });
    const expiresAt = new Date(Date.now() + LINK_CODE_TTL_MS);
    await this.prisma.authChallenge.create({
      data: { userId, purpose: 'telegram-link', codeHash: hashToken(code), expiresAt },
    });
    return { code, botUsername: this.telegram.botUsername ?? null, expiresAt };
  }

  /** Ищет сообщение с кодом привязки в боте. linked=false — сообщение ещё не пришло. */
  async completeLink(userId: string): Promise<{ linked: boolean; username: string | null }> {
    const challenge = await this.prisma.authChallenge.findFirst({
      where: {
        userId,
        purpose: 'telegram-link',
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!challenge) throw new BadRequestException('Link code expired. Start again.');

    const messages = await this.telegram.recentMessages();
    const found = [...messages].reverse().find((message) => {
      const candidate = message.text
        .replace(/^\/start\s+/i, '')
        .trim()
        .toUpperCase();
      return candidate.length >= 6 && safeEqual(hashToken(candidate), challenge.codeHash);
    });
    if (!found) return { linked: false, username: null };

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { telegramChatId: found.chatId, telegramUsername: found.username },
      }),
      this.prisma.authChallenge.update({
        where: { id: challenge.id },
        data: { consumedAt: new Date() },
      }),
    ]);
    await this.telegram
      .sendMessage(
        found.chatId,
        'OKU24: Telegram подключён. Теперь при входе в админ-панель сюда будет приходить код.',
      )
      .catch(() => undefined);
    return { linked: true, username: found.username };
  }

  async unlink(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramChatId: null, telegramUsername: null },
    });
    await this.prisma.authChallenge.deleteMany({ where: { userId } });
  }
}
