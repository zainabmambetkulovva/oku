'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { LOCALE_LABELS, routing, type Locale } from '@/i18n/routing';

/** KG | RU | EN — как в макете. Ссылки обычные, поэтому работают и без JavaScript. */
export function LanguageSwitcher({
  className = '',
  tone = 'light',
}: {
  className?: string;
  /** dark — на тёмном фоне (подвал) */
  tone?: 'light' | 'dark';
}) {
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const t = useTranslations('nav');

  return (
    <nav
      aria-label={t('language')}
      className={`flex w-fit items-center gap-0.5 rounded-full p-1 text-xs font-semibold ${tone === 'dark' ? 'bg-white/10' : 'bg-cocoa/8'} ${className}`}
    >
      {routing.locales.map((code) => (
        <a
          key={code}
          href={`/${code}${pathname === '/' ? '' : pathname}`}
          hrefLang={code}
          lang={code}
          aria-current={code === locale ? 'true' : undefined}
          className={`rounded-full px-3 py-1.5 transition ${
            code === locale
              ? tone === 'dark'
                ? 'bg-milk text-cocoa shadow-sm'
                : 'bg-cocoa text-milk shadow-sm'
              : tone === 'dark'
                ? 'text-milk hover:bg-white/10'
                : 'text-cocoa hover:bg-cocoa/10'
          }`}
        >
          {LOCALE_LABELS[code]}
        </a>
      ))}
    </nav>
  );
}
