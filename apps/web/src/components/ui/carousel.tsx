'use client';

import { useCallback, useEffect, useRef } from 'react';
import { ArrowRight } from './button';

/**
 * Лента карточек со стрелками, как в макете. Сама листается
 * (останавливается при наведении, фокусе и «уменьшить движение»), на телефоне —
 * пальцем. В конце возвращается к началу.
 */
export function Carousel({
  children,
  prevLabel,
  nextLabel,
  autoplay = 6500,
  className = '',
}: {
  children: React.ReactNode;
  prevLabel: string;
  nextLabel: string;
  /** Интервал автопрокрутки, мс; 0 — выключить */
  autoplay?: number;
  className?: string;
}) {
  const row = useRef<HTMLUListElement>(null);
  const paused = useRef(false);

  const frame = useRef(0);

  /** Плавная неспешная прокрутка: родная smooth слишком быстрая. */
  const glide = useCallback((to: number) => {
    const element = row.current;
    if (!element) return;
    cancelAnimationFrame(frame.current);
    const from = element.scrollLeft;
    const distance = to - from;
    const duration = Math.min(2600, 1400 + Math.abs(distance) * 0.6);
    const started = performance.now();
    const previous = element.style.scrollSnapType;
    element.style.scrollSnapType = 'none';
    const step = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased =
        progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      element.scrollLeft = from + distance * eased;
      if (progress < 1) frame.current = requestAnimationFrame(step);
      else element.style.scrollSnapType = previous;
    };
    frame.current = requestAnimationFrame(step);
  }, []);

  const scroll = useCallback(
    (direction: 1 | -1) => {
      const element = row.current;
      if (!element) return;
      const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 4;
      if (direction === 1 && atEnd) return glide(0);
      glide(Math.max(0, element.scrollLeft + direction * element.clientWidth * 0.5));
    },
    [glide],
  );

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    if (!autoplay || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!paused.current && !document.hidden) scroll(1);
    }, autoplay);
    return () => clearInterval(timer);
  }, [autoplay, scroll]);

  const arrow =
    'absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-milk/90 text-cocoa shadow-md transition hover:scale-110 hover:bg-white sm:grid';

  return (
    <div
      className={`relative min-w-0 ${className}`}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocusCapture={() => (paused.current = true)}
      onBlurCapture={() => (paused.current = false)}
      onTouchStart={() => (paused.current = true)}
    >
      <button
        type="button"
        onClick={() => scroll(-1)}
        aria-label={prevLabel}
        className={`${arrow} -left-5`}
      >
        <ArrowRight className="size-4 rotate-180" />
      </button>
      {/* Прокручиваемый ряд доступен с клавиатуры (стрелки), даже если в карточках нет ссылок */}
      <ul
        ref={row}
        tabIndex={0}
        className="scroll-row rounded-[1.6rem] outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
      >
        {children}
      </ul>
      <button
        type="button"
        onClick={() => scroll(1)}
        aria-label={nextLabel}
        className={`${arrow} -right-5`}
      >
        <ArrowRight className="size-4" />
      </button>
    </div>
  );
}
