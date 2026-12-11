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
}) {
  const { formatAmount } = useFormat();

  return (
    <div className="flex flex-wrap gap-4 mb-2">
      <PremiumKpiCard
        title="Money in"
        value={formatAmount(inflow)}
        subtitle="Income"
        icon={ArrowDownLeft}
        color="green"
        trend={
          overview?.comparison?.incomeChange !== undefined && inflow > 0
            ? {
                value: `${Math.abs(overview.comparison.incomeChange)}%`,
                direction:
                  overview.comparison.incomeChange >= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
        delay={100}
        className="flex-1 min-w-[280px]"
      />
      <PremiumKpiCard
        title="Money out"
        value={formatAmount(outflow)}
        subtitle="Expense"
        icon={ArrowUpRight}
        color="red"
        trend={
          overview?.comparison?.expenseChange !== undefined && outflow > 0
            ? {
                value: `${Math.abs(overview.comparison.expenseChange)}%`,
                direction:
                  overview.comparison.expenseChange <= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
        delay={200}
        className="flex-1 min-w-[280px]"
      />
      <PremiumKpiCard
        title="Saved"
        value={`${netPrecision >= 0 ? '+' : ''}${formatAmount(netPrecision)}`}
        subtitle="Money in minus money out"
        icon={netPrecision >= 0 ? TrendingUp : TrendingDown}
        color={netPrecision >= 0 ? 'green' : 'red'}
        badge={
          netPrecision !== 0
            ? {
                text: netPrecision >= 0 ? 'Surplus' : 'Deficit',
                variant: netPrecision >= 0 ? 'success' : 'error',
              }
            : null
        }
        trend={
          overview?.comparison?.savingsChange !== undefined &&
          (inflow > 0 || outflow > 0)
            ? {
                value: `${Math.abs(overview.comparison.savingsChange)}%`,
                direction:
                  overview.comparison.savingsChange >= 0 ? 'up' : 'down',
                label: 'vs last month',
              }
            : null
        }
        delay={300}
        className="flex-1 min-w-[280px]"
      />
    </div>
  );
}
