import httpClient from '../api/httpClient';

/**
 * AccountService — handles account-related network requests (ISP/LSP).
 */
const AccountService = {
  getAll: async () => {
    try {
      const res = await httpClient.get('/accounts');
      return { success: true, data: res?.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch accounts',
      };
    }
  },

  create: async (accountData) => {
    try {
      const res = await httpClient.post('/accounts', accountData);
      return { success: true, data: res?.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create account',
      };
    }
  },

  update: async (id, accountData) => {
    try {
      const res = await httpClient.patch(`/accounts/${id}`, accountData);
      return { success: true, data: res?.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update account',
      };
    }
  },

  delete: async (id) => {
    try {
      const res = await httpClient.delete(`/accounts/${id}`);
      return { success: true, message: res?.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete account',
      };
    }
  },

  transferFunds: async ({ accountId, targetAccountId, amount, title }) => {
    try {
      const res = await httpClient.post('/accounts/transfer-funds', {
        accountId,
        targetAccountId,
        amount,
        title,
      });
      return { success: true, message: res?.message, data: res?.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to transfer funds',
      };
    }
  },
};

export default AccountService;
