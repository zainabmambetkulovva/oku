import '@fontsource/noto-serif-display/500.css';
import '@fontsource/noto-serif-display/600.css';
import '@fontsource/noto-serif-display/700.css';
import '@fontsource-variable/manrope';
import '../globals.css';

import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { routing } from '@/i18n/routing';
import { BrandProvider } from '@/components/layout/brand';
import { SeasonalEffects } from '@/components/layout/seasonal-effects';
import { siteUrl } from '@/lib/seo';
import { activeSeason, loadSiteSettings, themeCss } from '@/lib/site-settings';
import { QueryProvider } from '@/providers/query-provider';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  const name = (await loadSiteSettings()).siteName;
  return {
    title: { default: name ? `${name}` : t('title'), template: `%s — ${name || 'OKU24'}` },
    description: t('description'),
    // Адрес-оригинал задаёт каждая страница сама (иначе все страницы указывали бы на главную)
    metadataBase: new URL(siteUrl()),
    applicationName: 'OKU24',
    appleWebApp: { capable: true, title: 'OKU24', statusBarStyle: 'default' },
    openGraph: {
      title: t('title'),
      description: t('description'),
      locale,
      siteName: 'OKU24',
      type: 'website',
    },
  };
}

export const viewport: Viewport = { themeColor: '#3a2318' };

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const settings = await loadSiteSettings();
  const css = themeCss(settings);

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        {/* До первой отрисовки: включает анимацию появления (см. auto-reveal.tsx) */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('anim-ready')}catch(e){}",
          }}
        />
        {css && <style dangerouslySetInnerHTML={{ __html: css }} />}
      </head>
      <body className="flex min-h-dvh flex-col">
        <NextIntlClientProvider>
          <BrandProvider value={{ siteName: settings.siteName, logoUrl: settings.logoUrl }}>
            <QueryProvider>{children}</QueryProvider>
            <SeasonalEffects season={activeSeason(settings.theme)} />
          </BrandProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
