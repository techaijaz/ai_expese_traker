import api from '../api/httpClient';
import { storeTokens, clearTokens } from '../api/httpClient';

const AuthService = {
  login: async (email, password) => {
    const response = await api.post('/users/login', { email, password });
    if (response.success && response.data?.accessToken) {
      await storeTokens(response.data.accessToken, response.data.refreshToken);
    }
    return response;
  },

  googleLogin: async (credential) => {
    const response = await api.post('/users/google-login', { credential });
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

  verifyEmail: async (token) => {
    return api.get(`/users/verify-email/${token}`);
  },

  changePassword: async (payload) => {
    return api.put('/users/change-password', payload);
  },

  updateProfile: async (payload) => {
    return api.put('/users/profile', payload);
  },

  completeOnboarding: async (payload) => {
    return api.post('/onboarding/complete', payload);
  },
};

export default AuthService;
