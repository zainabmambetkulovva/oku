import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../config/env';

export interface TelegramChat {
  chatId: string;
  username: string | null;
  text: string;
}

interface TelegramUpdate {
  message?: {
    text?: string;
    chat?: { id: number; type?: string };
    from?: { username?: string };
  };
}

/**
 * Минимальный клиент Telegram Bot API: отправка сообщения и чтение входящих (getUpdates).
 * Токен бота — переменная окружения TELEGRAM_BOT_TOKEN, в код и логи он не попадает.
 */
@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly token: string | undefined;
  readonly botUsername: string | undefined;

  constructor(config: ConfigService<Env, true>) {
    this.token = config.get('TELEGRAM_BOT_TOKEN', { infer: true }) || undefined;
    this.botUsername =
      (config.get('TELEGRAM_BOT_USERNAME', { infer: true }) || '').replace(/^@/, '') || undefined;
  }

  get enabled(): boolean {
    return Boolean(this.token);
  }

  private async call<T>(method: string, body: Record<string, unknown>): Promise<T> {
    if (!this.token) throw new ServiceUnavailableException('Telegram is not configured');
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      result?: T;
      description?: string;
    } | null;
    if (!response.ok || !payload?.ok) {
      // В сообщение не попадает URL с токеном
      this.logger.warn(`Telegram ${method} failed: ${payload?.description ?? response.status}`);
      throw new ServiceUnavailableException('Telegram request failed');
    }
    return payload.result as T;
  }

  async sendMessage(chatId: string, text: string): Promise<void> {
    await this.call('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true });
  }

  /** Последние личные сообщения боту (за последние сутки, до 100 штук). */
  async recentMessages(): Promise<TelegramChat[]> {
    const updates = await this.call<TelegramUpdate[]>('getUpdates', {
      limit: 100,
      timeout: 0,
      allowed_updates: ['message'],
    });
    return updates.flatMap((update) => {
      const message = update.message;
      if (!message?.text || !message.chat || message.chat.type !== 'private') return [];
      return [
        {
          chatId: String(message.chat.id),
          username: message.from?.username ?? null,
          text: message.text.trim(),
        },
      ];
    });
  }
}
