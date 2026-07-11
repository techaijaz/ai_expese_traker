import httpClient from '../api/httpClient';

/**
 * RecurringService — modular service for subscription / recurring billing (ISP).
 */
const RecurringService = {
  getAllTasks: async () => {
    try {
      const { data } = await httpClient.get('/recurring');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch recurring bills',
      };
    }
  },

  createTask: async (taskData) => {
    try {
      const { data } = await httpClient.post('/recurring', taskData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create recurring bill',
      };
    }
  },

  updateTask: async (id, taskData) => {
    try {
      const { data } = await httpClient.patch(`/recurring/${id}`, taskData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update recurring bill',
      };
    }
  },

  deleteTask: async (id) => {
    try {
      const { data } = await httpClient.delete(`/recurring/${id}`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to delete recurring bill',
      };
    }
  },

  toggleTask: async (id) => {
    try {
      const { data } = await httpClient.patch(`/recurring/${id}/toggle`);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to toggle status',
      };
    }
  },

  getHistory: async (id) => {
    try {
      const { data } = await httpClient.get(`/recurring/${id}/history`);
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch history log',
      };
    }
  },
};

export default RecurringService;
