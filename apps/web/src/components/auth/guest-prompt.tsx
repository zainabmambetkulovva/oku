'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { readingRoom } from '@/assets/illustrations';
import { Link } from '@/i18n/navigation';
import { Sparkle } from '../ornaments/decor';
import { ArrowRight, buttonClasses } from '../ui/button';
import { HeadphonesIcon, HeartIcon, TruckIcon } from '../ui/icons';

/**
 * Приглашение войти для гостя на страницах, где нужен аккаунт (кабинет, заказ,
 * оформление): книга-иллюстрация, зачем входить, кнопки «Войти» и «Создать аккаунт».
 * После входа или регистрации человек возвращается на ту же страницу (next).
 */
export function GuestPrompt({ reason, next }: { reason: string; next: string }) {
  const t = useTranslations('guestPrompt');
  const query = `?next=${encodeURIComponent(next)}`;
  const perks = [
    { key: 'orders', Icon: TruckIcon },
    { key: 'audiobooks', Icon: HeadphonesIcon },
    { key: 'favorites', Icon: HeartIcon },
  ] as const;

  return (
    <section
      className="container-page grid items-center gap-8 py-10 lg:grid-cols-[0.9fr_1.1fr] lg:py-16"
      aria-labelledby="guest-title"
      data-testid="guest-prompt"
    >
      <div className="relative mx-auto w-full max-w-md lg:max-w-xl" aria-hidden="true">
        <div className="absolute inset-[8%] -z-10 rounded-full bg-[radial-gradient(circle,rgb(232_196_143/0.55),transparent_70%)]" />
        <Image
          src={readingRoom}
          alt=""
          width={1100}
          height={519}
          sizes="(min-width: 1024px) 28rem, 80vw"
          className="h-auto w-full drop-shadow-[0_20px_26px_rgb(91_56_30/0.3)]"
        />
      </div>

      <div className="card relative p-7 sm:p-9">
        <p className="eyebrow flex items-center gap-2">
          <Sparkle className="size-4 text-gold" />
          {t('eyebrow')}
        </p>
        <h1
          id="guest-title"
          className="mt-3 text-[1.9rem] leading-tight font-medium text-cocoa sm:text-[2.3rem]"
        >
          {t('title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink/75">{reason}</p>

        <ul className="mt-6 grid gap-3">
          {perks.map(({ key, Icon }) => (
            <li key={key} className="flex items-center gap-3 text-sm text-ink/85">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold/20 text-cocoa">
                <Icon className="size-4" />
              </span>
              {t(`perks.${key}`)}
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/login${query}`} className={buttonClasses('primary', 'magnetic px-7')}>
            {t('login')} <ArrowRight />
          </Link>
          <Link href={`/register${query}`} className={buttonClasses('outline', 'magnetic px-7')}>
            {t('register')}
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted">{t('free')}</p>
      </div>
    </section>
  );
}
