import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  TouchableWithoutFeedback,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react-native';
import { useAuthContext } from '../../src/context/AuthContext';
import useReports from '../../src/hooks/useReports';
import DashboardService from '../../src/services/DashboardService';
import AppHeader from '../../src/components/common/AppHeader';
import Chatbot from '../../src/components/common/Chatbot';
import KpiCard from '../../src/components/common/KpiCard';
import ReportPeriodModal from '../../src/components/reports/ReportPeriodModal';
import ReportsTrendChart from '../../src/components/reports/ReportsTrendChart';
import TopCategoriesList from '../../src/components/reports/TopCategoriesList';

const TABS = ['Overview', 'Income', 'Expense', 'Savings', 'Cash Flow'];

const PERIOD_LABELS = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
  fy: 'FY (Apr-Mar)',
};

export default function AnalyticsScreen() {
  const { t } = useTranslation();
  const { user } = useAuthContext();
  const prefs = user?.settings || user?.preferences || {};
  const fyLabel =
    prefs.fiscalYear === 'JAN-DEC' || prefs.fiscalYear === 'January-December'
      ? 'FY (Jan-Dec)'
      : 'FY (Apr-Mar)';

  const [activeTab, setActiveTab] = useState('Overview');
  const [period, setPeriod] = useState('monthly');
  const [periodModalVisible, setPeriodModalVisible] = useState(false);
  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { overview, categories, trend, isLoading, refresh } = useReports(period, activeTab);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const formatAmount = (val) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: prefs.currency || 'INR',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const handleExport = async (type) => {
    setExportModalVisible(false);
    setExporting(true);
    try {
      const res = await DashboardService.exportReport(type, period);
      Alert.alert(
        'Export Started',
        res.message || 'Report zipped and emailed successfully!',
      );
    } catch (err) {
      Alert.alert('Export Failed', err.response?.data?.message || 'An error occurred during export');
    } finally {
      setExporting(false);
    }
  };

  const getPeriodLabel = () => {
    if (period === 'fy') return fyLabel;
    return PERIOD_LABELS[period] || 'Monthly';
  };

  const showCategories =
    activeTab === 'Overview' || activeTab === 'Income' || activeTab === 'Expense';
  const showSavingsCard =
    activeTab === 'Overview' || activeTab === 'Savings' || activeTab === 'Cash Flow';

  const { currentMonth, comparison } = overview || {};
  const savingsRate =
    currentMonth?.income > 0
      ? `${Math.round((currentMonth.savings / currentMonth.income) * 100)}% Rate`
      : '0% Rate';

  if (isLoading && !overview) {
    return (
      <SafeAreaView className="flex-1 bg-bg items-center justify-center" edges={['top']}>
        <ActivityIndicator size="large" color="#7C5CFC" />
        <Text className="text-text2 font-medium mt-4">Analyzing financial data...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C5CFC" />
        }
      >
        <AppHeader title={t('common.reports')} />

        <View className="mb-2">
          <Text className="text-2xl font-black text-text tracking-tight">Reports & Analytics</Text>
          <Text className="text-text2 text-xs mt-1">Visualizing your financial ecosystem</Text>
        </View>

        <View className="flex-row flex-wrap gap-2 mb-6 mt-4">
          <TouchableOpacity
            onPress={() => setPeriodModalVisible(true)}
            className="flex-row items-center gap-2 px-3.5 py-2 border border-border rounded-xl bg-transparent"
          >
            <Calendar size={16} color="#7C5CFC" />
            <Text className="text-text2 font-semibold text-sm">{getPeriodLabel()}</Text>
            <ChevronDown size={12} color="#6B6B80" />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExportModalVisible(true)}
            disabled={exporting}
            className="flex-row items-center gap-2 px-4 py-2 bg-accent rounded-xl"
            style={{ opacity: exporting ? 0.7 : 1 }}
          >
            {exporting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Download size={16} color="#fff" />
            )}
            <Text className="text-white font-bold text-sm">Export</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-6 p-1 bg-bg3/50 border border-border rounded-xl"
        >
          {TABS.map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`px-4 py-2 mr-1 rounded-lg ${
                activeTab === tab ? 'bg-surface border border-border/50' : ''
              }`}
            >
              <Text
                className={`text-sm font-semibold ${
                  activeTab === tab ? 'text-accent' : 'text-text2'
                }`}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <KpiCard
          title="Total Income"
          value={formatAmount(currentMonth?.income || 0)}
          trend={{
            value: `${comparison?.incomeChange || 0}%`,
            direction: (comparison?.incomeChange || 0) >= 0 ? 'up' : 'down',
            label: 'from last period',
          }}
          icon={TrendingUp}
          color="green"
          className="mb-3"
        />

        <KpiCard
          title="Total Expenses"
          value={formatAmount(currentMonth?.expense || 0)}
          trend={{
            value: `${Math.abs(comparison?.expenseChange || 0)}%`,
            direction: (comparison?.expenseChange || 0) <= 0 ? 'up' : 'down',
            label: 'from last period',
          }}
          icon={TrendingDown}
          color="red"
          className="mb-3"
        />

        {showSavingsCard && (
          <KpiCard
            title={activeTab === 'Cash Flow' ? 'Net Cash Flow' : 'Net Savings'}
            value={formatAmount(currentMonth?.savings || 0)}
            trend={{
              value: savingsRate,
              direction: 'neutral',
              label: `${period} performance`,
            }}
            icon={Wallet}
            color="purple"
            className="mb-6"
          />
        )}

        <ReportsTrendChart data={trend} activeTab={activeTab} period={period} />

        {showCategories ? (
          <TopCategoriesList
            categories={categories}
            activeTab={activeTab}
            formatAmount={formatAmount}
          />
        ) : (
          <View className="bg-surface border border-border/40 rounded-2xl p-8 items-center mb-5">
            <View className="w-16 h-16 bg-accent/10 rounded-full items-center justify-center mb-4">
              <TrendingUp size={32} color="#7C5CFC" />
            </View>
            <Text className="text-lg font-black text-text mb-2">{activeTab} Analysis</Text>
            <Text className="text-sm text-text2 text-center max-w-[280px]">
              Detailed category breakdowns are available in the Income and Expense tabs. Use this view
              to monitor net performance.
            </Text>
          </View>
        )}
      </ScrollView>

      <Chatbot />

      <ReportPeriodModal
        visible={periodModalVisible}
        onClose={() => setPeriodModalVisible(false)}
        selectedPeriod={period}
        onSelectPeriod={setPeriod}
        fyLabel={fyLabel}
      />

      <Modal
        visible={exportModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setExportModalVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setExportModalVisible(false)}>
          <View className="flex-1 bg-black/60 justify-end">
            <TouchableWithoutFeedback>
              <View className="bg-bg rounded-t-3xl p-6">
                <View className="flex-row items-center justify-between mb-6">
                  <Text className="text-xl font-black text-text">Export Report</Text>
                  <TouchableOpacity onPress={() => setExportModalVisible(false)} className="p-2">
                    <X size={24} color="#6B6B80" />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  onPress={() => handleExport('csv')}
                  className="flex-row items-center gap-3 p-4 rounded-xl border border-border bg-surface mb-3"
                >
                  <FileSpreadsheet size={20} color="#7C5CFC" />
                  <Text className="text-base font-bold text-text">Export CSV (Email)</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleExport('pdf')}
                  className="flex-row items-center gap-3 p-4 rounded-xl border border-border bg-surface"
                >
                  <FileText size={20} color="#7C5CFC" />
                  <Text className="text-base font-bold text-text">Export PDF (Email)</Text>
                </TouchableOpacity>
                <View className="h-4" />
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}
