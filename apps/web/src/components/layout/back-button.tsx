'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';

/**
 * Кнопка «Назад» на каждой странице, кроме главной: возвращает на предыдущую страницу
 * сайта, а если человек открыл эту страницу первой (ссылка, установленное приложение) —
 * на главную.
 */
export function BackButton() {
  const t = useTranslations('nav');
  const router = useRouter();
  const pathname = usePathname();
  if (pathname === '/') return null;

  return (
    <div className="container-page pt-4 sm:pt-5" data-no-ar>
      <button
        type="button"
        onClick={() => {
          if (window.history.length > 1) router.back();
          else router.push('/');
        }}
        className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-semibold text-cocoa shadow-[0_6px_14px_-10px_rgb(58_35_24/0.4)] transition hover:bg-beige"
        data-testid="back-button"
      >
        <svg
          viewBox="0 0 20 20"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 4l-6 6 6 6" />
        </svg>
        {t('back')}
      </button>
    </div>
  );
}
