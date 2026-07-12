import React from 'react';
import { View } from 'react-native';
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
} from 'lucide-react-native';
import KpiCard from '../common/KpiCard';

export default function TransactionSummary({
  inflow,
  outflow,
  netPrecision,
  overview,
  formatAmount,
}) {
  const fmt = formatAmount || ((v) => String(v ?? 0));

  return (
    <View className="gap-3 mb-2">
      <KpiCard
        title="Total Inflow"
        value={fmt(inflow)}
        icon={ArrowDownLeft}
        color="green"
        trend={
          overview?.comparison?.incomeChange !== undefined && inflow > 0
            ? {
                value: `${Math.abs(overview.comparison.incomeChange)}%`,
                direction: overview.comparison.incomeChange >= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
      />
      <KpiCard
        title="Total Outflow"
        value={fmt(outflow)}
        icon={ArrowUpRight}
        color="red"
        trend={
          overview?.comparison?.expenseChange !== undefined && outflow > 0
            ? {
                value: `${Math.abs(overview.comparison.expenseChange)}%`,
                direction: overview.comparison.expenseChange <= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
      />
      <KpiCard
        title="Net Precision"
        value={`${netPrecision >= 0 ? '+' : ''}${fmt(netPrecision)}`}
        icon={netPrecision >= 0 ? TrendingUp : TrendingDown}
        color={netPrecision >= 0 ? 'green' : 'red'}
        trend={
          overview?.comparison?.savingsChange !== undefined &&
          (inflow > 0 || outflow > 0)
            ? {
                value: `${Math.abs(overview.comparison.savingsChange)}%`,
                direction: overview.comparison.savingsChange >= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
      />
    </View>
  );
}
