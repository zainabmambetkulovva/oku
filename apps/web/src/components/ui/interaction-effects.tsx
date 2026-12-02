'use client';

import { useEffect, useRef } from 'react';

/**
 * Эффекты для мыши (только компьютер, без «уменьшить движение»):
 * — кнопки с классом .magnetic слегка тянутся к курсору;
 * — мягкий тёплый свет следует за курсором.
 */
export function InteractionEffects() {
  const light = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const trail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    let frame = 0;
    let active: HTMLElement | null = null;

    // Курсор: точка идёт за указателем сразу, кольцо — с мягким отставанием;
    // над ссылками и кнопками кольцо вырастает; при движении остаются крошечные искры
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let hover = false;
    let ringFrame = 0;
    let lastSpark = 0;
    const tick = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      if (ring.current) {
        ring.current.style.transform = `translate3d(${rx - 16}px, ${ry - 16}px, 0) scale(${hover ? 1.7 : 1})`;
        ring.current.style.opacity = '1';
      }
      ringFrame = requestAnimationFrame(tick);
    };
    ringFrame = requestAnimationFrame(tick);

    const spark = (px: number, py: number) => {
      const container = trail.current;
      if (!container || container.childElementCount > 14) return;
      const star = document.createElement('span');
      star.textContent = '✦';
      star.style.cssText = `position:absolute;left:${px}px;top:${py}px;font-size:${6 + Math.random() * 6}px;color:#c49a5e;--dx:${(Math.random() - 0.5) * 24}px;--dy:${8 + Math.random() * 14}px;animation:cursor-spark 0.8s ease-out forwards;`;
      container.appendChild(star);
      setTimeout(() => star.remove(), 850);
    };

    const release = () => {
      if (active) active.style.transform = '';
      active = null;
    };

    const onMove = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (dot.current) {
        dot.current.style.transform = `translate3d(${x - 3}px, ${y - 3}px, 0)`;
        dot.current.style.opacity = '1';
      }
      hover = Boolean(
        (event.target as HTMLElement | null)?.closest(
          'a, button, [role="button"], [role="option"], summary, label',
        ),
      );
      const now = performance.now();
      if (now - lastSpark > 90) {
        lastSpark = now;
        spark(x, y);
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (light.current) {
          light.current.style.transform = `translate3d(${event.clientX - 200}px, ${event.clientY - 200}px, 0)`;
          light.current.style.opacity = '1';
        }
        const target = (event.target as HTMLElement | null)?.closest<HTMLElement>('.magnetic');
        if (target !== active) release();
        if (!target) return;
        active = target;
        const rect = target.getBoundingClientRect();
        const dx = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
        const dy = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
        target.style.transform = `translate3d(${dx * 10}px, ${dy * 8}px, 0)`;
      });
    };
    const onLeave = () => {
      release();
      if (light.current) light.current.style.opacity = '0';
      if (dot.current) dot.current.style.opacity = '0';
      if (ring.current) ring.current.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(ringFrame);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      release();
    };
  }, []);

  return (
    <>
      <div
        ref={light}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-20 size-[400px] rounded-full opacity-0 mix-blend-soft-light transition-opacity duration-500"
        style={{ background: 'radial-gradient(circle, rgb(255 236 200 / 0.55), transparent 65%)' }}
      />
      <div
        ref={ring}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[95] size-8 rounded-full border border-gold/70 opacity-0 transition-[opacity] duration-300"
      />
      <div
        ref={dot}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-[95] size-1.5 rounded-full bg-gold opacity-0 shadow-[0_0_8px_rgb(231_207_163/0.9)]"
      />
      <div ref={trail} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[94]" />
    </>
  );
}
