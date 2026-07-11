import httpClient from '../api/httpClient';

/**
 * BudgetService — modular service for budget endpoints (ISP).
 * Extends the interface segregated API layout.
 */
const BudgetService = {
  /**
   * Create a new budget goal.
   */
  create: async (budgetData) => {
    try {
      const { data } = await httpClient.post('/budget', budgetData);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create budget',
      };
    }
  },

  /**
   * Get budget performance status (spent vs limit).
   */
  getPerformance: async () => {
    try {
      const { data } = await httpClient.get('/budget/performance');
      return { success: true, data: data.data || [], message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch budget performance',
      };
    }
  },

  /**
   * Update an existing budget goal.
   */
  update: async (id, budgetData) => {
    try {
      const { data } = await httpClient.patch(`/budget/${id}`, budgetData);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update budget',
      };
    }
  },

  /**
   * Delete a budget goal.
   */
  delete: async (id) => {
    try {
      const { data } = await httpClient.delete(`/budget/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete budget',
      };
    }
  },
};

export default BudgetService;
