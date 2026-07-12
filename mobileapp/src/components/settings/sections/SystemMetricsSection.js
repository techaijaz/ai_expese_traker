import React, { useCallback, useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import {
  BarChart3, Database, Activity, Wallet, Tags, Users, RefreshCcw,
} from 'lucide-react-native';
import SettingsCard, { SettingsInnerBox } from '../SettingsCard';
import { useTheme } from '../../../context/ThemeContext';
import { useAuthContext } from '../../../context/AuthContext';
import SettingsService from '../../../services/SettingsService';
import CategoryService from '../../../services/CategoryService';

function formatLargeNum(num) {
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
  return String(num ?? 0);
}

export default function SystemMetricsSection() {
  const { colors } = useTheme();
  const { user } = useAuthContext();
  const [storageStats, setStorageStats] = useState(null);
  const [catCount, setCatCount] = useState(0);

  const fetchStats = useCallback(async () => {
    try {
      const res = await SettingsService.getStorageStats();
      if (res.success) setStorageStats(res.data);
    } catch {
      // ignore
    }
    try {
      const catRes = await CategoryService.getGrouped();
      if (catRes.success) {
        const grouped = catRes.data || {};
        const total = Object.values(grouped).reduce((acc, list) => acc + (list?.length || 0), 0);
        setCatCount(total);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const usagePercent = storageStats?.usagePercent ?? 0;

  const metrics = [
    { label: 'Transactions', val: formatLargeNum(storageStats?.transactions || 0), icon: Activity, color: '#6366F1', bg: 'rgba(99,102,241,0.1)' },
    { label: 'Accounts', val: storageStats?.accounts ?? '—', icon: Wallet, color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
    { label: 'Categories', val: catCount, icon: Tags, color: '#F59E0B', bg: 'rgba(245,158,11,0.1)' },
    { label: 'Parties', val: storageStats?.parties || 0, icon: Users, color: '#A855F7', bg: 'rgba(168,85,247,0.1)' },
  ];

  const lastSync = user?.lastLoginAt
    ? `${new Date(user.lastLoginAt).toISOString().replace('T', ' ').substring(0, 19)} UTC`
    : 'No sync data available';

  return (
    <SettingsCard
      icon={BarChart3}
      iconColor="#6366F1"
      iconBg="rgba(99,102,241,0.1)"
      title="System Metrics"
      description="Real-time usage statistics and resource monitoring"
    >
      <SettingsInnerBox className="mb-4">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center gap-2">
            <Database size={14} color={colors.text3} />
            <Text className="text-xs font-bold uppercase tracking-widest" style={{ color: colors.text3 }}>
              Storage Usage
            </Text>
          </View>
          <Text className="text-sm font-black" style={{ color: colors.text }}>{usagePercent}%</Text>
        </View>
        <View className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: colors.bg3 }}>
          <View className="h-full rounded-full" style={{ width: `${usagePercent}%`, backgroundColor: colors.primary }} />
        </View>
        <Text className="text-[10px] mt-3 leading-relaxed" style={{ color: colors.text3 }}>
          Your storage usage reflects the volume of transaction history and metadata stored across all ledgers.
        </Text>
      </SettingsInnerBox>

      <View className="flex-row flex-wrap gap-3">
        {metrics.map((m) => (
          <View
            key={m.label}
            className="p-4 rounded-xl border"
            style={{ width: '47%', borderColor: colors.border, backgroundColor: `${colors.bg3}50` }}
          >
            <View className="w-8 h-8 rounded-lg items-center justify-center mb-2" style={{ backgroundColor: m.bg }}>
              <m.icon size={14} color={m.color} />
            </View>
            <Text className="text-xl font-black" style={{ color: colors.text }}>{m.val}</Text>
            <Text className="text-[10px] font-bold uppercase tracking-wider mt-1" style={{ color: colors.text3 }}>
              {m.label}
            </Text>
          </View>
        ))}
      </View>

      <View
        className="flex-row items-center justify-between mt-5 pt-4"
        style={{ borderTopWidth: 1, borderTopColor: colors.border }}
      >
        <View className="flex-row items-center gap-2">
          <RefreshCcw size={12} color="#6366F1" />
          <Text className="text-[11px] font-medium" style={{ color: colors.text3 }}>Last Synchronized</Text>
        </View>
        <Text
          className="text-[11px] font-bold px-2 py-1 rounded-md"
          style={{ color: '#6366F1', backgroundColor: 'rgba(99,102,241,0.05)' }}
        >
          {lastSync}
        </Text>
      </View>
    </SettingsCard>
  );
}
