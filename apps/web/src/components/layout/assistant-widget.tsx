'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { apiBaseUrl } from '@/lib/api';
import { formatPrice } from '@/lib/format';

interface Product {
  type: 'book' | 'audiobook';
  slug: string;
  title: string;
  author: string;
  price: number;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  products?: Product[];
}

/**
 * Помощник по подбору книг (ИИ). Кнопка показывается только если на сервере задан ключ;
 * рекомендует книги и аудиокниги из настоящего каталога со ссылками на карточки.
 */
export function AssistantWidget() {
  const t = useTranslations('assistant');
  const locale = useLocale();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`${apiBaseUrl()}/assistant/status`)
      .then((response) => (response.ok ? response.json() : null))
      .then((json: { data?: { enabled?: boolean } } | null) =>
        setEnabled(Boolean(json?.data?.enabled)),
      )
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages, busy, open]);

  if (!enabled) return null;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setFailed(null);
    try {
      const response = await fetch(`${apiBaseUrl()}/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          locale,
          messages: next.slice(-10).map(({ role, content }) => ({ role, content })),
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          details?: { reason?: string };
        } | null;
        throw new Error(body?.details?.reason ?? 'unavailable');
      }
      const json = (await response.json()) as { data: { text: string; products: Product[] } };
      setMessages([
        ...next,
        { role: 'assistant', ...{ content: json.data.text, products: json.data.products } },
      ]);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : 'unavailable');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('open')}
          data-testid="assistant-open"
          className="fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-[#c8955a] via-[#a8683a] to-[#6b3f26] px-5 py-3 text-sm font-semibold text-milk shadow-[0_14px_28px_-12px_rgb(58_35_24/0.7)] transition hover:brightness-110"
        >
          <span aria-hidden="true">✦</span>
          {t('button')}
        </button>
      )}
      {open && (
        <section
          role="dialog"
          aria-label={t('title')}
          data-no-ar
          className="fixed right-3 bottom-3 z-[75] flex h-[min(34rem,calc(100dvh-1.5rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[1.6rem] border border-white/80 bg-[#fbf3e8] shadow-2xl"
        >
          <header className="flex items-center justify-between gap-3 bg-cocoa px-4 py-3 text-milk">
            <div>
              <p className="font-display text-lg leading-tight">{t('title')}</p>
              <p className="text-xs text-milk/70">{t('subtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('close')}
              className="grid size-9 place-items-center rounded-full hover:bg-white/15"
            >
              ✕
            </button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white/80 px-3.5 py-2.5 text-sm leading-snug text-ink">
              {t('greeting')}
            </p>
            {messages.map((message, index) => (
              <div key={index} className={message.role === 'user' ? 'flex justify-end' : ''}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-snug whitespace-pre-wrap ${
                    message.role === 'user'
                      ? 'rounded-tr-sm bg-cocoa text-milk'
                      : 'rounded-tl-sm bg-white/80 text-ink'
                  }`}
                >
                  {message.content}
                  {message.products && message.products.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {message.products.map((product) => (
                        <li key={`${product.type}-${product.slug}`}>
                          <Link
                            href={`/${product.type === 'book' ? 'books' : 'audiobooks'}/${product.slug}`}
                            onClick={() => setOpen(false)}
                            className="block rounded-xl border border-sand bg-[#fbf3e8] px-3 py-2 hover:bg-beige"
                          >
                            <span className="block font-semibold text-cocoa">
                              {product.type === 'audiobook' ? '🎧 ' : ''}
                              {product.title}
                            </span>
                            <span className="text-xs text-ink/70">
                              {product.author} · {formatPrice(product.price)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {busy && <p className="animate-pulse text-sm text-muted">{t('thinking')}</p>}
            {failed && (
              <div className="text-sm text-[#8a3524]">
                <p>{t('error')}</p>
                {['invalid_key', 'billing', 'model', 'api_disabled', 'forbidden'].includes(
                  failed,
                ) && <p className="mt-1 text-xs text-ink/60">{t(`reason.${failed}`)}</p>}
              </div>
            )}
            <div ref={end} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-sand/70 p-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={1000}
              placeholder={t('placeholder')}
              aria-label={t('placeholder')}
              className="min-w-0 flex-1 rounded-full border border-sand bg-white/80 px-4 py-2.5 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="rounded-full bg-cocoa px-4 text-sm font-semibold text-milk disabled:opacity-50"
            >
              {t('send')}
            </button>
          </form>
        </section>
      )}
    </>
  );
}
