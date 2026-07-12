import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import DashboardService from '../src/services/DashboardService';
import AppHeader from '../src/components/common/AppHeader';
import Chatbot from '../src/components/common/Chatbot';
import KpiCard from '../src/components/common/KpiCard';

export default function AnalysisScreen() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const res = await DashboardService.getFinancialAnalysis?.()
      || await DashboardService.getReports?.('analysis');
    if (res?.success) setData(res.data);
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const fmt = (v) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v || 0);

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView className="flex-1 px-4" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C5CFC" />}>
        <AppHeader title={t('common.analysis')} />
        <View className="flex-row flex-wrap gap-3 mb-6">
          <KpiCard label="Savings Rate" value={`${data?.savingsRate || 0}%`} icon="trending" color="#22C55E" />
          <KpiCard label="Debt Ratio" value={`${data?.debtRatio || 0}%`} icon="landmark" color="#EF4444" />
          <KpiCard label="Monthly Burn" value={fmt(data?.monthlyBurn)} icon="receipt" color="#F59E0B" />
        </View>
        <View className="bg-surface border border-border rounded-xl p-4 mb-4">
          <Text className="text-sm font-black text-text uppercase mb-2">Insights</Text>
          {(data?.insights || ['Track spending patterns', 'Review debt obligations', 'Optimize savings']).map((item, i) => (
            <Text key={i} className="text-text3 text-sm mb-2">• {typeof item === 'string' ? item : item.message}</Text>
          ))}
        </View>
      </ScrollView>
      <Chatbot />
    </SafeAreaView>
  );
}
