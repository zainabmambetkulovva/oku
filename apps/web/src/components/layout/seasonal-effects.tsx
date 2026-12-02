'use client';

import { usePathname } from 'next/navigation';
import type { Season } from '@/lib/site-settings';

/** Положение и скорость «снежинок» и «звёзд» считаются по номеру, без случайных чисел (нет рассинхрона при загрузке). */
const items = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    left: (i * 37 + 11) % 100,
    delay: ((i * 53) % 90) / 10,
    duration: 9 + ((i * 29) % 70) / 10,
    size: 3 + ((i * 17) % 6),
    drift: ((i * 13) % 40) - 20,
  }));

const FLAKES = items(36);
const STARS = items(30);

/**
 * Праздничные эффекты поверх сайта: на Новый год идёт снег, в Рамадан мерцают звёзды
 * и висит полумесяц. Не мешают нажатиям; при «уменьшить движение» не показываются.
 * В админке не показываются.
 */
export function SeasonalEffects({ season }: { season: Season }) {
  const pathname = usePathname();
  if (!season || /\/admin(\/|$)/.test(pathname)) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
      data-testid={`season-${season}`}
    >
      {season === 'newyear' &&
        FLAKES.map((flake, index) => (
          <span
            key={index}
            className={`absolute -top-4 rounded-full bg-white shadow-[0_0_6px_rgb(255_255_255/0.9)] ${index % 3 === 0 ? 'hidden sm:block' : ''}`}
            style={{
              left: `${flake.left}%`,
              width: flake.size,
              height: flake.size,
              opacity: 0.85,
              animation: `snow-fall ${flake.duration + 6}s linear ${flake.delay}s infinite`,
              ['--drift' as string]: `${flake.drift}px`,
            }}
          />
        ))}
      {season === 'ramadan' && (
        <>
          <svg
            viewBox="0 0 64 64"
            className="absolute top-20 right-[6%] hidden size-16 text-gold drop-shadow-[0_0_10px_rgb(231_207_163/0.9)] sm:block"
            style={{ animation: 'star-twinkle 5s ease-in-out infinite' }}
          >
            <path d="M42 8a24 24 0 1 0 14 40A20 20 0 0 1 42 8z" fill="currentColor" />
          </svg>
          {STARS.map((star, index) => (
            <span
              key={index}
              className={`absolute text-gold ${index % 3 === 0 ? 'hidden sm:block' : ''}`}
              style={{
                left: `${star.left}%`,
                top: `${(index * 47 + 5) % 90}%`,
                fontSize: star.size * 2.2,
                animation: `star-twinkle ${star.duration / 2 + 2}s ease-in-out ${star.delay}s infinite`,
              }}
            >
              ✦
            </span>
          ))}
        </>
      )}
    </div>
  );
}
