import api from '../api/httpClient';

const NotificationService = {
  getAll: async () => {
    return api.get('/notifications');
  },

  markRead: async (publicId) => {
    return api.patch(`/notifications/${publicId}`);
  },

  markAllRead: async () => {
    return api.post('/notifications/mark-all-read');
  },
};

export default NotificationService;
