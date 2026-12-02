'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { refreshSession, useAuth } from '@/lib/auth';
import { LogoBadge } from '../layout/logo';
import { useQuery } from '@tanstack/react-query';
import { adminApi } from '@/lib/admin-api';
import { TwoFactorBanner } from './two-factor-banner';
import { CloseIcon, MenuIcon } from '../ui/icons';

const NAV = [
  {
    href: '/admin',
    key: 'dashboard',
    icon: 'M4 13h6V4H4zm10 7h6V11h-6zM4 20h6v-4H4zm10-11h6V4h-6z',
  },
  {
    href: '/admin/home',
    key: 'home',
    icon: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  },
  {
    href: '/admin/notifications',
    key: 'notifications',
    icon: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8zM10 20a2 2 0 0 0 4 0',
  },
  {
    href: '/admin/orders',
    key: 'orders',
    icon: 'M6 6h15l-1.5 9h-12zM6 6 5 3H2m5 18a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm10 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  },
  {
    href: '/admin/payments',
    key: 'payments',
    icon: 'M3 6h18v12H3zM3 10h18M7 15h4',
  },
  {
    href: '/admin/books',
    key: 'books',
    icon: 'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13',
  },
  {
    href: '/admin/categories',
    key: 'categories',
    icon: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13 14h7v6h-7z',
  },
  {
    href: '/admin/audiobooks',
    key: 'audiobooks',
    icon: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zm13 0h3v6h-3z',
  },
  {
    href: '/admin/users',
    key: 'users',
    icon: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  },
  {
    href: '/admin/reviews',
    key: 'reviews',
    icon: 'M12 3l2.7 5.5 6 .9-4.4 4.2 1 6L12 16.8 6.7 19.6l1-6L3.3 9.4l6-.9z',
  },
  {
    href: '/admin/store-reviews',
    key: 'storeReviews',
    icon: 'M4 5h16v11H8l-4 4zM8 9h8M8 12h5',
  },
  {
    href: '/admin/quotes',
    key: 'quotes',
    icon: 'M7 7h4v4c0 3-1.5 5-4 6M15 7h4v4c0 3-1.5 5-4 6',
  },
  {
    href: '/admin/newsletter',
    key: 'newsletter',
    icon: 'M3 6h18v12H3zM3 6l9 7 9-7',
  },
  {
    href: '/admin/settings',
    key: 'settings',
    icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  },
  {
    href: '/admin/audit',
    key: 'audit',
    icon: 'M9 4h6l1 2h3v15H5V6h3zM9 11h6M9 15h6',
  },
] as const;

/** Число непрочитанных уведомлений рядом с пунктом меню (обновляется раз в 30 секунд). */
function UnreadBadge() {
  const unread = useQuery({
    queryKey: ['admin', 'unread'],
    queryFn: adminApi.unreadNotifications,
    refetchInterval: 30_000,
  });
  const count = unread.data?.unread ?? 0;
  if (count === 0) return null;
  return (
    <span
      className="ml-auto grid min-w-5 place-items-center rounded-full bg-[#b4442e] px-1.5 text-[0.65rem] font-bold text-white"
      data-testid="admin-unread"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

/**
 * Каркас админки: проверка входа и роли, меню слева (на телефоне — выдвижное),
 * язык и выход. Данные админки запрашиваются только после проверки.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('admin');
  const status = useAuth((state) => state.status);
  const user = useAuth((state) => state.user);
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (status === 'unknown') void refreshSession();
  }, [status]);

  useEffect(() => {
    if (status === 'guest') router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, pathname, router]);

  useEffect(() => setOpen(false), [pathname]);

  if (status !== 'authenticated') {
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-muted" role="status">
        {t('checking')}
      </div>
    );
  }
  if (user?.role !== 'ADMIN') {
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="card max-w-sm p-8">
          <p className="text-cocoa">{t('forbidden')}</p>
          <Link href="/" className="mt-4 inline-block text-sm font-semibold underline">
            {t('nav.toSite')}
          </Link>
        </div>
      </div>
    );
  }

  const active = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);

  const sidebar = (
    <nav aria-label={t('menu')} className="flex h-full flex-col gap-1 p-4">
      <Link href="/admin" className="mb-6 flex items-center gap-3 px-2">
        <LogoBadge className="size-10" />
        <span className="font-display text-lg text-cocoa">{t('title')}</span>
      </Link>
      {NAV.map(({ href, key, icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(href) ? 'page' : undefined}
          className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition ${active(href) ? 'bg-cocoa text-milk shadow-md' : 'text-ink/80 hover:bg-white/60'}`}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={icon} />
          </svg>
          {t(`nav.${key}`)}
          {key === 'notifications' && <UnreadBadge />}
        </Link>
      ))}
      <div className="mt-auto space-y-3 border-t border-sand/60 pt-4 text-sm">
        <p className="truncate px-2 text-xs text-muted" title={user.email}>
          {user.email}
        </p>
        <Link href="/" className="block rounded-2xl px-3 py-2 text-ink/80 hover:bg-white/60">
          {t('nav.toSite')}
        </Link>
      </div>
    </nav>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-white/50 bg-[#fbebdd]/70 backdrop-blur lg:block">
        {sidebar}
      </aside>
      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t('menu')}
        >
          <button
            type="button"
            className="absolute inset-0 bg-cocoa/40"
            aria-label={t('common.cancel')}
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 bg-milk shadow-xl">{sidebar}</aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/50 bg-milk/80 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={t('menu')}
            className="grid size-10 place-items-center rounded-full text-cocoa hover:bg-white/60"
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
          <span className="font-display text-lg text-cocoa">{t('title')}</span>
        </div>
        <main className="mx-auto w-full max-w-6xl p-4 pb-24 sm:p-8 sm:pb-28">
          {pathname !== '/admin' && (
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? router.back() : router.push('/admin'))}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-sm font-semibold text-cocoa shadow-sm hover:bg-beige"
            >
              ← {t('common.back')}
            </button>
          )}
          <TwoFactorBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
