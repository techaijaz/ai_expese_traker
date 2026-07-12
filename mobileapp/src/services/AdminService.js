import api from '../api/httpClient';

const AdminService = {
  getDashboard: async () => api.get('/admin/stats'),

  getUsers: async (params = {}) => {
    return api.get('/admin/users', params);
  },

  updateUser: async (userId, payload) => {
    return api.put(`/admin/users/${userId}`, payload);
  },

  deleteUser: async (userId) => {
    return api.delete(`/admin/users/${userId}`);
  },
};

export default AdminService;
