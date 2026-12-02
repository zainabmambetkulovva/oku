'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Field, inputClass, Notice, PageHeader } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { confirmDialog } from '@/components/ui/confirm-dialog';
import { adminApi, type AdminStoreReview, type StoreReviewInput } from '@/lib/admin-api';
import { formatDate } from '@/lib/dates';

const today = () => new Date().toISOString().slice(0, 10);

function ReviewForm({
  review,
  onDone,
}: {
  review: AdminStoreReview | null;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('admin.storeReviews');
  const tc = useTranslations('admin.common');
  const client = useQueryClient();
  const [form, setForm] = useState<StoreReviewInput>(
    review
      ? {
          authorName: review.authorName,
          text: review.text,
          reviewedAt: review.reviewedAt.slice(0, 10),
          isActive: review.isActive,
        }
      : { authorName: '', text: '', reviewedAt: today(), isActive: true },
  );
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => {
      const input = { ...form, authorName: form.authorName.trim(), text: form.text.trim() };
      return review
        ? adminApi.updateStoreReview(review.id, input)
        : adminApi.createStoreReview(input);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['admin', 'store-reviews'] });
      onDone(tc('saved'));
    },
    onError: () => setError(tc('error')),
  });

  return (
    <form
      noValidate
      className="card space-y-4 p-5"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        if (!form.authorName.trim() || !form.text.trim() || !form.reviewedAt) {
          return setError(tc('error'));
        }
        save.mutate();
      }}
    >
      <Field label={t('text')}>
        <textarea
          value={form.text}
          onChange={(event) => setForm({ ...form, text: event.target.value })}
          maxLength={1000}
          rows={3}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('author')}>
          <input
            value={form.authorName}
            onChange={(event) => setForm({ ...form, authorName: event.target.value })}
            maxLength={120}
            className={inputClass}
          />
        </Field>
        <Field label={t('date')}>
          <DatePicker
            value={form.reviewedAt}
            onChange={(next) => setForm({ ...form, reviewedAt: next })}
            ariaLabel={t('date')}
            className="mt-1.5"
          />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
          className="size-4 accent-cocoa"
        />
        {t('active')}
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-3">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? tc('saving') : tc('save')}
        </Button>
        <Button type="button" variant="outline" onClick={() => onDone('')}>
          {tc('cancel')}
        </Button>
      </div>
    </form>
  );
}

/** Отзывы о магазине: карусель на главной. */
export default function AdminStoreReviewsPage() {
  const t = useTranslations('admin.storeReviews');
  const tc = useTranslations('admin.common');
  const locale = useLocale();
  const client = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'store-reviews'],
    queryFn: adminApi.storeReviews,
  });
  const [editing, setEditing] = useState<AdminStoreReview | 'new' | null>(null);
  const [message, setMessage] = useState('');
  const remove = useMutation({
    mutationFn: adminApi.deleteStoreReview,
    onSuccess: () => void client.invalidateQueries({ queryKey: ['admin', 'store-reviews'] }),
  });

  const done = (text: string) => {
    setEditing(null);
    setMessage(text);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('title')}
        action={
          !editing && (
            <Button type="button" onClick={() => setEditing('new')}>
              {t('add')}
            </Button>
          )
        }
      />
      <p className="text-sm text-ink/70">{t('hint')}</p>
      {message && <Notice tone="success">{message}</Notice>}
      {editing && <ReviewForm review={editing === 'new' ? null : editing} onDone={done} />}
      {isLoading && <p className="text-sm text-muted">{tc('loading')}</p>}
      {data?.length === 0 && <p className="card p-6 text-sm text-ink/75">{t('empty')}</p>}
      <ul className="space-y-3">
        {data?.map((review) => (
          <li key={review.id} className={`card p-5 ${review.isActive ? '' : 'opacity-60'}`}>
            <p className="text-[0.95rem] leading-relaxed text-ink">{review.text}</p>
            <p className="mt-2 text-sm text-ink/70">
              <b className="font-semibold text-cocoa">{review.authorName}</b> ·{' '}
              {formatDate(review.reviewedAt, locale)}
              {!review.isActive && (
                <span className="ml-2 rounded-full bg-sand/60 px-2 py-0.5 text-xs">
                  {t('hidden')}
                </span>
              )}
            </p>
            <div className="mt-3 flex gap-4 text-sm font-semibold">
              <button
                type="button"
                className="text-cocoa underline"
                onClick={() => setEditing(review)}
              >
                {t('edit')}
              </button>
              <button
                type="button"
                className="text-[#8a3524] underline"
                onClick={async () => {
                  if (await confirmDialog({ message: t('deleteConfirm'), tone: 'danger' })) {
                    remove.mutate(review.id);
                  }
                }}
              >
                {t('delete')}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
