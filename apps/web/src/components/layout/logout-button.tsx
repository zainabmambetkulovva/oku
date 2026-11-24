'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from '@/i18n/navigation';
import { logout } from '@/lib/auth';

const EVENT = 'oku:logout-request';

/**
 * Попросить подтверждение выхода. Кнопки «Выйти» (меню в шапке, меню на телефоне,
 * кабинет) только вызывают это окно: сами меню при этом закрываются, а окно живёт
 * в общем макете сайта и не пропадает вместе с ними.
 */
export function requestLogout() {
  window.dispatchEvent(new Event(EVENT));
}

/**
 * Окно «Выйти из аккаунта?» в стиле сайта. После подтверждения — выход и переход
 * на главную. Esc или клик мимо окна — отмена.
 */
export function LogoutDialog() {
  const t = useTranslations('auth.account');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const confirmButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);

  useEffect(() => {
    if (!open) return;
    confirmButton.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const confirm = async () => {
    setBusy(true);
    try {
      await logout();
    } finally {
      setBusy(false);
      setOpen(false);
      router.push('/');
    }
  };

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[70] grid place-items-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="logout-title"
      aria-describedby="logout-text"
    >
      {/* Клик мимо окна — отмена (для клавиатуры — Esc и кнопка «Отмена») */}
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-cocoa/40 motion-safe:animate-[fade-in_0.2s_ease-out]"
      />
      <div className="relative w-full max-w-sm rounded-[1.6rem] border border-white/70 bg-[#fbf3e8] p-6 text-center shadow-2xl motion-safe:animate-[rise-in_0.25s_ease-out]">
        <h2 id="logout-title" className="font-display text-xl font-semibold text-cocoa">
          {t('logoutConfirmTitle')}
        </h2>
        <p id="logout-text" className="mt-2 text-sm leading-relaxed text-ink/75">
          {t('logoutConfirmText')}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex-1 rounded-full border border-cocoa/25 px-4 py-2.5 text-sm font-semibold text-cocoa transition hover:bg-white"
          >
            {t('cancel')}
          </button>
          <button
            ref={confirmButton}
            type="button"
            disabled={busy}
            onClick={() => void confirm()}
            className="flex-1 rounded-full bg-cocoa px-4 py-2.5 text-sm font-semibold text-milk transition hover:bg-cocoa-500 disabled:opacity-60"
          >
            {t('logoutConfirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
