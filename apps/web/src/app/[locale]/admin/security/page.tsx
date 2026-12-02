'use client';

import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/admin/ui';
import { SecurityPanel } from '@/components/admin/security-panel';

export default function AdminSecurityPage() {
  const t = useTranslations('admin.security');
  return (
    <div className="max-w-2xl">
      <PageHeader title={t('title')} />
      <SecurityPanel />
    </div>
  );
}
