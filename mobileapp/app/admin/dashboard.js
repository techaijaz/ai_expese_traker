import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import AdminService from '../../src/services/AdminService';
import AppHeader from '../../src/components/common/AppHeader';
import KpiCard from '../../src/components/common/KpiCard';

export default function AdminDashboardScreen() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    const res = await AdminService.getDashboard();
    if (res.success) setData(res.data);
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView className="flex-1 px-4" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C5CFC" />}>
        <AppHeader title={`${t('common.admin')} Dashboard`} />
        <View className="flex-row flex-wrap gap-3">
          <KpiCard label="Total Users" value={String(data?.totalUsers || 0)} icon="users" color="#3B82F6" />
          <KpiCard label="Active Users" value={String(data?.activeUsers || 0)} icon="wallet" color="#22C55E" />
          <KpiCard label="Revenue" value={String(data?.revenue || 0)} icon="trending" color="#7C5CFC" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
