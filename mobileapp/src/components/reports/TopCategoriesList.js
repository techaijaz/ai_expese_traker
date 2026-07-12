import React from 'react';
import { View, Text } from 'react-native';
import { FileText, TrendingUp } from 'lucide-react-native';

const BAR_COLORS = ['#EF4444', '#F59E0B', '#8B5CF6', '#10B981', '#14B8A6'];

export default function TopCategoriesList({ categories = [], activeTab = 'Overview', formatAmount }) {
  const title =
    activeTab === 'Income' ? 'Top Income Categories' : 'Top Spending Categories';

  return (
    <View className="bg-surface border border-border/40 rounded-2xl p-5 mb-5 overflow-hidden">
      <View className="border-b border-border/50 pb-4 mb-5">
        <Text className="text-base font-black text-text">{title}</Text>
      </View>

      {categories.length > 0 ? (
        categories.slice(0, 5).map((cat, idx) => {
          const barColor = activeTab === 'Income' ? '#10B981' : BAR_COLORS[idx] || BAR_COLORS[4];
          const barWidth = Math.min(Math.max(Number(cat.percentageOfTotal) || 0, 0), 100);

          return (
            <View key={idx} className="mb-5">
              <View className="flex-row justify-between items-end mb-2">
                <View className="flex-row items-center gap-3 flex-1 mr-2 min-w-0">
                  <View className="w-6 h-6 rounded-lg bg-bg3 border border-border items-center justify-center shrink-0">
                    <Text className="text-[10px] font-bold text-text3">{idx + 1}</Text>
                  </View>
                  <Text className="text-sm font-semibold text-text2 flex-1 min-w-0" numberOfLines={1}>
                    {cat.categoryName}
                  </Text>
                </View>
                <Text className="text-sm font-black text-text shrink-0">{formatAmount(cat.totalAmount)}</Text>
              </View>

              <View className="flex-row">
                <View className="w-6 mr-3 shrink-0" />
                <View className="flex-1 min-w-0">
                  <View className="h-2 bg-bg3 rounded-full overflow-hidden border border-border/50">
                    <View
                      className="h-full rounded-full"
                      style={{ width: `${barWidth}%`, backgroundColor: barColor }}
                    />
                  </View>

                  <View className="flex-row items-center gap-1.5 mt-1.5">
                    <TrendingUp
                      size={12}
                      color={activeTab === 'Income' ? '#10B981' : '#EF4444'}
                      style={activeTab === 'Income' ? undefined : { transform: [{ rotate: '180deg' }] }}
                    />
                    <Text className="text-[10px] text-text3 font-medium flex-1" numberOfLines={1}>
                      <Text className="text-text2 font-bold">{cat.percentageOfTotal || 0}%</Text>
                      {' '}of total {activeTab === 'Income' ? 'income' : 'spending'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          );
        })
      ) : (
        <View className="items-center justify-center py-10 gap-2">
          <FileText size={48} color="#6B6B80" style={{ opacity: 0.2 }} />
          <Text className="text-text3 text-sm">No category data for this period</Text>
        </View>
      )}
    </View>
  );
}
