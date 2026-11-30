'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { authFetch, refreshSession, useAuth } from '@/lib/auth';
import { requestLogout } from './logout-button';
import { useUnreadCount } from '../account/use-account';
import { UserIcon } from '../ui/icons';

/** Кабинет в шапке: гостю — ссылка на вход, покупателю — меню с выходом. */
export function AccountMenu({ className }: { className: string }) {
  const t = useTranslations('auth.account');
  const tn = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const { status, user } = useAuth();
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();
  const [resent, setResent] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === 'unknown') void refreshSession();
  }, [status]);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !box.current?.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (status !== 'authenticated' || !user) {
    const next =
      pathname.startsWith('/login') || pathname === '/'
        ? ''
        : `?next=${encodeURIComponent(pathname)}`;
    return (
      <Link
        href={`/login${next}`}
        className={className}
        aria-label={tn('account')}
        data-testid="account-link"
      >
        <span className="xl:hidden">
          <UserIcon />
        </span>
        <span className="hidden items-center gap-1.5 xl:inline-flex">
          {tn('account')}
          <span aria-hidden="true">↗</span>
        </span>
      </Link>
    );
  }

  const name = user.firstName || user.email.split('@')[0];
  const item = 'block rounded-xl px-3 py-2 text-sm text-ink hover:bg-cocoa-100';

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        className={className}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
        data-testid="account-menu"
      >
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-gradient-to-br from-[#e7cfa3] to-[#c49a5e] text-sm font-semibold text-white xl:bg-white/25 xl:from-transparent xl:to-transparent"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden max-w-28 truncate xl:inline">{name}</span>
        <span className="sr-only xl:hidden">{t('menu')}</span>
        {unread > 0 && (
          <span
            className="absolute top-1 right-1 size-2.5 rounded-full bg-[#b4442e] ring-2 ring-milk"
            aria-hidden="true"
          />
        )}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-64 rounded-2xl border border-white/60 bg-milk p-2 shadow-[var(--shadow-card)]"
        >
          <p className="px-3 pt-2 text-sm font-semibold text-cocoa">{t('hello', { name })}</p>
          <p className="truncate px-3 pb-2 text-xs text-muted">{user.email}</p>
          {!user.emailVerified && (
            <div className="mx-1 mb-2 rounded-xl bg-[#f6e3c3] px-3 py-2 text-xs text-[#7a4a12]">
              {t('unverified')}
              <button
                type="button"
                disabled={resent}
                onClick={async () => {
                  await authFetch('/auth/resend-verification', {
                    method: 'POST',
                    body: JSON.stringify({ locale }),
                  }).catch(() => undefined);
                  setResent(true);
                }}
                className="mt-1 block font-semibold underline disabled:no-underline"
              >
                {resent ? t('resent') : t('resend')}
              </button>
            </div>
          )}
          <Link href="/account" role="menuitem" className={item}>
            {t('dashboard')}
          </Link>
          <Link href="/account/orders" role="menuitem" className={item}>
            {t('orders')}
          </Link>
          <Link href="/account/audiobooks" role="menuitem" className={item}>
            {t('audiobooks')}
          </Link>
          <Link
            href="/account/notifications"
            role="menuitem"
            className={`${item} flex justify-between`}
          >
            {t('notifications')}
            {unread > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-cocoa px-1.5 text-[0.65rem] font-bold text-milk">
                {unread}
              </span>
            )}
          </Link>
          <Link href="/favorites" role="menuitem" className={item}>
            {t('favorites')}
          </Link>
          {user.role === 'ADMIN' && (
            <Link href="/admin" role="menuitem" className={item}>
              {t('admin')}
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              requestLogout();
            }}
            className={`${item} w-full text-left text-[#8a3524]`}
          >
            {t('logout')}
          </button>
        </div>
      )}
    </div>
  );
}
