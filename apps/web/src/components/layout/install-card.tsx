'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { LogoBadge } from './logo';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Карточка «Установить приложение» с коротким описанием сайта. Android и компьютер:
 * кнопка вызывает системное окно установки. iPhone: у Safari такого окна нет, поэтому
 * кнопка показывает, где нажать «На экран Домой». После установки (и в уже установленном
 * приложении) карточка исчезает.
 */
export function InstallCard() {
  const t = useTranslations('install');
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (isInstalled()) return;
    const iosSafari =
      /iphone|ipad|ipod/i.test(navigator.userAgent) &&
      !/crios|fxios|edgios/i.test(navigator.userAgent);
    setIos(iosSafari);
    setHidden(!iosSafari);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (hidden) return null;

  const install = async () => {
    if (event) {
      await event.prompt();
      const { outcome } = await event.userChoice;
      if (outcome === 'accepted') setHidden(true);
      setEvent(null);
    } else if (ios) {
      setHelp((value) => !value);
    }
  };

  return (
    <section className="container-page mt-4" aria-label={t('title')} data-testid="install-card">
      <div className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <LogoBadge className="size-11 shrink-0 sm:size-12" />
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight text-cocoa">{t('title')}</h2>
          <p className="mt-1 text-sm leading-snug text-ink/75">{t('text')}</p>
          {help && (
            <p
              className="mt-2 rounded-xl bg-white/70 p-3 text-sm leading-snug text-ink/85"
              role="status"
            >
              {t('iosHelp')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => void install()}
          className="w-full rounded-full bg-cocoa px-6 py-3 text-sm sm:w-auto font-semibold text-milk shadow-md transition hover:bg-cocoa-500"
        >
          {t('button')}
        </button>
      </div>
    </section>
  );
}
