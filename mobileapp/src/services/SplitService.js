import httpClient from '../api/httpClient';

/**
 * SplitService — modular service for group bill splitting (ISP).
 */
const SplitService = {
  getAllEvents: async () => {
    try {
      const { data } = await httpClient.get('/split-events');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch split events',
      };
    }
  },

  getEventDetails: async (id) => {
    try {
      const { data } = await httpClient.get(`/split-events/${id}`);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch event details',
      };
    }
  },

  createEvent: async (eventData) => {
    try {
      const { data } = await httpClient.post('/split-events', eventData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create event',
      };
    }
  },

  inviteMember: async (eventId, inviteData) => {
    try {
      const { data } = await httpClient.post(`/split-events/${eventId}/invite`, inviteData);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to invite member',
      };
    }
  },

  acceptInvite: async (eventId) => {
    try {
      const { data } = await httpClient.post(`/split-events/${eventId}/accept`);
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to accept invitation',
      };
    }
  },

  addSpend: async (eventId, spendData) => {
    try {
      const { data } = await httpClient.post(`/split-events/${eventId}/transactions`, spendData);
      return { success: true, data: data.data, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to add expense',
      };
    }
  },

  getSettlement: async (eventId) => {
    try {
      const { data } = await httpClient.get(`/split-events/${eventId}/settlement`);
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to calculate settlements',
      };
    }
  },

  updateStatus: async (eventId, status) => {
    try {
      const { data } = await httpClient.put(`/split-events/${eventId}/status`, { status });
      return { success: true, message: data.message };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to update event status',
      };
    }
  },
};

export default SplitService;
