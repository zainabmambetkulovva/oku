'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption {
  value: string;
  label: string;
}

/**
 * Выпадающий список в стиле сайта (вместо системного <select>, который в каждом
 * браузере выглядит по-своему). Кнопка как поле ввода, список — тёплая карточка
 * с золотой отметкой выбранного. Клавиатура: стрелки, Home/End, Enter/пробел, Esc,
 * быстрый переход по первой букве. Для экранных дикторов — combobox + listbox.
 */
export function Select({
  value,
  onChange,
  options,
  ariaLabel,
  name,
  id,
  className = '',
  size = 'md',
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Подпись, если поле не внутри <label> */
  ariaLabel?: string;
  /** Скрытое поле для отправки формы */
  name?: string;
  id?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const generated = useId();
  const listId = `${id ?? generated}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  // Список рисуется поверх страницы (портал в body с fixed-позицией): иначе соседние
  // карточки с анимацией или overflow обрезали его и закрывали собой
  const [place, setPlace] = useState<{ left: number; top: number; width: number; up: boolean }>();

  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = button.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom;
      const up = below < 300 && rect.top > below;
      setPlace({ left: rect.left, top: up ? rect.top : rect.bottom, width: rect.width, up });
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
      if (!root.current?.contains(target) && !list.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    setOpen(false);
    button.current?.focus();
    if (option && option.value !== value) onChange(option.value);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        show();
      }
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive((index) => Math.min(last, index + 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((index) => Math.max(0, index - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        event.preventDefault();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        if (event.key.length === 1) {
          const letter = event.key.toLowerCase();
          const found = options.findIndex(
            (option, index) => index > active && option.label.toLowerCase().startsWith(letter),
          );
          const fallback = options.findIndex((option) =>
            option.label.toLowerCase().startsWith(letter),
          );
          const next = found >= 0 ? found : fallback;
          if (next >= 0) setActive(next);
        }
    }
  };

  const sizing = size === 'sm' ? 'px-3 py-1.5 text-xs font-semibold' : 'px-4 py-2.5 text-sm';

  return (
    <div ref={root} className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        ref={button}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-full border border-sand bg-white/75 text-left text-ink outline-none transition hover:border-gold/70 focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/30 ${sizing} ${open ? 'border-gold ring-2 ring-gold/30' : ''}`}
      >
        <span className="truncate">{selected?.label}</span>
        <svg
          viewBox="0 0 20 20"
          className={`size-4 shrink-0 text-cocoa/70 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 8l5 5 5-5" />
        </svg>
      </button>
      {open &&
        place &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              left: place.left,
              minWidth: place.width,
              ...(place.up
                ? { bottom: window.innerHeight - place.top + 6 }
                : { top: place.top + 6 }),
            }}
            className="fixed z-[90] max-h-72 overflow-y-auto overscroll-contain rounded-2xl border border-white/80 bg-[#fbf3e8] p-1.5 shadow-[0_18px_40px_-14px_rgb(58_35_24/0.45)] motion-safe:animate-[rise-in_0.18s_ease-out] [scrollbar-color:var(--color-sand)_transparent] [scrollbar-width:thin]"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  onPointerEnter={() => setActive(index)}
                  onClick={(event) => {
                    // Список может стоять внутри <label>: без этого клик «доходит» до
                    // подписи, та нажимает кнопку, и список сразу открывается снова
                    event.preventDefault();
                    choose(index);
                  }}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm whitespace-nowrap transition-colors ${
                    index === active ? 'bg-beige text-cocoa' : 'text-ink/85'
                  } ${isSelected ? 'font-semibold' : ''}`}
                >
                  {option.label}
                  {isSelected && (
                    <svg
                      viewBox="0 0 20 20"
                      className="size-4 text-gold-dark"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
}
