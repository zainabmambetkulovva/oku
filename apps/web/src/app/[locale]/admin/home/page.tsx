'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { inputClass, Notice, PageHeader } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { adminApi } from '@/lib/admin-api';
import { EDITABLE_GROUPS, readPath } from '@/lib/editable-content';

type Draft = Record<string, { ru: string; ky: string }>;

/**
 * «Главная страница»: тексты витрины (заголовок, подзаголовки, «О нас», преимущества)
 * на двух языках. Пустое поле — текст по умолчанию. Категории и книги, которые видит
 * посетитель, берутся из разделов «Категории», «Книги» и «Аудиокниги».
 */
export default function AdminHomePage() {
  const t = useTranslations('admin.home');
  const tc = useTranslations('admin.common');
  const locale = useLocale();
  const client = useQueryClient();
  const saved = useQuery({ queryKey: ['admin', 'site-content'], queryFn: adminApi.siteContent });
  const defaults = useQuery({
    queryKey: ['admin', 'site-content-defaults'],
    queryFn: async () => ({
      ru: (await import('../../../../../messages/ru.json')).default,
      ky: (await import('../../../../../messages/ky.json')).default,
    }),
    staleTime: Infinity,
  });
  const [draft, setDraft] = useState<Draft>({});
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!saved.data) return;
    const next: Draft = {};
    for (const group of EDITABLE_GROUPS) {
      for (const key of group.keys) {
        next[key] = { ru: saved.data[key]?.ru ?? '', ky: saved.data[key]?.ky ?? '' };
      }
    }
    setDraft(next);
  }, [saved.data]);

  const save = useMutation({
    mutationFn: () => adminApi.saveSiteContent(draft),
    onSuccess: (data) => {
      client.setQueryData(['admin', 'site-content'], data);
      setMessage({ tone: 'success', text: t('saved') });
    },
    onError: () => setMessage({ tone: 'error', text: tc('error') }),
  });

  const ready = saved.data && defaults.data && Object.keys(draft).length > 0;
  const chip = 'rounded-full bg-white px-4 py-2 text-cocoa shadow-sm transition hover:bg-beige';

  return (
    <div>
      <PageHeader
        title={t('title')}
        action={
          <Button type="button" disabled={!ready || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? tc('saving') : tc('save')}
          </Button>
        }
      />
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-ink/75">{t('lead')}</p>
      <div className="mb-8 flex flex-wrap gap-3 text-sm font-semibold">
        <Link href="/admin/categories" className={chip}>
          {t('goCategories')}
        </Link>
        <Link href="/admin/books" className={chip}>
          {t('goBooks')}
        </Link>
        <Link href="/admin/audiobooks" className={chip}>
          {t('goAudiobooks')}
        </Link>
        <a
          href={`/${locale}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-full bg-cocoa px-4 py-2 text-milk transition hover:bg-cocoa-500"
        >
          {t('openSite')} ↗
        </a>
      </div>

      {!ready ? (
        <p className="text-sm text-ink/60">{tc('loading')}</p>
      ) : (
        <div className="space-y-8">
          {EDITABLE_GROUPS.map((group, groupIndex) => (
            <details key={group.id} open={groupIndex === 0} className="card group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-semibold text-cocoa">
                {t(`groups.${group.id}`)}
                <span
                  className="text-xl transition-transform group-open:rotate-45"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <div className="mt-5 space-y-5">
                {group.keys.map((key) => (
                  <div key={key} className="grid gap-3 md:grid-cols-2">
                    {(['ru', 'ky'] as const).map((code) => {
                      const placeholder = readPath(defaults.data![code], key);
                      const long = placeholder.length > 70;
                      const common = {
                        value: draft[key]?.[code] ?? '',
                        placeholder,
                        maxLength: 600,
                        onChange: (
                          event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                        ) =>
                          setDraft((current) => ({
                            ...current,
                            [key]: { ...current[key], [code]: event.target.value },
                          })),
                        className: `${inputClass} ${long ? 'rounded-2xl' : ''}`,
                      };
                      return (
                        <label key={code} className="block text-sm font-medium text-ink/85">
                          <span className="flex items-center justify-between gap-2">
                            <span>
                              {t(`fields.${key.replaceAll('.', '_')}`)} ·{' '}
                              {code === 'ru' ? 'RU' : 'KG'}
                            </span>
                            {draft[key]?.[code] && (
                              <button
                                type="button"
                                className="text-xs font-semibold text-cocoa underline"
                                onClick={() =>
                                  setDraft((current) => ({
                                    ...current,
                                    [key]: { ...current[key], [code]: '' },
                                  }))
                                }
                              >
                                {t('reset')}
                              </button>
                            )}
                          </span>
                          {long ? <textarea rows={3} {...common} /> : <input {...common} />}
                        </label>
                      );
                    })}
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
      {message && (
        <div className="mt-5">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}
    </div>
  );
}
