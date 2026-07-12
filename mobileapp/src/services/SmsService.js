import api from '../api/httpClient';

const SmsService = {
  submitWebhook: async ({ sender, smsContent }) => {
    return api.post('/sms/webhook', { sender, smsContent });
  },

  approve: async (publicId, { accountId, categoryId } = {}) => {
    return api.post(`/sms/${publicId}/approve`, { accountId, categoryId });
  },

  reject: async (publicId) => {
    return api.post(`/sms/${publicId}/reject`);
  },
};

export default SmsService;
