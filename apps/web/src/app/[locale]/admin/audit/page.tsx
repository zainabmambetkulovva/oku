'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { inputClass, ListState, PageHeader, Pager, useDebounced } from '@/components/admin/ui';
import { adminApi } from '@/lib/admin-api';
import { auditChanges, auditValue } from '@/lib/audit-format';

/** Журнал действий администраторов (кто, что, когда, было/стало). */
export default function AdminAuditPage() {
  const t = useTranslations('admin.auditAdmin');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounced(action.trim());
  const logs = useQuery({
    queryKey: ['admin', 'audit', query, page],
    queryFn: () => adminApi.auditLogs({ page, action: query || undefined }),
  });
  const date = new Intl.DateTimeFormat('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Asia/Bishkek',
  });

  return (
    <>
      <PageHeader title={t('title')} />
      <input
        type="search"
        value={action}
        onChange={(e) => {
          setAction(e.target.value);
          setPage(1);
        }}
        placeholder={t('action')}
        aria-label={t('action')}
        className={`${inputClass} mt-0! mb-4 sm:max-w-sm`}
      />
      <ListState error={logs.isError} loading={logs.isLoading} />
      {logs.data &&
        (logs.data.data.length === 0 ? (
          <p className="card p-10 text-center text-sm text-muted">{t('empty')}</p>
        ) : (
          <>
            <ul className="space-y-2" data-testid="audit-log">
              {logs.data.data.map((entry) => {
                const [entity] = entry.action.split('.');
                const changes = auditChanges(entry.oldData, entry.newData);
                const labels = { yes: t('yes'), no: t('no'), empty: t('empty_value') };
                const formatDate = (iso: string) => date.format(new Date(iso));
                const title = t.has(`actions.${entry.action}`)
                  ? t(`actions.${entry.action}`)
                  : entry.action;
                const subject = t.has(`entities.${entry.entityType}`)
                  ? t(`entities.${entry.entityType}`)
                  : entity;
                return (
                  <li key={entry.id} className="card p-4 text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="font-semibold text-cocoa">{title}</p>
                      <p className="text-xs text-muted">{date.format(new Date(entry.createdAt))}</p>
                    </div>
                    <p className="mt-1 text-xs text-ink/70">
                      {entry.user ? entry.user.email : '—'} · {subject}
                    </p>
                    {changes.length > 0 && (
                      <details className="mt-2 text-sm">
                        <summary className="cursor-pointer text-xs font-semibold text-cocoa">
                          {t('details')}
                        </summary>
                        <ul className="mt-2 space-y-1.5 rounded-xl bg-white/70 p-3">
                          {changes.map((change) => (
                            <li key={change.field} className="leading-snug">
                              <span className="font-semibold text-ink/85">
                                {t.has(`fields.${change.field}`)
                                  ? t(`fields.${change.field}`)
                                  : change.field}
                                :
                              </span>{' '}
                              {change.from != null && (
                                <span className="text-ink/60 line-through">
                                  {auditValue(change.from, labels, formatDate)}
                                </span>
                              )}
                              {change.from != null && change.to != null && ' → '}
                              {change.to != null && (
                                <span className="text-ink">
                                  {auditValue(change.to, labels, formatDate)}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
            <Pager page={page} totalPages={logs.data.meta.totalPages} onChange={setPage} />
          </>
        ))}
    </>
  );
}
