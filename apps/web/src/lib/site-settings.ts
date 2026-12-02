import { apiFetch, safely } from './api';

export type ThemeSetting = 'auto' | 'off' | 'newyear' | 'ramadan';
export type Season = 'newyear' | 'ramadan' | null;

export interface SiteSettingsPublic {
  siteName: string;
  primaryColor: string;
  backgroundColor: string;
  theme: ThemeSetting;
  logoUrl: string | null;
  holidayImageUrl: string | null;
}

export const DEFAULT_SETTINGS: SiteSettingsPublic = {
  siteName: '',
  primaryColor: '',
  backgroundColor: '',
  theme: 'auto',
  logoUrl: null,
  holidayImageUrl: null,
};

/** Настройки оформления из админки (кэш ~15 секунд). Недоступны — стандартный вид. */
export function loadSiteSettings(): Promise<SiteSettingsPublic> {
  return safely(
    () =>
      apiFetch<SiteSettingsPublic>('/site-settings', { next: { revalidate: 15 } } as RequestInit),
    DEFAULT_SETTINGS,
    'site-settings',
  );
}

/** Какой праздник сейчас: по настройке или, в режиме «авто», по дате (Бишкек). */
export function activeSeason(theme: ThemeSetting, now = new Date()): Season {
  if (theme === 'off') return null;
  if (theme === 'newyear' || theme === 'ramadan') return theme;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Bishkek',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const day = Number(parts.find((part) => part.type === 'day')?.value);
    if ((month === 12 && day >= 10) || (month === 1 && day <= 15)) return 'newyear';
    const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: 'Asia/Bishkek',
      month: 'numeric',
    }).format(now);
    if (Number.parseInt(hijri, 10) === 9) return 'ramadan';
  } catch {
    // без поддержки календаря — без праздничного оформления
  }
  return null;
}

/** CSS-переменные для цветов из настроек: основной цвет (кнопки, заголовки) и фон. */
export function themeCss(settings: SiteSettingsPublic): string {
  const rules: string[] = [];
  const hex = /^#[0-9a-fA-F]{6}$/;
  if (hex.test(settings.primaryColor)) {
    const c = settings.primaryColor;
    rules.push(
      `--color-cocoa:${c};`,
      `--color-cocoa-900:color-mix(in srgb,${c} 92%,#000);`,
      `--color-cocoa-700:color-mix(in srgb,${c} 80%,#fff);`,
      `--color-cocoa-500:color-mix(in srgb,${c} 58%,#fff);`,
      `--color-cocoa-100:color-mix(in srgb,${c} 12%,#fff6ec);`,
    );
  }
  let css = rules.length ? `:root{${rules.join('')}}` : '';
  if (hex.test(settings.backgroundColor)) {
    const b = settings.backgroundColor;
    css +=
      `:root{--color-milk:color-mix(in srgb,${b} 70%,#fff);}` +
      `body{background-color:${b};background-image:` +
      `radial-gradient(70rem 40rem at 78% 4%,rgb(255 255 255/0.45),transparent 62%),` +
      `radial-gradient(40rem 30rem at 8% 18%,rgb(255 255 255/0.35),transparent 60%),` +
      `linear-gradient(180deg,color-mix(in srgb,${b} 80%,#fff) 0%,${b} 45%,color-mix(in srgb,${b} 88%,#000) 100%);}`;
  }
  return css;
}
