import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import dayjs from 'dayjs';
import axiosInstance from '@/utils/axiosInstance';
import useFormat from '@/hooks/useFormat';

// New Premium Components
import DashboardStats from '@/features/dashboard/components/DashboardStats';
import CashFlowChart from '@/features/dashboard/components/CashFlowChart';
import SpendingDonut from '@/features/dashboard/components/SpendingDonut';
import BudgetOverview from '@/features/dashboard/components/BudgetOverview';
import UpcomingPayments from '@/features/dashboard/components/UpcomingPayments';
import RecentTransactionsMini from '@/features/dashboard/components/RecentTransactionsMini';

import { toast } from 'sonner';

function Dashboard() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [trend, setTrend] = useState([]);
  const [recent, setRecent] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [refetchTick, setRefetchTick] = useState(0);

  const { formatAmount } = useFormat();
  const { user } = useSelector((state) => state.auth);
  const { dateRange } = useSelector((state) => state.dashboard);
  const [resending, setResending] = useState(false);

  const handleResend = async () => {
    setResending(true);
    try {
      const response = await axiosInstance.post('/users/resend-verification', {
        email: user.email,
      });
      if (response.data.success) {
        toast.success('Verification email resent! Please check your inbox.');
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to resend verification.',
      );
    } finally {
      setResending(false);
    }
  };

  useEffect(() => {
    const handler = () => setRefetchTick((t) => t + 1);
    window.addEventListener('refetch-system-metrics', handler);
    return () => window.removeEventListener('refetch-system-metrics', handler);
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const params = {};
        if (dateRange.from && dateRange.to) {
          params.startDate = dateRange.from;
          params.endDate = dateRange.to;
        }

        const [overviewRes, categoriesRes, trendRes, recentRes, upcomingRes, budgetsRes] =
          await Promise.all([
            axiosInstance.get('/reports/overview', { params }),
            axiosInstance.get('/reports/categories', { params }),
            // Cash Flow is always month-wise for the last 6 months (not tied to KPI date range)
            axiosInstance.get('/reports/trend', {
              params: {
                period: 'last6months',
                groupBy: 'month',
              },
            }),
            axiosInstance.get('/reports/recent'),
            axiosInstance.get('/reports/upcoming'),
            axiosInstance.get('/budget/performance'),
          ]);

        const overviewData = overviewRes.data?.data;
        const categoriesData = categoriesRes.data?.data?.categories;
        const trendData = trendRes.data?.data;
        const recentData = recentRes.data?.data;
        const upcomingData = upcomingRes.data?.data;
        const budgetsData = budgetsRes.data?.data;

        setOverview(overviewData || null);
        setCategories(Array.isArray(categoriesData) ? categoriesData : []);
        setTrend(Array.isArray(trendData) ? trendData : []);
        setRecent(Array.isArray(recentData) ? recentData : []);
        setUpcoming(Array.isArray(upcomingData) ? upcomingData : []);
        setBudgets(Array.isArray(budgetsData) ? budgetsData : []);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      }
    };

    fetchDashboardData();
  }, [dateRange, refetchTick]);

  const statsData = {
    totalBalance: formatAmount(overview?.totalBalance || 0),
    balanceTrend:
      (overview?.comparison?.savingsChange || 0) >= 0 ? 'up' : 'down',
    balanceTrendValue: Math.abs(overview?.comparison?.savingsChange || 0),

    monthlyIncome: formatAmount(overview?.currentMonth?.income || 0),
    incomeTrend: (overview?.comparison?.incomeChange || 0) >= 0 ? 'up' : 'down',
    incomeTrendValue: Math.abs(overview?.comparison?.incomeChange || 0),

    monthlyExpense: formatAmount(overview?.currentMonth?.expense || 0),
    expenseTrend:
      (overview?.comparison?.expenseChange || 0) <= 0 ? 'down' : 'up',
    expenseTrendValue: Math.abs(overview?.comparison?.expenseChange || 0),
  };

  const donutData = Array.isArray(categories) ? categories.map((c) => ({
    name: c.categoryName,
    value: Number(c.totalAmount) || 0,
  })) : [];
  
  const totalSpending = Array.isArray(categories) ? categories.reduce(
    (acc, curr) => acc + (Number(curr.totalAmount) || 0),
    0,
  ) : 0;

  const cashFlowData = (() => {
    if (!Array.isArray(trend)) return [];

    const byLabel = {};
    for (const t of trend) {
      const key = String(t.month || t.label || '').slice(0, 7); // YYYY-MM
      if (!/^\d{4}-\d{2}$/.test(key)) continue;
      byLabel[key] = {
        income: Number(t.income) || 0,
        expense: Number(t.expense) || 0,
      };
    }

    // Always show last 6 calendar months (fill gaps with 0)
    const months = [];
    const cursor = dayjs().startOf('month').subtract(5, 'month');
    for (let i = 0; i < 6; i += 1) {
      const m = cursor.add(i, 'month');
      const key = m.format('YYYY-MM');
      const point = byLabel[key] || { income: 0, expense: 0 };
      months.push({
        month: m.format('MMM'),
        income: point.income,
        expense: point.expense,
      });
    }
    return months;
  })();

  const displayBudgets = Array.isArray(budgets) ? budgets.map((b) => ({
    categoryName: b.categoryName || b.category?.name || 'Unknown',
    totalAmount: b.spentAmount,
    limit: b.budgetAmount,
  })) : [];


  const isUnconfirmed = user && Number(user.isAccountConfirmed) === 0;

  return (
    <div className="page-body">
      {isUnconfirmed && (
        <div className="mb-6 p-4 bg-amber-bg border border-amber-border rounded-xl flex items-center justify-between animate-fadeIn">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-amber">
              warning
            </span>
            <div>
              <p className="text-sm font-semibold text-text">
                Verify your email address
              </p>
              <p className="text-xs text-text2">
                Please verify your email to ensure full account security and
                access to all features.
              </p>
            </div>
          </div>
          <button
            onClick={handleResend}
            disabled={resending}
            className="px-4 py-2 bg-amber text-bg font-bold rounded-lg text-xs hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
          >
            {resending ? 'Sending...' : 'Resend Email'}
          </button>
        </div>
      )}
      {/* Row 1: Key Stats */}
      <DashboardStats stats={statsData} />

      {/* Row 2: Cash Flow + Spending Donut */}
      <div className="grid-3">
        <CashFlowChart data={cashFlowData} />
        <SpendingDonut data={donutData} total={totalSpending} />
      </div>

      {/* Row 3: Recent Txns | Budget Overview | Upcoming Payments */}
      <div
        className="flex flex-wrap gap-4"
        style={{ marginBottom: 24 }}
      >
        <div style={{ flex: '1 1 300px' }}>
          <RecentTransactionsMini
            transactions={recent}
            onViewAll={() => navigate('/transactions')}
          />
        </div>
        <div style={{ flex: '1 1 300px' }}>
          <BudgetOverview budgets={displayBudgets} />
        </div>
        <div style={{ flex: '1 1 300px' }}>
          <UpcomingPayments payments={upcoming} />
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
