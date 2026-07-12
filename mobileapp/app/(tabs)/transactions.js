import React, { useState } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Activity, ChevronLeft, ChevronRight } from 'lucide-react-native';
import useExpenses from '../../src/hooks/useExpenses';
import useAccounts from '../../src/hooks/useAccounts';
import useCategories from '../../src/hooks/useCategories';
import TransactionSummary from '../../src/components/transactions/TransactionSummary';
import TransactionFilters from '../../src/components/transactions/TransactionFilters';
import TransactionListItem from '../../src/components/transactions/TransactionListItem';
import TransactionModal from '../../src/components/transactions/TransactionModal';
import AppHeader from '../../src/components/common/AppHeader';
import Chatbot from '../../src/components/common/Chatbot';
import { useTheme } from '../../src/context/ThemeContext';

export default function TransactionsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const {
    transactions,
    overview,
    parties,
    inflow,
    outflow,
    netPrecision,
    isLoading,
    isDeleting,
    page,
    setPage,
    totalPages,
    totalRecords,
    startRecord,
    endRecord,
    refresh,
    confirmDelete,
    search,
    setSearch,
    type,
    setType,
    account,
    setAccount,
    category,
    setCategory,
    party,
    setParty,
    dateRange,
    setDateRange,
    resetFilters,
  } = useExpenses();

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const formatAmount = (val) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const formatDate = (date) =>
    date
      ? new Date(date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '';

  const handleEdit = (transaction) => {
    setEditingTransaction(transaction);
    setTxModalOpen(true);
  };

  const handleDeleteClick = (id) => {
    Alert.alert(
      'Confirm Delete',
      'Are you sure you want to permanently remove this transaction? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isDeleting ? 'Deleting...' : 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(id),
        },
      ],
    );
  };

  const renderHeader = () => (
    <View className="px-4 pt-4">
      <AppHeader title={t('common.transactions')} />

      <TransactionSummary
        inflow={inflow}
        outflow={outflow}
        netPrecision={netPrecision}
        overview={overview}
        formatAmount={formatAmount}
      />

      <TransactionFilters
        search={search}
        setSearch={setSearch}
        dateRange={dateRange}
        setDateRange={setDateRange}
        type={type}
        setType={setType}
        account={account}
        setAccount={setAccount}
        category={category}
        setCategory={setCategory}
        party={party}
        setParty={setParty}
        accounts={accounts}
        categoriesList={categories}
        parties={parties}
        resetFilters={resetFilters}
        setPage={setPage}
      />
    </View>
  );

  const renderFooter = () => {
    if (totalRecords === 0 && !isLoading) return null;

    return (
      <View
        className="py-6 px-2 border-t gap-4"
        style={{ borderColor: colors.border }}
      >
        <Text className="text-[11px] font-medium uppercase tracking-wider text-center" style={{ color: colors.text3 }}>
          Showing{' '}
          <Text style={{ color: colors.text, fontWeight: '700' }}>
            {startRecord}-{endRecord}
          </Text>{' '}
          of{' '}
          <Text style={{ color: colors.text, fontWeight: '700' }}>{totalRecords}</Text>{' '}
          transactions
        </Text>

        {totalPages > 1 && (
          <View className="flex-row items-center justify-center gap-2">
            <TouchableOpacity
              onPress={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-8 h-8 rounded-lg items-center justify-center"
              style={{ opacity: page <= 1 ? 0.3 : 1 }}
            >
              <ChevronLeft size={18} color={colors.text3} />
            </TouchableOpacity>
            <Text className="text-[11px] font-bold px-3" style={{ color: colors.text }}>
              {page} / {totalPages}
            </Text>
            <TouchableOpacity
              onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="w-8 h-8 rounded-lg items-center justify-center"
              style={{ opacity: page >= totalPages ? 0.3 : 1 }}
            >
              <ChevronRight size={18} color={colors.text3} />
            </TouchableOpacity>
          </View>
        )}

        {isLoading && transactions.length > 0 ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : null}
      </View>
    );
  };

  const renderEmpty = () => {
    if (isLoading) return null;
    return (
      <View className="h-64 items-center justify-center gap-4 py-8">
        <Activity size={40} color={colors.text3} />
        <Text className="text-sm font-bold uppercase tracking-wider" style={{ color: colors.text }}>
          No Records Found
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <FlatList
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={
          isLoading ? (
            <View className="h-48 items-center justify-center gap-3 mx-4 rounded-2xl border" style={{ borderColor: colors.border, backgroundColor: `${colors.surface}CC` }}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text className="text-[10px] font-black uppercase tracking-widest" style={{ color: colors.text3 }}>
                Syncing Ledger...
              </Text>
            </View>
          ) : (
            renderEmpty
          )
        }
        renderItem={({ item, index }) => (
          <View
            className={`mx-4 px-4 ${index === 0 ? 'rounded-t-2xl border-t border-x' : ''} ${index === transactions.length - 1 ? 'rounded-b-2xl border-b border-x' : 'border-x'}`}
            style={{ backgroundColor: `${colors.surface}CC`, borderColor: colors.border }}
          >
            <TransactionListItem
              transaction={item}
              formatAmount={formatAmount}
              formatDate={formatDate}
              onPress={() => router.push(`/transaction/${item.id}`)}
              onEdit={handleEdit}
              onDelete={handleDeleteClick}
            />
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      <TransactionModal
        visible={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTransaction(null);
        }}
        editTransaction={editingTransaction}
        onSuccess={refresh}
      />
      <Chatbot />
    </SafeAreaView>
  );
}
