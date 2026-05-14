import React from 'react';
import PremiumKpiCard from '@/components/ui/PremiumKpiCard';
import { Wallet, Landmark, Receipt } from 'lucide-react';

export const DashboardStats = ({ stats }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
      <PremiumKpiCard
        title="Total Balance"
        value={stats.totalBalance}
        trend={{
          value: `${stats.balanceTrendValue}%`,
          direction: stats.balanceTrend,
          sentiment: stats.balanceTrend === 'up' ? 'positive' : 'negative',
          label: 'from last period'
        }}
        icon={Wallet}
        color="blue"
      />
      <PremiumKpiCard
        title="Monthly Income"
        value={stats.monthlyIncome}
        trend={{
          value: `${stats.incomeTrendValue}%`,
          direction: stats.incomeTrend,
          sentiment: stats.incomeTrend === 'up' ? 'positive' : 'negative',
          label: 'vs last period'
        }}
        icon={Landmark}
        color="green"
      />
      <PremiumKpiCard
        title="Monthly Expense"
        value={stats.monthlyExpense}
        trend={{
          value: `${stats.expenseTrendValue}%`,
          direction: stats.expenseTrend,
          sentiment: stats.expenseTrend === 'up' ? 'negative' : 'positive', // Up trend for expense is negative
          label: 'vs last period'
        }}
        icon={Receipt}
        color="red"
      />
    </div>
  );
};

export default DashboardStats;

