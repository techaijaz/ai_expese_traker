import api from '../api/httpClient';

/**
 * ExpenseService — handles transaction/expense network requests (ISP).
 * Matches backend transactionRouter endpoints.
 */
const ExpenseService = {
  getAll: async (params = {}) => {
    return api.get('/transactions', params);
  },

  getTotals: async (params = {}) => {
    return api.get('/transactions/gettotals', params);
  },

  add: async (data) => {
    return api.post('/transactions', data);
  },

  update: async (id, data) => {
    return api.patch(`/transactions/${id}`, data);
  },

  delete: async (id) => {
    return api.delete(`/transactions/${id}`);
  },
};

export default ExpenseService;
