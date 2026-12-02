'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { ImageUpload } from '@/components/admin/image-upload';
import { SecurityPanel } from '@/components/admin/security-panel';
import { Field, inputClass, Notice, PageHeader } from '@/components/admin/ui';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { Button } from '@/components/ui/button';
import { confirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/select';
import { useRouter } from '@/i18n/navigation';
import { adminApi, type AdminSiteSettings } from '@/lib/admin-api';
import { logout } from '@/lib/auth';

const SWATCHES = {
  primary: ['#3a2416', '#1f4d3a', '#7a1f2b', '#23395b', '#4a2c6f', '#5b3a1e'],
  background: ['#f6e3d1', '#fdf5e6', '#e8f1ea', '#e6eef7', '#f4e8f3', '#f1f1f1'],
};

function ColorField({
  label,
  value,
  onChange,
  swatches,
  reset,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  swatches: string[];
  reset: string;
}) {
  return (
    <div>
      <p className="text-sm font-medium text-ink/85">{label}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {swatches.map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => onChange(color)}
            aria-label={color}
            aria-pressed={value.toLowerCase() === color}
            className={`size-9 rounded-full border-2 transition ${value.toLowerCase() === color ? 'border-cocoa scale-110' : 'border-white/80'}`}
            style={{ background: color }}
          />
        ))}
        <input
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
          placeholder="#rrggbb"
          maxLength={7}
          aria-label={label}
          aria-invalid={value !== '' && !/^#[0-9a-fA-F]{6}$/.test(value)}
          className={`${inputClass} mt-0! w-32`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs font-semibold text-cocoa underline"
          >
            {reset}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Настройки: оформление сайта (название, логотип, цвета, праздничный режим), язык,
 * безопасность входа и выход из админки.
 */
export default function AdminSettingsPage() {
  const t = useTranslations('admin.settings');
  const tc = useTranslations('admin.common');
  const tn = useTranslations('admin.nav');
  const client = useQueryClient();
  const router = useRouter();
  const saved = useQuery({ queryKey: ['admin', 'site-settings'], queryFn: adminApi.siteSettings });
  const images = useQuery({ queryKey: ['admin', 'site-images'], queryFn: adminApi.siteImages });
  const [form, setForm] = useState<AdminSiteSettings | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (saved.data) setForm(saved.data);
  }, [saved.data]);

  const save = useMutation({
    mutationFn: () => adminApi.saveSiteSettings(form!),
    onSuccess: (data) => {
      client.setQueryData(['admin', 'site-settings'], data);
      void client.invalidateQueries({ queryKey: ['admin', 'site-images'] });
      setMessage({ tone: 'success', text: t('saved') });
    },
    onError: () => setMessage({ tone: 'error', text: t('saveError') }),
  });

  const colorsValid = (value: string) => value === '' || /^#[0-9a-fA-F]{6}$/.test(value);
  const canSave =
    form && colorsValid(form.primaryColor) && colorsValid(form.backgroundColor) && !save.isPending;
  const set = (patch: Partial<AdminSiteSettings>) =>
    setForm((current) => current && { ...current, ...patch });

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title={tn('settings')}
        action={
          <Button type="button" disabled={!canSave} onClick={() => save.mutate()}>
            {save.isPending ? tc('saving') : tc('save')}
          </Button>
        }
      />
      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <section className="card space-y-5 p-5">
        <h2 className="text-lg font-semibold text-cocoa">{t('brand')}</h2>
        {!form ? (
          <p className="text-sm text-muted">{tc('loading')}</p>
        ) : (
          <>
            <Field label={t('siteName')}>
              <input
                value={form.siteName}
                onChange={(event) => set({ siteName: event.target.value })}
                placeholder="OKU24"
                maxLength={40}
                className={inputClass}
              />
            </Field>
            <div className="max-w-[10rem]">
              <ImageUpload
                kind="site-logo"
                label={t('logo')}
                url={images.data?.logoUrl ?? null}
                aspect="aspect-square"
                onChange={(key) => set({ logoKey: key ?? '' })}
              />
            </div>
            <p className="text-xs text-ink/60">{t('logoHint')}</p>
            <ColorField
              label={t('primaryColor')}
              value={form.primaryColor}
              onChange={(value) => set({ primaryColor: value })}
              swatches={SWATCHES.primary}
              reset={t('reset')}
            />
            <ColorField
              label={t('backgroundColor')}
              value={form.backgroundColor}
              onChange={(value) => set({ backgroundColor: value })}
              swatches={SWATCHES.background}
              reset={t('reset')}
            />
          </>
        )}
      </section>

      <section className="card space-y-4 p-5">
        <h2 className="text-lg font-semibold text-cocoa">{t('season')}</h2>
        <p className="text-sm text-ink/70">{t('seasonHint')}</p>
        {form && (
          <>
            <Field label={t('seasonMode')}>
              <Select
                className="mt-1.5 sm:w-72"
                ariaLabel={t('seasonMode')}
                value={form.theme}
                onChange={(next) => set({ theme: next as AdminSiteSettings['theme'] })}
                options={[
                  { value: 'auto', label: t('themes.auto') },
                  { value: 'off', label: t('themes.off') },
                  { value: 'newyear', label: t('themes.newyear') },
                  { value: 'ramadan', label: t('themes.ramadan') },
                ]}
              />
            </Field>
            <div className="max-w-sm">
              <ImageUpload
                kind="site-banner"
                label={t('holidayImage')}
                url={images.data?.holidayImageUrl ?? null}
                aspect="aspect-[16/9]"
                onChange={(key) => set({ holidayImageKey: key ?? '' })}
              />
            </div>
          </>
        )}
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold text-cocoa">{t('language')}</h2>
        <p className="text-sm text-ink/70">{t('languageHint')}</p>
        <LanguageSwitcher className="text-cocoa" />
      </section>

      <div id="security">
        <SecurityPanel />
      </div>

      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold text-cocoa">{t('session')}</h2>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            if (await confirmDialog({ message: t('logoutConfirm'), confirmLabel: tn('logout') })) {
              await logout();
              router.replace('/login');
            }
          }}
        >
          {tn('logout')}
        </Button>
      </section>
    </div>
  );
}
