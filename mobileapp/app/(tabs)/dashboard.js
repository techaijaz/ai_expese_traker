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
  Menu,
  Plus,
  Bell,
  BarChart2,
  Calendar,
  TrendingUp,
  TrendingDown,
} from 'lucide-react-native';
import useDashboard from '../../src/hooks/useDashboard';
import KpiCard from '../../src/components/common/KpiCard';
import TransactionCard from '../../src/components/common/TransactionCard';
import SideMenu from '../../src/components/common/SideMenu';
import PeriodSelectorModal from '../../src/components/common/PeriodSelectorModal';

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
  const [menuOpen, setMenuOpen] = React.useState(false);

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
        {/* Header */}
        <View className="flex-row items-center justify-between mb-6">
          <View className="flex-row items-center gap-4">
            <TouchableOpacity onPress={() => setMenuOpen(true)}>
              <Menu size={24} color="#FFFFFF" />
            </TouchableOpacity>
            <View className="flex-row items-center gap-2">
              <Text className="text-2xl font-black text-text tracking-tight">
                Dashboard
              </Text>
              <TouchableOpacity
                onPress={() => setPeriodModalVisible(true)}
                className="w-8 h-8 rounded-full bg-accent/20 items-center justify-center"
              >
                <Calendar size={16} color="#7C5CFC" />
              </TouchableOpacity>
            </View>
          </View>
          <View className="flex-row items-center gap-4">
            <View className="bg-blue-500 flex-row items-center px-3 py-1.5 rounded-lg gap-1">
              <Plus size={16} color="#FFFFFF" strokeWidth={3} />
              <Text className="text-white text-xs font-black uppercase tracking-widest">
                New
              </Text>
            </View>
            <Bell size={20} color="#6B6B80" />
            <View className="w-8 h-8 rounded-full bg-accent items-center justify-center overflow-hidden">
              <Text className="text-white text-xs font-black uppercase">
                JD
              </Text>
            </View>
          </View>
        </View>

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

        {/* 4. Cash Flow Chart */}
        <View className="mb-6">
          <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
            Cash Flow (This Month)
          </Text>
          <View className="bg-surface border border-border rounded-xl p-4 items-center justify-center overflow-hidden">
            {trend && trend.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="w-full"
              >
                <View className="flex-row items-end gap-3 h-40 mt-2 px-1 pb-1">
                  {trend.map((item, idx) => {
                    const maxTrendValue = Math.max(
                      ...trend.map((t) =>
                        Math.max(t.income || 0, Math.abs(t.expense || 0)),
                      ),
                    );
                    const safeMax = maxTrendValue > 0 ? maxTrendValue : 1;
                    const incHeight = ((item.income || 0) / safeMax) * 100;
                    const expHeight =
                      (Math.abs(item.expense || 0) / safeMax) * 100;
                    const dayLabel = item.label
                      ? item.label.split('-').pop()
                      : '';

                    return (
                      <View
                        key={idx}
                        className="items-center justify-end h-full"
                      >
                        <View className="flex-row items-end gap-[2px] h-full pb-6">
                          <View
                            className="w-3 bg-[#10B981] rounded-t-sm"
                            style={{ height: `${Math.max(incHeight, 2)}%` }}
                          />
                          <View
                            className="w-3 bg-[#EF4444] rounded-t-sm"
                            style={{ height: `${Math.max(expHeight, 2)}%` }}
                          />
                        </View>
                        <Text className="text-[10px] text-text3 font-bold absolute bottom-0">
                          {dayLabel}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            ) : (
              <View className="h-40 items-center justify-center opacity-40">
                <BarChart2 size={64} color="#6B6B80" />
                <Text className="text-text3 mt-4 text-xs font-bold uppercase tracking-widest">
                  No data available
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* 5. Spending by Category */}
        <View className="mb-6">
          <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
            Spending by Category
          </Text>
          <View className="bg-surface border border-border rounded-xl p-4 flex-row items-center gap-6">
            <View className="w-24 h-24 rounded-full border-[12px] border-accent/20 border-t-accent items-center justify-center" />
            <View className="flex-1">
              {categories && categories.length > 0 ? (
                categories.slice(0, 4).map((cat, idx) => {
                  const colors = ['bg-accent', 'bg-blue-500', 'bg-green-500', 'bg-orange-500', 'bg-pink-500'];
                  const dotColor = colors[idx % colors.length];
                  return (
                    <View key={cat.categoryId || idx} className="flex-row items-center gap-2 mb-2">
                      <View className={`w-3 h-3 rounded-full ${dotColor}`} />
                      <Text className="text-xs text-text flex-1" numberOfLines={1}>{cat.categoryName}</Text>
                      <Text className="text-xs font-bold text-text">{cat.percentageOfTotal}%</Text>
                    </View>
                  );
                })
              ) : (
                <Text className="text-text3 text-xs italic">No spending data</Text>
              )}
            </View>
          </View>
        </View>

        {/* 6. Recent Transactions */}
        <View className="mb-6">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-sm font-black text-text uppercase tracking-wider">
              Recent Transactions
            </Text>
            <TouchableOpacity onPress={() => router.push('/transactions')}>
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
                  onPress={() => {}}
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

      {/* Side Navigation Menu */}
      <SideMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />

      {/* Period Selector Modal */}
      <PeriodSelectorModal
        visible={periodModalVisible}
        onClose={() => setPeriodModalVisible(false)}
        selectedPeriod={period}
        onSelectPeriod={setPeriod}
      />
    </SafeAreaView>
  );
}
