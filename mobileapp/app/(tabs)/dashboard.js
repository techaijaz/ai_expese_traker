import React from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Wallet,
  Landmark,
  Receipt,
  Calendar,
  TrendingUp,
  TrendingDown,
} from 'lucide-react-native';
import useDashboard from '../../src/hooks/useDashboard';
import KpiCard from '../../src/components/common/KpiCard';
import TransactionCard from '../../src/components/common/TransactionCard';
import PeriodSelectorModal from '../../src/components/common/PeriodSelectorModal';
import AppHeader from '../../src/components/common/AppHeader';
import TransactionModal from '../../src/components/transactions/TransactionModal';
import SpendingDonut from '../../src/components/common/SpendingDonut';
import CashFlowChart from '../../src/components/common/CashFlowChart';
import Chatbot from '../../src/components/common/Chatbot';

export default function DashboardScreen() {
  const router = useRouter();
  const [period, setPeriod] = React.useState('monthly');
  const [periodModalVisible, setPeriodModalVisible] = React.useState(false);
  const {
    stats,
    recent,
    budgets,
    trend,
    categories,
    upcoming,
    isLoading,
    error,
    refresh,
  } = useDashboard(period);
  const [refreshing, setRefreshing] = React.useState(false);
  const [txModalOpen, setTxModalOpen] = React.useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const formatAmount = (val) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#7C5CFC"
            colors={['#7C5CFC']}
          />
        }
      >
        <AppHeader
          title="Dashboard"
          onCalendarPress={() => setPeriodModalVisible(true)}
        />

        {/* 1. Total Balance */}
        <KpiCard
          title="Total Balance"
          value={formatAmount(stats?.totalBalance)}
          trend={{
            value: `${stats?.balanceTrendValue || 0}%`,
            direction: stats?.balanceTrend || 'up',
            sentiment: stats?.balanceTrend === 'up' ? 'positive' : 'negative',
          }}
          icon={Wallet}
          color="blue"
          className="mb-3"
        />

        {/* 2. Merged Income/Expense */}
        <View className="bg-surface border border-border/40 rounded-2xl p-5 relative overflow-hidden shadow-sm mb-6">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-[10px] font-black uppercase tracking-[0.15em] text-text3">
              In & Out
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            {/* Income */}
            <View className="flex-1">
              <View className="flex-row items-center gap-2 mb-3">
                <View className="w-9 h-9 rounded-xl border bg-green/10 border-green/20 items-center justify-center">
                  <Landmark size={16} color="#10B981" />
                </View>
                <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold">
                  Income
                </Text>
              </View>
              <Text
                className="text-2xl font-black text-text tracking-tighter leading-none mb-3"
                numberOfLines={1}
              >
                {formatAmount(stats?.monthlyIncome)}
              </Text>
              <View className="flex-row items-center">
                <View
                  className={`flex-row items-center gap-1 px-2.5 py-1 rounded-full border ${stats?.incomeTrend === 'up' ? 'bg-green/10 border-green/20' : 'bg-red/10 border-red/20'}`}
                >
                  {stats?.incomeTrend === 'up' ? (
                    <TrendingUp size={11} color="#10B981" />
                  ) : (
                    <TrendingDown size={11} color="#EF4444" />
                  )}
                  <Text
                    className={`text-[10px] font-bold tracking-wider ${stats?.incomeTrend === 'up' ? 'text-green' : 'text-red'}`}
                  >
                    {stats?.incomeTrendValue || 0}%
                  </Text>
                </View>
              </View>
            </View>

            {/* Expense */}
            <View className="flex-1 items-end">
              <View className="flex-row items-center gap-2 mb-3">
                <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold">
                  Expense
                </Text>
                <View className="w-9 h-9 rounded-xl border bg-red/10 border-red/20 items-center justify-center">
                  <Receipt size={16} color="#EF4444" />
                </View>
              </View>
              <Text
                className="text-2xl font-black text-text tracking-tighter leading-none mb-3"
                numberOfLines={1}
              >
                {formatAmount(stats?.monthlyExpense)}
              </Text>
              <View className="flex-row items-center">
                <View
                  className={`flex-row items-center gap-1 px-2.5 py-1 rounded-full border ${stats?.expenseTrend === 'up' ? 'bg-red/10 border-red/20' : 'bg-green/10 border-green/20'}`}
                >
                  {stats?.expenseTrend === 'up' ? (
                    <TrendingUp size={11} color="#EF4444" />
                  ) : (
                    <TrendingDown size={11} color="#10B981" />
                  )}
                  <Text
                    className={`text-[10px] font-bold tracking-wider ${stats?.expenseTrend === 'up' ? 'text-red' : 'text-green'}`}
                  >
                    {stats?.expenseTrendValue || 0}%
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <View className="absolute bottom-0 left-0 right-0 flex-row h-[3px]">
            <View className="flex-1 bg-[#10B981]" />
            <View className="flex-1 bg-[#EF4444]" />
          </View>
        </View>

        <CashFlowChart data={trend} formatAmount={formatAmount} />
        <SpendingDonut
          data={(categories || []).map((c) => ({ label: c.categoryName, value: Number(c.totalAmount) || 0 }))}
          total={(categories || []).reduce((s, c) => s + (Number(c.totalAmount) || 0), 0)}
          formatAmount={formatAmount}
        />

        {/* 6. Recent Transactions */}
        <View className="mb-6">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-sm font-black text-text uppercase tracking-wider">
              Recent Transactions
            </Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/transactions')}>
              <Text className="text-[10px] font-bold text-accent uppercase tracking-wider">
                View All
              </Text>
            </TouchableOpacity>
          </View>
          {!recent || recent.length === 0 ? (
            <View className="bg-surface border border-border rounded-xl p-6 items-center">
              <Text className="text-text3 text-xs">No recent transactions</Text>
            </View>
          ) : (
            recent
              .slice(0, 3)
              .map((tx) => (
                <TransactionCard
                  key={tx.id}
                  transaction={tx}
                  formatAmount={formatAmount}
                  onPress={() => router.push(`/transaction/${tx.id}`)}
                />
              ))
          )}
        </View>

        {/* 7. Budget Overview */}
        {budgets && budgets.length > 0 && (
          <View className="mb-6">
            <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
              Budget Overview
            </Text>
            {budgets.map((b, i) => {
              const spent = b.spentAmount || 0;
              const limit = b.budgetAmount || 1;
              const pct = Math.min((spent / limit) * 100, 100);
              const isOver = pct >= 90;
              return (
                <View
                  key={i}
                  className="bg-surface border border-border rounded-xl p-4 mb-2"
                >
                  <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-xs font-bold text-text">
                      {b.categoryName || 'Unknown'}
                    </Text>
                    <Text
                      className={`text-[10px] font-bold ${isOver ? 'text-red-500' : 'text-text3'}`}
                    >
                      {formatAmount(spent)} / {formatAmount(limit)}
                    </Text>
                  </View>
                  <View className="h-2 bg-bg3 rounded-full overflow-hidden">
                    <View
                      className={`h-full rounded-full ${isOver ? 'bg-red-500' : 'bg-accent'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* 8. Upcoming Payments */}
        <View className="mb-2">
          <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
            Upcoming Payments
          </Text>
          <View className="bg-surface border border-border rounded-xl overflow-hidden">
            {upcoming && upcoming.length > 0 ? (
              upcoming.map((payment, idx) => {
                const dateObj = new Date(payment.nextDueDate);
                const dateStr = !isNaN(dateObj.getTime()) 
                  ? dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
                  : payment.nextDueDate;
                  
                return (
                  <View
                    key={payment.publicId || idx}
                    className={`flex-row items-center p-4 ${idx !== upcoming.length - 1 ? 'border-b border-border/50' : ''}`}
                  >
                    <View className="w-10 h-10 rounded-xl bg-bg3 items-center justify-center mr-3">
                      <Calendar size={18} color="#6B6B80" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-text">
                        {payment.title}
                      </Text>
                      <Text className="text-[10px] text-text3 font-medium mt-0.5">
                        {dateStr}
                      </Text>
                    </View>
                    <Text className="text-sm font-black text-text">
                      {formatAmount(payment.amount)}
                    </Text>
                  </View>
                );
              })
            ) : (
              <View className="p-6 items-center">
                <Text className="text-text3 text-xs italic">No upcoming payments</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <TransactionModal visible={txModalOpen} onClose={() => setTxModalOpen(false)} onSuccess={refresh} />
      <Chatbot />
      <PeriodSelectorModal
        visible={periodModalVisible}
        onClose={() => setPeriodModalVisible(false)}
        selectedPeriod={period}
        onSelectPeriod={setPeriod}
      />
    </SafeAreaView>
  );
}
