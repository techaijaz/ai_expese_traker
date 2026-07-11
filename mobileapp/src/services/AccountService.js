import httpClient from '../api/httpClient';

/**
 * AccountService — handles account-related network requests (ISP/LSP).
 */
const AccountService = {
  getAll: async () => {
    try {
      const { data } = await httpClient.get('/accounts');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch accounts',
      };
    }
  },

  create: async (accountData) => {
    try {
      const { data } = await httpClient.post('/accounts', accountData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create account',
      };
    }
  },

  update: async (id, accountData) => {
    try {
      const { data } = await httpClient.patch(`/accounts/${id}`, accountData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update account',
      };
    }
  },

  delete: async (id) => {
    try {
      const { data } = await httpClient.delete(`/accounts/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete account',
      };
    }
  },

  transferFunds: async (transferData) => {
    try {
      const { data } = await httpClient.post('/accounts/transfer-funds', transferData);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to transfer funds',
      };
    }
  },
};

export default AccountService;
