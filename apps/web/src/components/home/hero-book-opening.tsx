import type { CSSProperties } from 'react';

/**
 * Книга раскрывается, как на иллюстрации-образце: сначала лежит закрытой, потом
 * обложка поворачивается вокруг корешка, страницы веером поднимаются и перелистываются.
 * Рисунок — SVG; повороты считаются вокруг корешка (330, 296). После раскрытия
 * сборка плавно исчезает, и появляется книга-мир (hero-stage).
 */
const SPINE = '330px 296px';

const base: CSSProperties = { transformBox: 'view-box', transformOrigin: SPINE };

function anim(name: string, duration: number, delay: number, to: number): CSSProperties {
  return {
    ...base,
    animation: `${name} ${duration}s cubic-bezier(0.4, 0, 0.2, 1) ${delay}s both`,
    ['--to' as string]: `${to}deg`,
  };
}

/** Тонкий изогнутый лист, прикреплённый к корешку и направленный влево. */
const PAGE = 'M330 295 C 262 232 150 236 56 286 C 150 276 254 288 330 297 Z';

export function HeroBookOpening() {
  const leftFan = [
    { to: 26, delay: 1.2, fill: '#d9d1c1' },
    { to: 44, delay: 1.45, fill: '#e6dfcf' },
    { to: 64, delay: 1.7, fill: '#cfc6b4' },
  ];
  const rightFan = [
    { to: -20, delay: 2.1, fill: '#e6dfcf' },
    { to: -36, delay: 2.3, fill: '#d9d1c1' },
  ];

  return (
    <svg
      viewBox="0 0 660 330"
      className="size-full"
      aria-hidden="true"
      style={{ animation: 'hb-fade 4.1s linear both' }}
    >
      {/* Правая половина: обложка и блок страниц (страницы видны, когда обложка поднялась) */}
      <path d="M330 296 H612 a8 8 0 0 1 0 12 H330 Z" fill="#5b2d8a" />
      <g style={{ animation: 'hbk-appear 4s linear both' }}>
        <path d="M330 296 V274 Q470 268 600 280 L606 296 Z" fill="#f6f1dd" />
        <path
          d="M338 291 Q470 286 596 291 M338 287 Q470 282 592 287"
          stroke="#d7ccae"
          strokeWidth="1.4"
          fill="none"
        />
      </g>

      {/* Левая половина: поворачивается из положения «лежит на правой» */}
      <g style={anim('hbk-open', 1.9, 0.5, 0)}>
        <path d="M330 296 H48 a8 8 0 0 0 0 12 H330 Z" fill="#6b36a0" />
      </g>
      <g style={{ ...anim('hbk-open', 1.9, 0.5, 0), opacity: 1 }}>
        <g style={{ animation: 'hbk-appear 3.4s linear both' }}>
          <path d="M330 296 V274 Q190 268 60 280 L54 296 Z" fill="#f6f1dd" />
          <path
            d="M322 291 Q190 286 64 291 M322 287 Q190 282 68 287"
            stroke="#d7ccae"
            strokeWidth="1.4"
            fill="none"
          />
        </g>
      </g>

      {/* Веер страниц слева */}
      {leftFan.map((page) => (
        <path
          key={page.to}
          d={PAGE}
          fill={page.fill}
          stroke="#bdb39d"
          strokeWidth="1"
          style={anim('hbk-open', 1.7, page.delay, page.to)}
        />
      ))}
      {/* Страницы справа приподнимаются и опускаются — перелистывание */}
      {rightFan.map((page) => (
        <path
          key={page.to}
          d={PAGE}
          fill={page.fill}
          stroke="#bdb39d"
          strokeWidth="1"
          style={{
            ...base,
            transform: 'scaleX(-1)',
            animation: `hbk-flip 1.6s ease-in-out ${page.delay}s both`,
            ['--to' as string]: `${-page.to}deg`,
          }}
        />
      ))}

      {/* Золотое кольцо на корешке */}
      <path d="M300 306 a30 18 0 0 1 60 0 Z" fill="#f2a516" />
      <path d="M312 306 a18 11 0 0 1 36 0 Z" fill="#8d8a86" />
    </svg>
  );
}
