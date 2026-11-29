'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { adminApi } from '@/lib/admin-api';

/** Напоминание администратору подключить код из Telegram, пока вход защищён только паролем. */
export function TwoFactorBanner() {
  const t = useTranslations('admin.security');
  const pathname = usePathname();
  const status = useQuery({
    queryKey: ['admin', '2fa'],
    queryFn: adminApi.telegramStatus,
    staleTime: 60_000,
  });
  if (!status.data?.configured || status.data.linked || pathname.startsWith('/admin/security')) {
    return null;
  }
  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-[#f6e3c3] px-4 py-3 text-sm text-[#6b4210]"
    >
      <span>{t('banner')}</span>
      <Link
        href="/admin/security"
        className="rounded-full bg-cocoa px-4 py-1.5 font-semibold text-milk hover:bg-cocoa-500"
      >
        {t('connect')}
      </Link>
    </div>
  );
}
