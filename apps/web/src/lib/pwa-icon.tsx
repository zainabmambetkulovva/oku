import { ImageResponse } from 'next/og';

/**
 * Иконка приложения: фирменный знак OKU24 на тёмном фоне. «Безопасная зона» (padding)
 * нужна для маскируемых иконок Android, которые обрезаются кругом или скруглением.
 */
export function pwaIcon(size: number, padding = 0.16): ImageResponse {
  const inner = size * (1 - padding * 2);
  return new ImageResponse(
    <div
      style={{
        width: size,
        height: size,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(145deg, #3d1466, #2d0a4b 60%, #1f0735)',
      }}
    >
      <svg
        width={inner}
        height={inner * (30 / 112)}
        viewBox="0 0 112 30"
        fill="none"
        stroke="#ffffff"
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="13" cy="15" r="10" />
        <path d="M31 5v20M44 5 31.5 15.5 44 25" />
        <path d="M51 5v12a8 8 0 0 0 16 0V5" />
        <path d="M74 10c0-3.3 2.5-5.5 6-5.5s6 2.2 6 5.2c0 3-2.2 4.8-4.6 7.1L74 25h12.5" />
        <path d="M102 25V5L91 19.5h15" />
      </svg>
    </div>,
    { width: size, height: size },
  );
}
