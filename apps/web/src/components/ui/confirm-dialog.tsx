'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface ConfirmRequest {
  /** Вопрос, например «Отменить заказ?» */
  message: string;
  /** Пояснение под вопросом */
  details?: string;
  /** Надпись на кнопке подтверждения; по умолчанию «Да» */
  confirmLabel?: string;
  /** danger — красная кнопка для необратимых действий (удаление, блокировка) */
  tone?: 'default' | 'danger';
  resolve: (ok: boolean) => void;
}

const EVENT = 'oku:confirm';

/**
 * Окно подтверждения в стиле сайта вместо системного window.confirm (тот выглядит
 * как серое окно браузера с адресом сайта). Возвращает true, если человек подтвердил.
 *
 *   if (!(await confirmDialog({ message: t('cancelConfirm') }))) return;
 */
export function confirmDialog(request: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
  return new Promise((resolve) => {
    window.dispatchEvent(
      new CustomEvent<ConfirmRequest>(EVENT, { detail: { ...request, resolve } }),
    );
  });
}

/** Подключается один раз в макете (сайт и админка) и показывает запросы confirmDialog. */
export function ConfirmHost() {
  const t = useTranslations('confirm');
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onRequest = (event: Event) => {
      const next = (event as CustomEvent<ConfirmRequest>).detail;
      setRequest((current) => {
        current?.resolve(false);
        return next;
      });
    };
    window.addEventListener(EVENT, onRequest);
    return () => window.removeEventListener(EVENT, onRequest);
  }, []);

  useEffect(() => {
    if (!request) return;
    confirmButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const close = (ok: boolean) => {
    request?.resolve(ok);
    setRequest(null);
  };

  if (!request) return null;
  const danger = request.tone === 'danger';
  return createPortal(
    <div
      className="fixed inset-0 z-[80] grid place-items-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby={request.details ? 'confirm-text' : undefined}
    >
      {/* Клик мимо окна — отмена */}
      <div
        aria-hidden="true"
        onClick={() => close(false)}
        className="absolute inset-0 bg-cocoa/40 motion-safe:animate-[fade-in_0.2s_ease-out]"
      />
      <div className="relative w-full max-w-sm rounded-[1.6rem] border border-white/70 bg-[#fbf3e8] p-6 text-center shadow-2xl motion-safe:animate-[rise-in_0.25s_ease-out]">
        <h2
          id="confirm-title"
          className="font-display text-xl leading-snug font-semibold text-cocoa"
        >
          {request.message}
        </h2>
        {request.details && (
          <p id="confirm-text" className="mt-2 text-sm leading-relaxed text-ink/75">
            {request.details}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => close(false)}
            className="flex-1 rounded-full border border-cocoa/25 px-4 py-2.5 text-sm font-semibold text-cocoa transition hover:bg-white"
          >
            {t('cancel')}
          </button>
          <button
            ref={confirmButton}
            type="button"
            onClick={() => close(true)}
            className={`flex-1 rounded-full px-4 py-2.5 text-sm font-semibold text-milk transition ${
              danger ? 'bg-[#9a3a28] hover:bg-[#7f2e1f]' : 'bg-cocoa hover:bg-cocoa-500'
            }`}
          >
            {request.confirmLabel ?? t('yes')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
