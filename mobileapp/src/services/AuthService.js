import api from '../api/httpClient';
import { storeTokens, clearTokens } from '../api/httpClient';

/**
 * AuthService — handles authentication network requests (ISP).
 * Focused solely on auth-related endpoints.
 */
const AuthService = {
  login: async (email, password) => {
    const response = await api.post('/users/login', { email, password });
    if (response.success && response.data?.accessToken) {
      await storeTokens(response.data.accessToken, response.data.refreshToken);
    }
    return response;
  },

  register: async (name, email, password) => {
    return api.post('/users/register', { name, email, password });
  },

  logout: async () => {
    try {
      await api.put('/users/logout');
    } finally {
      await clearTokens();
    }
  },

  getSelf: async () => {
    return api.get('/users/self-identification');
  },

  forgotPassword: async (email) => {
    return api.post('/users/forgot-password', { email });
  },

  resetPassword: async (token, password) => {
    return api.post(`/users/reset-password/${token}`, { password });
  },

  resendVerification: async (email) => {
    return api.post('/users/resend-verification', { email });
  },
};

export default AuthService;
