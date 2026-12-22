import axios from 'axios';
import { persistor } from '@/redux/store';
import { isNetworkError, notifyNetworkErrorOnce, tagNetworkError } from '@/utils/networkError';
import { DATA_CHANGED } from '@/hooks/useDataChanged';

const instance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Ensure cookies are sent with requests
});

const cancelMap = new Map();

let isRefreshing = false; // To prevent multiple simultaneous refresh calls
let failedQueue = []; // Queue to store failed requests during token refresh

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  failedQueue = [];
};

let inMemoryToken = null;

/**
 * Sets the access token in memory for immediate use in subsequent requests.
 * This helps avoid race conditions where localStorage hasn't updated yet.
 */
export const setInMemoryToken = (token) => {
  inMemoryToken = token;
};

// Function to get access token from persisted redux state or in-memory cache
const getAccessToken = () => {
  if (inMemoryToken) return inMemoryToken;
  
  try {
    const root = localStorage.getItem('persist:root');
    if (!root) return null;
    const parsedRoot = JSON.parse(root);
    const auth = JSON.parse(parsedRoot.auth);
    return auth.user?.accessToken;
  } catch (error) {
    console.error('Error getting access token:', error);
    return null;
  }
};

/** The access token the next request would carry. */
export const currentAccessToken = () => getAccessToken();

// Request interceptor
instance.interceptors.request.use(
  function (config) {
    const accessToken = getAccessToken();
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // Dates are sent as this clock shows them; the server needs to know how far it is from UTC
    config.headers['X-Tz-Offset'] = -new Date().getTimezoneOffset();

    const requestKey = `${config.method}:${config.url}`;
    // A newer query replaces an older one. A cancelled request never settles, so two callers
    // asking for the very same thing must both be left to finish.
    const query = JSON.stringify(config.params ?? {});
    const previous = cancelMap.get(requestKey);
    if (previous && previous.query !== query) {
      previous.source.cancel('Canceled due to a new request.');
    }

    const source = axios.CancelToken.source();
    config.cancelToken = source.token;
    cancelMap.set(requestKey, { source, query });

    return config;
  },
  function (error) {
    return Promise.reject(error);
  }
);

// Response interceptor
instance.interceptors.response.use(
  function (response) {
    const requestKey = `${response.config.method}:${response.config.url}`;
    cancelMap.delete(requestKey);
    const { method, url } = response.config;
    // Bell housekeeping and sign-in don't change anything a page shows.
    if (method !== 'get' && !/^\/(notifications|users)\b/.test(url)) {
      window.dispatchEvent(new Event(DATA_CHANGED));
    }
    return response;
  },
  async function (error) {
    const originalRequest = error.config;

    if (axios.isCancel(error)) {
      return new Promise(() => {});
    }

    if (isNetworkError(error)) {
      notifyNetworkErrorOnce();
      return Promise.reject(tagNetworkError(error));
    }

    if (error.response?.status === 401) {
      // Skip refresh logic for authentication routes
      const authRoutes = [
        '/users/login',
        '/users/google-login',
        '/users/register',
        '/users/forgot-password',
        '/users/reset-password',
        '/users/verify-email',
        '/users/resend-verification',
      ];

      if (authRoutes.includes(originalRequest.url)) {
        return Promise.reject(error);
      }

      // If the request was to the refresh token endpoint and it failed, OR if we've already retried
      if (
        originalRequest.url === '/users/refresh-token' ||
        originalRequest._retry
      ) {
        if (isNetworkError(error)) {
          notifyNetworkErrorOnce();
          return Promise.reject(tagNetworkError(error));
        }

        localStorage.clear();
        window.location.href = '/';
        return Promise.reject(error);
      }

      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return instance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const { data } = await instance.post('/users/refresh-token', {});
        const { accessToken } = data.data;
        
        // Update in-memory token so subsequent requests use the fresh one
        setInMemoryToken(accessToken);

        processQueue(null, accessToken);

        // Retry the original request
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return instance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        if (isNetworkError(refreshError)) {
          notifyNetworkErrorOnce();
          return Promise.reject(tagNetworkError(refreshError));
        }

        // Clear session and redirect to login if refresh fails
        persistor.pause();
        persistor.purge().then(() => {
          localStorage.clear();
          setInMemoryToken(null);
          window.location.href = '/';
        });
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }


    // the server says the app is locked: bring up the lock screen
    if (error.response?.status === 423) {
      window.dispatchEvent(new Event('app-locked'));
    }

    if (error.config) {
      const requestKey = `${error.config.method}:${error.config.url}`;
      cancelMap.delete(requestKey);
    }

    return Promise.reject(error);
  }
);

export default instance;
