import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import PremiumKpiCard from '@/components/ui/PremiumKpiCard';
import useFormat from '@/hooks/useFormat';

export default function TransactionSummary({
  inflow,
  outflow,
  netPrecision,
  totalRecords,
  overview,
  periodLabel,
}) {
  const { formatAmount } = useFormat();
  const money = (value) => (value === null ? '—' : formatAmount(value));
  const known = netPrecision !== null;
  // Nothing comes before "all time", so there is nothing to compare it with
  const comparison = overview?.previousMonth === null ? undefined : overview?.comparison;

  return (
    <div className="flex flex-wrap gap-4 mb-2">
      <PremiumKpiCard
        title="Money in"
        value={money(inflow)}
        subtitle="Income"
        icon={ArrowDownLeft}
        color="green"
        trend={
          comparison?.incomeChange !== undefined && inflow > 0
            ? {
                value: `${Math.abs(comparison.incomeChange)}%`,
                direction: comparison.incomeChange >= 0 ? 'up' : 'down',
                label: periodLabel,
              }
            : null
        }
        delay={100}
        className="flex-1 min-w-[280px]"
      />
      <PremiumKpiCard
        title="Money out"
        value={money(outflow)}
        subtitle="Expense"
        icon={ArrowUpRight}
        color="red"
        trend={
          comparison?.expenseChange !== undefined && outflow > 0
            ? {
                value: `${Math.abs(comparison.expenseChange)}%`,
                direction: comparison.expenseChange >= 0 ? 'up' : 'down',
                // Spending less is the good news
                sentiment: comparison.expenseChange <= 0 ? 'positive' : 'negative',
                label: periodLabel,
              }
            : null
        }
        delay={200}
        className="flex-1 min-w-[280px]"
      />
      <PremiumKpiCard
        title="Saved"
        value={known ? `${netPrecision >= 0 ? '+' : ''}${formatAmount(netPrecision)}` : '—'}
        subtitle="Money in minus money out"
        icon={netPrecision >= 0 ? TrendingUp : TrendingDown}
        color={netPrecision >= 0 ? 'green' : 'red'}
        badge={
          known && netPrecision !== 0
            ? {
                text: netPrecision >= 0 ? 'Surplus' : 'Deficit',
                variant: netPrecision >= 0 ? 'success' : 'error',
              }
            : null
        }
        trend={
          comparison?.savingsChange !== undefined &&
          (inflow > 0 || outflow > 0)
            ? {
                value: `${Math.abs(comparison.savingsChange)}%`,
                direction: comparison.savingsChange >= 0 ? 'up' : 'down',
                label: periodLabel,
              }
            : null
        }
        delay={300}
        className="flex-1 min-w-[280px]"
      />
    </div>
  );
}
