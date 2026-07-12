import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { tagNetworkError } from '../utils/networkError';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.16:8080/api/v1';

/**
 * Centralized HTTP client (DIP).
 * All services depend on this abstraction, not on Axios directly.
 * To swap the network layer, replace only this file.
 */
const httpClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Token helpers (Secure Store) ──────────────────────────────────
export const TOKEN_KEY = 'access_token';
export const REFRESH_TOKEN_KEY = 'refresh_token';

export const getStoredToken = async () => {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const storeTokens = async (accessToken, refreshToken) => {
  await SecureStore.setItemAsync(TOKEN_KEY, accessToken);
  if (refreshToken) {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  }
};

export const clearTokens = async () => {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
};

// ── Request interceptor ───────────────────────────────────────────
httpClient.interceptors.request.use(async (config) => {
  const token = await getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor (token refresh) ──────────────────────────
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((p) => (token ? p.resolve(token) : p.reject(error)));
  failedQueue = [];
};

httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(tagNetworkError(error));
    }

    // Skip refresh for auth routes
    const authRoutes = [
      '/users/login',
      '/users/register',
      '/users/google-login',
      '/users/refresh-token',
    ];
    if (authRoutes.includes(originalRequest.url)) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return httpClient(originalRequest);
      });
    }

    isRefreshing = true;

    try {
      const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      const { data } = await httpClient.post('/users/refresh-token', {
        refreshToken,
      });
      const newAccessToken = data.data.accessToken;

      await storeTokens(newAccessToken, data.data.refreshToken || refreshToken);
      processQueue(null, newAccessToken);

      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      return httpClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      await clearTokens();
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

// ── Public interface (abstraction layer) ──────────────────────────
const api = {
  get: async (url, params = {}) => {
    const response = await httpClient.get(url, { params });
    return response.data;
  },
  post: async (url, data = {}, config = {}) => {
    const response = await httpClient.post(url, data, config);
    return response.data;
  },
  put: async (url, data = {}) => {
    const response = await httpClient.put(url, data);
    return response.data;
  },
  patch: async (url, data = {}) => {
    const response = await httpClient.patch(url, data);
    return response.data;
  },
  delete: async (url, data = {}) => {
    const response = await httpClient.delete(url, { data });
    return response.data;
  },
};

export default api;
