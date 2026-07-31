import React from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import useAssets from '../src/hooks/useAssets';
import AppHeader from '../src/components/common/AppHeader';
import Chatbot from '../src/components/common/Chatbot';
import KpiCard from '../src/components/common/KpiCard';

export default function NetWorthScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { netWorthData, assets, isLoading, refresh } = useAssets();
  const [refreshing, setRefreshing] = React.useState(false);

  const fmt = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v || 0);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const overview = netWorthData?.overview || netWorthData || {};

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView
        className="flex-1 px-4"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C5CFC" />}
      >
        <AppHeader title={t('common.net_worth')} />
        <View className="flex-row flex-wrap gap-3 mb-6">
          <KpiCard label="Total Assets" value={fmt(overview.totalAssets)} icon="wallet" color="#22C55E" />
          <KpiCard label="Total Liabilities" value={fmt(overview.totalLiabilities)} icon="landmark" color="#EF4444" />
          <KpiCard label="Net Worth" value={fmt(overview.netWorth)} icon="trending" color="#7C5CFC" />
        </View>
        {(overview.breakdown?.receivables != null || overview.receivables != null) && (
          <View className="bg-surface border border-border rounded-xl p-4 mb-4">
            <Text className="text-text3 text-[10px] font-bold uppercase tracking-widest mb-2">Personal (Parties)</Text>
            <Text className="text-text font-bold text-lg mb-1">
              Net {fmt(overview.breakdown?.personalNet ?? (overview.breakdown?.receivables ?? overview.receivables ?? 0) - (overview.breakdown?.informalDebt ?? 0))}
            </Text>
            <Text className="text-text2 text-sm">
              Given {fmt(overview.breakdown?.receivables ?? overview.receivables)} · Taken {fmt(overview.breakdown?.informalDebt)}
            </Text>
          </View>
        )}
        <TouchableOpacity onPress={() => router.push('/assets')} className="bg-surface border border-border rounded-xl p-4 mb-4 flex-row justify-between items-center">
          <Text className="text-text font-bold">{t('common.assets')} ({assets?.length || 0})</Text>
          <Text className="text-accent font-bold">View →</Text>
        </TouchableOpacity>
        {isLoading && <Text className="text-text3 text-center">Loading...</Text>}
      </ScrollView>
      <Chatbot />
    </SafeAreaView>
  );
}
