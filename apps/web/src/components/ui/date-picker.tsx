'use client';

import { useLocale } from 'next-intl';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MONTHS = {
  ru: [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ],
  ky: [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ],
};
const WEEKDAYS = {
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  ky: ['Дш', 'Шш', 'Шр', 'Бш', 'Жм', 'Иш', 'Жк'],
};
const TEXT = {
  ru: {
    today: 'Сегодня',
    clear: 'Очистить',
    placeholder: 'дд.мм.гггг',
    prev: 'Предыдущий месяц',
    next: 'Следующий месяц',
  },
  ky: {
    today: 'Бүгүн',
    clear: 'Тазалоо',
    placeholder: 'кк.аа.жжжж',
    prev: 'Мурунку ай',
    next: 'Кийинки ай',
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function parse(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) } : null;
}

/**
 * Календарь в стиле сайта вместо системного выбора даты (он в каждом браузере разный).
 * Значение — строка «ГГГГ-ММ-ДД», как у <input type="date">.
 */
export function DatePicker({
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  const locale = (useLocale() === 'ky' ? 'ky' : 'ru') as 'ru' | 'ky';
  const t = TEXT[locale];
  const generated = useId();
  const selected = parse(value);
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({
    y: selected?.y ?? now.getFullYear(),
    m: selected?.m ?? now.getMonth(),
  });
  const [place, setPlace] = useState<{ left: number; top: number; up: boolean }>();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const up = window.innerHeight - rect.bottom < 360 && rect.top > 360;
      setPlace({
        left: Math.min(rect.left, window.innerWidth - 300),
        top: up ? rect.top : rect.bottom,
        up,
      });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const show = () => {
    const base = parse(value);
    setView({ y: base?.y ?? now.getFullYear(), m: base?.m ?? now.getMonth() });
    setOpen(true);
  };
  const move = (delta: number) =>
    setView(({ y, m }) => {
      const next = m + delta;
      return { y: y + Math.floor(next / 12), m: ((next % 12) + 12) % 12 };
    });
  const choose = (iso: string) => {
    onChange(iso);
    setOpen(false);
    button.current?.focus();
  };

  // Сетка месяца, неделя с понедельника
  const first = new Date(view.y, view.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
  const todayIso = toIso(now.getFullYear(), now.getMonth(), now.getDate());
  const label = selected
    ? `${pad(selected.d)}.${pad(selected.m + 1)}.${selected.y}`
    : t.placeholder;
  const arrow = 'grid size-8 place-items-center rounded-full text-cocoa transition hover:bg-beige';

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={button}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${generated}-panel`}
        onClick={() => (open ? setOpen(false) : show())}
        className={`flex w-full items-center justify-between gap-2 rounded-full border border-sand bg-white/75 px-4 py-2.5 text-left text-sm outline-none transition hover:border-gold/70 focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/30 ${open ? 'border-gold ring-2 ring-gold/30' : ''} ${selected ? 'text-ink' : 'text-muted'}`}
      >
        <span>{label}</span>
        <svg
          viewBox="0 0 20 20"
          className="size-4 shrink-0 text-cocoa/70"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
          <path d="M3 8.5h14M7 3v3M13 3v3" />
        </svg>
      </button>
      {open &&
        place &&
        createPortal(
          <div
            ref={panel}
            id={`${generated}-panel`}
            role="dialog"
            aria-label={ariaLabel}
            style={{
              left: place.left,
              ...(place.up
                ? { bottom: window.innerHeight - place.top + 6 }
                : { top: place.top + 6 }),
            }}
            className="fixed z-[90] w-72 rounded-2xl border border-white/80 bg-[#fbf3e8] p-3 shadow-[0_18px_40px_-14px_rgb(58_35_24/0.45)] motion-safe:animate-[rise-in_0.18s_ease-out]"
          >
            <div className="mb-2 flex items-center justify-between">
              <button type="button" className={arrow} onClick={() => move(-1)} aria-label={t.prev}>
                ‹
              </button>
              <p className="font-display text-base text-cocoa" aria-live="polite">
                {MONTHS[locale][view.m]} {view.y}
              </p>
              <button type="button" className={arrow} onClick={() => move(1)} aria-label={t.next}>
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
              {WEEKDAYS[locale].map((day) => (
                <span key={day} className="py-1 font-semibold text-muted">
                  {day}
                </span>
              ))}
              {cells.map((day, index) => {
                if (day === null) return <span key={`e${index}`} />;
                const iso = toIso(view.y, view.m, day);
                const isSelected = iso === value;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => choose(iso)}
                    aria-pressed={isSelected}
                    className={`mx-auto grid size-8 place-items-center rounded-full text-sm transition ${
                      isSelected
                        ? 'bg-cocoa font-semibold text-milk'
                        : iso === todayIso
                          ? 'border border-gold text-cocoa hover:bg-beige'
                          : 'text-ink hover:bg-beige'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between border-t border-sand/60 pt-2 text-xs font-semibold">
              <button
                type="button"
                className="text-cocoa underline"
                onClick={() => choose(todayIso)}
              >
                {t.today}
              </button>
              {value && (
                <button
                  type="button"
                  className="text-[#8a3524] underline"
                  onClick={() => choose('')}
                >
                  {t.clear}
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
