import { useState } from 'react';
import { useAuthContext } from '../context/AuthContext';
import AuthService from '../services/AuthService';
import { getNetworkErrorMessage } from '../utils/networkError';

export default function useAuth() {
  const { login, googleLogin, isAuthenticated, user, isLoading: authLoading, logout, refreshUser } = useAuthContext();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLogin = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await login(email, password);
      if (!response.success) {
        setError(response.data?.message || response.message || 'Login failed.');
      }
      return response;
    } catch (err) {
      const message =
        err.response?.status === 429
          ? 'Too many login attempts. Please try again in 15 minutes.'
          : getNetworkErrorMessage(err);
      setError(message);
      return { success: false, message };
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async (credential) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await googleLogin(credential);
      if (!response.success) setError(response.message || 'Google login failed.');
      return response;
    } catch (err) {
      const message = getNetworkErrorMessage(err);
      setError(message);
      return { success: false, message };
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await logout();
    } finally {
      setIsLoading(false);
    }
  };

  return {
    user,
    isAuthenticated,
    authLoading,
    isLoading,
    error,
    setError,
    handleLogin,
    handleGoogleLogin,
    handleLogout,
    refreshUser,
  };
}
