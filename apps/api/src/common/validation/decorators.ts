import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsByteLength, IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt учитывает только первые 72 байта пароля — длиннее не принимаем */
export const PASSWORD_MAX_BYTES = 72;

/** Убирает пробелы по краям строки. */
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

/** E-mail: обрезка пробелов, нижний регистр, проверка формата. */
export const IsNormalizedEmail = () =>
  applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)),
    IsEmail({}, { message: 'email must be a valid e-mail address' }),
    MaxLength(254),
  );

/** Пароль: от 8 символов, не больше 72 байт, хотя бы одна буква и одна цифра. */
export const IsStrongPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, {
      message: `password must be at least ${PASSWORD_MIN_LENGTH} characters long`,
    }),
    IsByteLength(0, PASSWORD_MAX_BYTES, {
      message: `password must be at most ${PASSWORD_MAX_BYTES} bytes long`,
    }),
    Matches(/\p{L}/u, { message: 'password must contain at least one letter' }),
    Matches(/\d/, { message: 'password must contain at least one digit' }),
  );

/**
 * Кыргызский номер в едином виде «+996 700 123 456», как бы его ни ввели:
 * 0700123456, 700 123 456, 996700123456, +996 (700) 12-34-56. Остальные номера
 * (зарубежные) оставляются как есть.
 */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const local =
    digits.length === 12 && digits.startsWith('996')
      ? digits.slice(3)
      : digits.length === 10 && digits.startsWith('0')
        ? digits.slice(1)
        : digits.length === 9
          ? digits
          : null;
  if (!local) return value.trim();
  return `+996 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

/** Телефон: цифры, пробелы, дефисы, скобки и необязательный «+» в начале. */
export const IsPhone = () =>
  applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? normalizePhone(value) : value)),
    IsString(),
    Matches(/^\+?[0-9\s\-()]{7,20}$/, { message: 'phone must be a valid phone number' }),
  );
