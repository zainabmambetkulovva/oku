'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { inputClass, Notice, PageHeader } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { adminApi, type TelegramLink } from '@/lib/admin-api';

/**
 * Безопасность администратора: код из Telegram при входе. Привязка: сервер выдаёт
 * короткий код, администратор отправляет его боту, страница сама замечает сообщение.
 */
export default function AdminSecurityPage() {
  const t = useTranslations('admin.security');
  const tc = useTranslations('admin.common');
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['admin', '2fa'], queryFn: adminApi.telegramStatus });
  const [link, setLink] = useState<TelegramLink | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: adminApi.telegramLink,
    onSuccess: (data) => {
      setError(null);
      setLink(data);
    },
    onError: () => setError(tc('error')),
  });
  const check = useMutation({
    mutationFn: adminApi.telegramCheck,
    onSuccess: (result) => {
      if (result.linked) {
        setLink(null);
        void client.invalidateQueries({ queryKey: ['admin', '2fa'] });
      }
    },
  });
  const unlink = useMutation({
    mutationFn: () => adminApi.telegramUnlink(password),
    onSuccess: () => {
      setPassword('');
      setError(null);
      void client.invalidateQueries({ queryKey: ['admin', '2fa'] });
    },
    onError: () => setError(t('wrongPassword')),
  });

  // Пока ждём сообщение боту, раз в 3 секунды проверяем, пришло ли оно
  const { mutate: poll } = check;
  useEffect(() => {
    if (!link) return;
    const timer = setInterval(() => poll(), 3000);
    return () => clearInterval(timer);
  }, [link, poll]);

  const data = status.data;
  const deepLink =
    link && data?.botUsername ? `https://t.me/${data.botUsername}?start=${link.code}` : null;

  return (
    <div className="max-w-2xl">
      <PageHeader title={t('title')} />
      <section className="card space-y-4 p-5">
        <h2 className="text-lg font-semibold text-cocoa">{t('telegramTitle')}</h2>
        <p className="text-sm leading-relaxed text-ink/75">{t('lead')}</p>

        {!data ? (
          <p className="text-sm text-ink/60">{tc('loading')}</p>
        ) : !data.configured ? (
          <Notice tone="error">{t('notConfigured')}</Notice>
        ) : data.linked ? (
          <div className="space-y-4">
            <Notice tone="success">
              {t('linked')}
              {data.username ? ` (@${data.username})` : ''}
            </Notice>
            <label className="block text-sm font-medium text-ink/85">
              {t('passwordToDisable')}
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={inputClass}
              />
            </label>
            <Button
              type="button"
              disabled={!password || unlink.isPending}
              onClick={() => unlink.mutate()}
            >
              {t('disable')}
            </Button>
          </div>
        ) : link ? (
          <div className="space-y-4" data-testid="telegram-link">
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink/85">
              <li>
                {t('step1')}{' '}
                {deepLink ? (
                  <a
                    href={deepLink}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-cocoa underline"
                  >
                    @{data.botUsername}
                  </a>
                ) : (
                  <b>{t('yourBot')}</b>
                )}
              </li>
              <li>
                {t('step2')}{' '}
                <code className="rounded-lg bg-white px-2 py-1 text-base font-semibold tracking-widest text-cocoa">
                  {link.code}
                </code>
              </li>
              <li>{t('step3')}</li>
            </ol>
            <p className="text-xs text-ink/60">{t('waiting')}</p>
          </div>
        ) : (
          <>
            <p className="text-sm font-semibold text-[#8a3524]">{t('notLinked')}</p>
            <Button type="button" disabled={start.isPending} onClick={() => start.mutate()}>
              {t('connect')}
            </Button>
          </>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </section>
    </div>
  );
}
