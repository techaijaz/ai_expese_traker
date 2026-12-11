import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import api from '@/utils/httpMethods';
import useDataChanged from '@/hooks/useDataChanged';
import useFormat from '@/hooks/useFormat';
import { SettingsCard } from './SettingsParts';

export default function SystemMetrics({ className }) {
  const lastLoginAt = useSelector((s) => s.auth.user?.lastLoginAt);
  const categories = useSelector((s) => s.category.categories);
  const accounts = useSelector((s) => s.accounts.accounts);
  const { formatDate } = useFormat();
  const [stats, setStats] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('/users/storage-stats');
      setStats(res?.data || null);
    } catch {
      // the two server counts stay blank rather than showing a wrong zero
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);
  useDataChanged(fetchStats);

  const counts = [
    ['Transactions', stats?.transactions],
    ['Accounts', accounts?.length ?? 0],
    ['Categories', Object.values(categories || {}).reduce((sum, list) => sum + (list?.length || 0), 0)],
    ['People', stats?.parties],
  ];

  return (
    <SettingsCard title="System metrics" className={className}>
      <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
        {counts.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-bg3 px-4 py-3">
            <div className="font-headline text-2xl font-bold tabular-nums text-text">{value ?? '–'}</div>
            <div className="text-xs text-text3">{label}</div>
          </div>
        ))}
      </div>
      {lastLoginAt && (
        <p className="pt-3 text-xs text-text3">
          Previous sign in: {formatDate(lastLoginAt)}, {dayjs(lastLoginAt).format('HH:mm')}
        </p>
      )}
    </SettingsCard>
  );
}
