import api from '../api/httpClient';

const NotificationService = {
  getAll: async () => {
    return api.get('/notifications');
  },

  markRead: async (id) => {
    return api.patch(`/notifications/${id}/read`);
  },

  markAllRead: async () => {
    return api.patch('/notifications/read-all');
  },
};

export default NotificationService;
