import { useState, useEffect, useCallback } from 'react';
import DashboardService from '../services/DashboardService';

/**
 * useDashboard — custom hook for dashboard data fetching (SRP).
 * Handles loading stats, category breakdown, cash flow trends, recent transactions,
 * budgets, and upcoming subscriptions.
 */
export default function useDashboard(period = 'monthly') {
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [trend, setTrend] = useState([]);
  const [recent, setRecent] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = { period };

      // Cash Flow chart is always last 6 calendar months (month bars),
      // independent of the KPI period selector.
      const [overviewRes, categoriesRes, trendRes, recentRes, upcomingRes, budgetsRes] =
        await Promise.all([
          DashboardService.getOverview(params),
          DashboardService.getCategories(params),
          DashboardService.getTrend({ period: 'last6months', groupBy: 'month' }),
          DashboardService.getRecent(),
          DashboardService.getUpcoming(),
          DashboardService.getBudgetPerformance(),
        ]);

      if (
        overviewRes.success &&
        categoriesRes.success &&
        trendRes.success &&
        recentRes.success &&
        upcomingRes.success &&
        budgetsRes.success
      ) {
        setOverview(overviewRes.data || null);
        setCategories(Array.isArray(categoriesRes.data?.categories) ? categoriesRes.data.categories : []);

        // Normalize to { month: 'MMM', income, expense } for last 6 months
        const rawTrend = Array.isArray(trendRes.data) ? trendRes.data : [];
        const byLabel = {};
        for (const t of rawTrend) {
          const key = String(t.month || t.label || '').slice(0, 7);
          if (!/^\d{4}-\d{2}$/.test(key)) continue;
          byLabel[key] = {
            income: Number(t.income) || 0,
            expense: Number(t.expense) || 0,
          };
        }
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i -= 1) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const point = byLabel[key] || { income: 0, expense: 0 };
          months.push({
            month: d.toLocaleString('en', { month: 'short' }),
            income: point.income,
            expense: point.expense,
          });
        }
        setTrend(months);
        setRecent(Array.isArray(recentRes.data) ? recentRes.data : []);
        setUpcoming(Array.isArray(upcomingRes.data) ? upcomingRes.data : []);
        setBudgets(Array.isArray(budgetsRes.data) ? budgetsRes.data : []);
      } else {
        // Collect first error message
        const firstError =
          overviewRes.message ||
          categoriesRes.message ||
          trendRes.message ||
          recentRes.message ||
          upcomingRes.message ||
          budgetsRes.message;
        setError(firstError || 'Failed to fetch dashboard data.');
      }
    } catch (err) {
      setError('An unexpected error occurred while loading dashboard metrics.');
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  // Derived stats matching web DashboardStats logic
  const stats = {
    totalBalance: overview?.totalBalance || 0,
    balanceTrend: (overview?.comparison?.savingsChange || 0) >= 0 ? 'up' : 'down',
    balanceTrendValue: Math.abs(overview?.comparison?.savingsChange || 0),

    monthlyIncome: overview?.currentMonth?.income || 0,
    incomeTrend: (overview?.comparison?.incomeChange || 0) >= 0 ? 'up' : 'down',
    incomeTrendValue: Math.abs(overview?.comparison?.incomeChange || 0),

    monthlyExpense: overview?.currentMonth?.expense || 0,
    expenseTrend: (overview?.comparison?.expenseChange || 0) <= 0 ? 'down' : 'up',
    expenseTrendValue: Math.abs(overview?.comparison?.expenseChange || 0),
  };

  return {
    stats,
    categories,
    trend,
    recent,
    upcoming,
    budgets,
    isLoading,
    error,
    refresh: fetchDashboard,
  };
}
