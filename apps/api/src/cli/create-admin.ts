/**
 * Первоначальная настройка: назначает администратора (спецификация БД, п. 3.2).
 * Через API назначить себя администратором нельзя — только этой командой на сервере.
 *
 *   pnpm admin:create --email owner@oku24.kg                      # существующий пользователь
 *   pnpm admin:create --email owner@oku24.kg --password 'Secret123' # создать нового
 *   pnpm admin:create --email owner@oku24.kg --reset-password       # новый пароль (из ADMIN_PASSWORD)
 *
 * Пароль можно передать и через переменную ADMIN_PASSWORD — так он не попадает
 * в строку команды (её печатают pnpm и логи CI).
 *
 * В production (после сборки): node dist/cli/create-admin.js --email ...
 */
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcrypt';

const BCRYPT_ROUNDS = 12;

export interface CreateAdminResult {
  email: string;
  created: boolean;
  /** Пароль существующего пользователя был заменён (--reset-password) */
  passwordReset?: boolean;
}

function assertStrongPassword(password: string): void {
  if (password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
    throw new Error('Password must be at least 8 characters and contain a letter and a digit');
  }
}

export async function createAdmin(
  prisma: PrismaClient,
  options: {
    email: string;
    password?: string;
    resetPassword?: boolean;
    /** Потерян доступ к Telegram: отключить код при входе */
    disableTwoFactor?: boolean;
  },
): Promise<CreateAdminResult> {
  const email = options.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`Invalid e-mail: ${options.email}`);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    const resetPassword = Boolean(options.resetPassword);
    if (resetPassword && !options.password) {
      throw new Error('--reset-password needs a password (--password or ADMIN_PASSWORD)');
    }
    if (resetPassword && options.password) assertStrongPassword(options.password);

    await prisma.user.update({
      where: { id: existing.id },
      // Владелец сам назначает администратора по этой почте — считаем её подтверждённой
      data: {
        role: 'ADMIN',
        status: 'ACTIVE',
        deletedAt: null,
        emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
        // Забытый пароль: задаём новый, снимаем блокировку после неудачных попыток
        ...(resetPassword &&
          options.password && {
            passwordHash: await hash(options.password, BCRYPT_ROUNDS),
            failedLoginAttempts: 0,
            lockedUntil: null,
          }),
        ...(options.disableTwoFactor && { telegramChatId: null, telegramUsername: null }),
      },
    });
    if (resetPassword) {
      // Старые входы со старым паролем завершаются
      await prisma.session.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { email, created: false, ...(resetPassword && { passwordReset: true }) };
  }

  if (!options.password) {
    throw new Error(`User ${email} not found: register first or pass --password`);
  }
  const password = options.password;
  assertStrongPassword(password);

  await prisma.user.create({
    data: {
      email,
      passwordHash: await hash(password, BCRYPT_ROUNDS),
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  return { email, created: true };
}

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
  const email = argument('email');
  if (!email) {
    throw new Error(
      'Usage: admin:create --email <email> [--password <password>] (or ADMIN_PASSWORD env)',
    );
  }
  const prisma = new PrismaClient();
  try {
    const password = argument('password') ?? (process.env.ADMIN_PASSWORD || undefined);
    const resetPassword = process.argv.includes('--reset-password');
    const disableTwoFactor = process.argv.includes('--disable-2fa');
    const result = await createAdmin(prisma, { email, password, resetPassword, disableTwoFactor });
    console.log(
      result.created
        ? `Administrator ${result.email} created`
        : result.passwordReset
          ? `User ${result.email} is now an administrator, password changed`
          : `User ${result.email} is now an administrator`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
