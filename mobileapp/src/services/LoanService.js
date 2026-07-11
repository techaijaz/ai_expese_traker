import httpClient from '../api/httpClient';

/**
 * LoanService — modular service for loan and debt endpoints (ISP).
 */
const LoanService = {
  // Informal/Personal Loans
  getAllPersonal: async () => {
    try {
      const { data } = await httpClient.get('/loans');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch personal debts',
      };
    }
  },

  createPersonal: async (loanData) => {
    try {
      const { data } = await httpClient.post('/loans', loanData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create debt',
      };
    }
  },

  updatePersonal: async (id, loanData) => {
    try {
      const { data } = await httpClient.patch(`/loans/${id}`, loanData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update debt',
      };
    }
  },

  deletePersonal: async (id) => {
    try {
      const { data } = await httpClient.delete(`/loans/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete debt',
      };
    }
  },

  settlePersonal: async (id) => {
    try {
      const { data } = await httpClient.post(`/loans/${id}/settle`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to settle debt',
      };
    }
  },

  // Formal Bank Loans
  getAllFormal: async () => {
    try {
      const { data } = await httpClient.get('/formal-loans');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch bank loans',
      };
    }
  },

  getFormalDetails: async (id) => {
    try {
      const { data } = await httpClient.get(`/formal-loans/${id}`);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch loan details',
      };
    }
  },

  createFormal: async (loanData) => {
    try {
      const { data } = await httpClient.post('/formal-loans', loanData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create bank loan',
      };
    }
  },

  deleteFormal: async (id) => {
    try {
      const { data } = await httpClient.delete(`/formal-loans/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete bank loan',
      };
    }
  },

  payEMI: async (emiData) => {
    try {
      const { data } = await httpClient.post('/formal-loans/pay-emi', emiData);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to pay EMI',
      };
    }
  },

  prepay: async (prepayData) => {
    try {
      const { data } = await httpClient.post('/formal-loans/prepay', prepayData);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to apply prepayment',
      };
    }
  },

  simulatePrepayment: async (simulationData) => {
    try {
      const { data } = await httpClient.post(
        '/formal-loans/simulate-prepayment',
        simulationData,
      );
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Prepayment simulation failed',
      };
    }
  },
};

export default LoanService;
