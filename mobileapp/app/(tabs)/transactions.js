import React from 'react';
import { View, Text, FlatList, RefreshControl, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeftRight, Menu, Plus, Bell } from 'lucide-react-native';
import useExpenses from '../../src/hooks/useExpenses';
import TransactionCard from '../../src/components/common/TransactionCard';
import Button from '../../src/components/common/Button';
import SideMenu from '../../src/components/common/SideMenu';

/**
 * TransactionsScreen — pure presentation (SRP).
 * Mirrors the web Transactions.jsx layout.
 * All data & logic from useExpenses hook.
 */
export default function TransactionsScreen() {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const {
    transactions,
    totals,
    isLoading,
    page,
    setPage,
    totalPages,
    refresh,
  } = useExpenses();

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

  const renderHeader = () => (
    <View>
      {/* Top Header */}
      <View className="flex-row items-center justify-between mb-6">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity onPress={() => setMenuOpen(true)}>
            <Menu size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text className="text-2xl font-black text-text tracking-tight">
            Transactions
          </Text>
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

      {/* Summary Cards */}
      <View className="flex-row gap-3 mb-6">
        <View className="flex-1 bg-green/10 border border-green/20 rounded-xl p-3">
          <Text className="text-[9px] uppercase tracking-widest text-green font-bold mb-1">
            Inflow
          </Text>
          <Text className="text-lg font-black text-green">
            {formatAmount(totals.income)}
          </Text>
        </View>
        <View className="flex-1 bg-red/10 border border-red/20 rounded-xl p-3">
          <Text className="text-[9px] uppercase tracking-widest text-red font-bold mb-1">
            Outflow
          </Text>
          <Text className="text-lg font-black text-red">
            {formatAmount(totals.expense)}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderFooter = () => {
    if (isLoading && transactions.length > 0) {
      return (
        <View className="py-4 items-center">
          <ActivityIndicator size="small" color="#7C5CFC" />
        </View>
      );
    }

    if (totalPages > 1) {
      return (
        <View className="flex-row justify-between items-center py-4">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Text className="text-text3 text-xs font-bold">
            {page} / {totalPages}
          </Text>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onPress={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </View>
      );
    }

    return null;
  };

  const renderEmpty = () => (
    <View className="bg-surface border border-border rounded-xl p-8 items-center mt-4">
      <Text className="text-text3 text-sm font-bold mb-1">No transactions yet</Text>
      <Text className="text-text3 text-xs">
        Add your first transaction to get started.
      </Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <FlatList
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <TransactionCard
            transaction={item}
            formatAmount={formatAmount}
            onPress={() => {}}
          />
        )}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={!isLoading ? renderEmpty : null}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#7C5CFC"
            colors={['#7C5CFC']}
          />
        }
      />
      
      {/* Side Navigation Menu */}
      <SideMenu isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
    </SafeAreaView>
  );
}
