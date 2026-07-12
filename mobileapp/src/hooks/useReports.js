import { useState, useEffect, useCallback } from 'react';
import DashboardService from '../services/DashboardService';

export default function useReports(period = 'monthly', activeTab = 'Overview') {
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [trend, setTrend] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      let type = 'expense';
      if (activeTab === 'Income') type = 'income';

      let trendGroupBy = 'day';
      if (['yearly', 'fy'].includes(period)) {
        trendGroupBy = 'month';
      }

      const params = { period };
      const [overviewRes, categoriesRes, trendRes] = await Promise.all([
        DashboardService.getOverview(params),
        DashboardService.getCategories({ ...params, type }),
        DashboardService.getTrend({ ...params, groupBy: trendGroupBy }),
      ]);

      if (overviewRes.success && categoriesRes.success && trendRes.success) {
        setOverview(overviewRes.data || null);
        setCategories(Array.isArray(categoriesRes.data?.categories) ? categoriesRes.data.categories : []);
        setTrend(Array.isArray(trendRes.data) ? trendRes.data : []);
      } else {
        setError(
          overviewRes.message || categoriesRes.message || trendRes.message || 'Failed to load report data.',
        );
      }
    } catch {
      setError('An unexpected error occurred while loading reports.');
    } finally {
      setIsLoading(false);
    }
  }, [period, activeTab]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return { overview, categories, trend, isLoading, error, refresh: fetchReports };
}
