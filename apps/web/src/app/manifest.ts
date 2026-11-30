import type { MetadataRoute } from 'next';

/** Установка сайта как приложения: значок, название, цвета и запуск без адресной строки. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OKU24 — книги и аудиокниги',
    short_name: 'OKU24',
    description: 'Интернет-магазин печатных книг и аудиокниг в Кыргызстане',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fbe8d8',
    theme_color: '#3a2318',
    icons: [
      { src: '/pwa-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
