import api from '../api/httpClient';

const PartyService = {
  getAll: async () => api.get('/parties'),
  create: async (partyData) => api.post('/parties', partyData),
  delete: async (id) => api.delete(`/parties/${id}`),
  update: async (id, data) => api.put(`/parties/${id}`, data),
};

export default PartyService;
