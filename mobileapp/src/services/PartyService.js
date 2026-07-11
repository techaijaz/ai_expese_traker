import httpClient from '../api/httpClient';

/**
 * PartyService — handles party-related network requests (ISP/LSP).
 */
const PartyService = {
  getAll: async () => {
    try {
      const { data } = await httpClient.get('/parties');
      return { success: true, data: data.data || [] };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to fetch parties',
      };
    }
  },

  create: async (partyData) => {
    try {
      const { data } = await httpClient.post('/parties', partyData);
      return { success: true, data: data.data };
    } catch (err) {
      return {
        success: false,
        message: err.response?.data?.message || 'Failed to create party',
      };
    }
  },
};

export default PartyService;
