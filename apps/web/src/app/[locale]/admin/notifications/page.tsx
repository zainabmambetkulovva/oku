'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { PageHeader } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { adminApi } from '@/lib/admin-api';
import { formatDate } from '@/lib/dates';

/** Новые заказы и регистрации; те же сообщения уходят в Telegram администраторам. */
export default function AdminNotificationsPage() {
  const t = useTranslations('admin.notificationsPage');
  const tc = useTranslations('admin.common');
  const locale = useLocale();
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ['admin', 'notifications'],
    queryFn: adminApi.notifications,
    refetchInterval: 30_000,
  });
  const refresh = () => {
    void client.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    void client.invalidateQueries({ queryKey: ['admin', 'unread'] });
  };
  const readAll = useMutation({ mutationFn: adminApi.readAllNotifications, onSuccess: refresh });
  const read = useMutation({ mutationFn: adminApi.readNotification, onSuccess: refresh });

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader
        title={t('title')}
        action={
          (list.data?.unread ?? 0) > 0 && (
            <Button type="button" variant="outline" onClick={() => readAll.mutate()}>
              {t('readAll')}
            </Button>
          )
        }
      />
      <p className="text-sm text-ink/70">{t('hint')}</p>
      {list.isLoading && <p className="text-sm text-muted">{tc('loading')}</p>}
      {list.data?.items.length === 0 && (
        <p className="card p-6 text-sm text-ink/75">{t('empty')}</p>
      )}
      <ul className="space-y-3">
        {list.data?.items.map((item) => {
          const unread = !item.readAt;
          const href =
            item.entityType === 'order'
              ? '/admin/orders'
              : item.entityType === 'user'
                ? '/admin/users'
                : null;
          return (
            <li
              key={item.id}
              className={`card flex gap-3 p-4 ${unread ? 'ring-2 ring-gold/50' : 'opacity-80'}`}
              data-testid="admin-notification"
            >
              <span
                className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-white text-lg"
                aria-hidden="true"
              >
                {item.type === 'order.created' ? '🛒' : '👤'}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-cocoa">
                  {item.title}
                  {unread && (
                    <span className="rounded-full bg-cocoa px-2 py-0.5 text-[0.65rem] font-bold text-milk">
                      {t('new')}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-ink/80">{item.message}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 text-xs text-muted">
                  {formatDate(item.createdAt, locale, { withTime: true })}
                  {href && (
                    <Link
                      href={href}
                      onClick={() => unread && read.mutate(item.id)}
                      className="font-semibold text-cocoa underline"
                    >
                      {item.entityType === 'order' ? t('order') : t('user')}
                    </Link>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
