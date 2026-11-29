import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { apiFetch, safely } from '@/lib/api';
import { applyOverrides, type ContentOverrides } from './content-overrides';
import { routing } from './routing';

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const messages = (await import(`../../messages/${locale}.json`)).default;
  // Тексты главной, изменённые в админке (обновляются в течение нескольких секунд)
  const overrides = await safely(
    () => apiFetch<ContentOverrides>('/site-content', { next: { revalidate: 5 } } as RequestInit),
    {},
    'site-content',
  );
  return {
    locale,
    messages: applyOverrides(messages, overrides, locale),
    timeZone: 'Asia/Bishkek',
  };
});
