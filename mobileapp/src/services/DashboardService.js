import api from '../api/httpClient';

const DashboardService = {
  getOverview: async (params = {}) => api.get('/reports/overview', params),
  getCategories: async (params = {}) => api.get('/reports/categories', params),
  getTrend: async (params = {}) => api.get('/reports/trend', params),
  getRecent: async () => api.get('/reports/recent'),
  getUpcoming: async () => api.get('/reports/upcoming'),
  getBudgetPerformance: async () => api.get('/budget/performance'),
  getReports: async (type = 'summary', params = {}) => api.get(`/reports/${type}`, params),
  getFinancialAnalysis: async (params = {}) => api.get('/reports/analysis', params),
  exportReport: async (type, period) => api.post('/reports/export', { type, period }),
};

export default DashboardService;
