import api from '../api/httpClient';

const SettingsService = {
  getSettings: async () => {
    return api.get('/user-settings');
  },

  updatePreferences: async (preferences) => {
    return api.put('/user-settings', preferences);
  },

  exportData: async (format = 'json') => {
    return api.get('/users/export', { format });
  },

  hardReset: async (password) => {
    return api.post('/users/hard-reset', { password });
  },

  getStorageStats: async () => {
    return api.get('/users/storage-stats');
  },

  getSubscription: async () => {
    return api.get('/users/subscription');
  },
};

export default SettingsService;
