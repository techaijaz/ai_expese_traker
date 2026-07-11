import httpClient from '../api/httpClient';

/**
 * DashboardService — handles dashboard/report network requests (ISP/LSP).
 * Matches backend reportRouter endpoints and standardizes response outputs.
 */
const DashboardService = {
  getOverview: async (params = {}) => {
    try {
      const { data } = await httpClient.get('/reports/overview', params);
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch overview metrics',
      };
    }
  },

  getCategories: async (params = {}) => {
    try {
      const { data } = await httpClient.get('/reports/categories', params);
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch category statistics',
      };
    }
  },

  getTrend: async (params = {}) => {
    try {
      const { data } = await httpClient.get('/reports/trend', params);
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch cash flow trends',
      };
    }
  },

  getRecent: async () => {
    try {
      const { data } = await httpClient.get('/reports/recent');
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch recent transactions',
      };
    }
  },

  getUpcoming: async () => {
    try {
      const { data } = await httpClient.get('/reports/upcoming');
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch upcoming payments',
      };
    }
  },

  getBudgetPerformance: async () => {
    try {
      const { data } = await httpClient.get('/budget/performance');
      return { success: true, data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch budget performance',
      };
    }
  },
};

export default DashboardService;
