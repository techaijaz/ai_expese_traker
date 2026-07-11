import React from 'react';
import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart3 } from 'lucide-react-native';
import useDashboard from '../../src/hooks/useDashboard';

/**
 * AnalyticsScreen — pure presentation (SRP).
 * Matches the web Reports/FinancialAnalysis layout.
 * Charts can be added later; this provides the data-driven summary view.
 */
export default function AnalyticsScreen() {
  const { stats, categories, trend, isLoading, refresh } = useDashboard();
  const [refreshing, setRefreshing] = React.useState(false);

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
    }).format(val);
  };

  const totalSpending = categories.reduce(
    (acc, c) => acc + (Number(c.totalAmount) || 0),
    0,
  );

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
        <View className="flex-row items-center gap-3 mb-6">
          <View className="w-12 h-12 rounded-2xl bg-accent/20 items-center justify-center">
            <BarChart3 size={22} color="#7C5CFC" />
          </View>
          <View>
            <Text className="text-2xl font-black text-text tracking-tight">
              Analytics
            </Text>
            <Text className="text-[10px] uppercase tracking-widest text-text3 font-bold mt-0.5">
              Spending Insights
            </Text>
          </View>
        </View>

        {/* Spending Summary */}
        <View className="bg-surface border border-border rounded-2xl p-5 mb-6">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2">
            Total Spending
          </Text>
          <Text className="text-3xl font-black text-text mb-1">
            {formatAmount(totalSpending)}
          </Text>
          <Text className="text-[10px] text-text3">
            across {categories.length} categories
          </Text>
        </View>

        {/* Category Breakdown */}
        <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
          Category Breakdown
        </Text>
        {categories.length === 0 ? (
          <View className="bg-surface border border-border rounded-xl p-6 items-center">
            <Text className="text-text3 text-xs">No spending data available</Text>
          </View>
        ) : (
          categories.map((cat, i) => {
            const amount = Number(cat.totalAmount) || 0;
            const pct = totalSpending > 0 ? (amount / totalSpending) * 100 : 0;
            return (
              <View
                key={i}
                className="bg-surface border border-border rounded-xl p-4 mb-2"
              >
                <View className="flex-row justify-between items-center mb-2">
                  <Text className="text-sm font-bold text-text">
                    {cat.categoryName || 'Unknown'}
                  </Text>
                  <Text className="text-sm font-black text-accent">
                    {formatAmount(amount)}
                  </Text>
                </View>
                <View className="h-1.5 bg-bg3 rounded-full overflow-hidden">
                  <View
                    className="h-full bg-accent rounded-full"
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </View>
                <Text className="text-[9px] text-text3 mt-1.5 text-right">
                  {pct.toFixed(1)}%
                </Text>
              </View>
            );
          })
        )}

        {/* Cash Flow Trend */}
        {trend.length > 0 && (
          <View className="mt-6">
            <Text className="text-sm font-black text-text uppercase tracking-wider mb-3">
              Cash Flow Trend
            </Text>
            {trend.map((t, i) => (
              <View
                key={i}
                className="bg-surface border border-border rounded-xl p-3 mb-2 flex-row justify-between items-center"
              >
                <Text className="text-xs font-bold text-text">{t.month}</Text>
                <View className="flex-row gap-4">
                  <Text className="text-xs font-bold text-green">
                    +{formatAmount(t.income || 0)}
                  </Text>
                  <Text className="text-xs font-bold text-red">
                    -{formatAmount(t.expense || 0)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
