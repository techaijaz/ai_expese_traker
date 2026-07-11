import { useState } from 'react';
import { useAuthContext } from '../context/AuthContext';

/**
 * useAuth — custom hook for login screen business logic (SRP).
 * Decouples auth side effects from the LoginScreen presentation.
 */
export default function useAuth() {
  const { login, isAuthenticated, user, isLoading: authLoading, logout } = useAuthContext();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleLogin = async (email, password) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await login(email, password);
      if (!response.success) {
        setError(response.data?.message || 'Login failed. Please try again.');
      }
      return response;
    } catch (err) {
      const message =
        err.response?.status === 429
          ? 'Too many login attempts. Please try again in 15 minutes.'
          : err.response?.data?.message || 'An error occurred. Please try again.';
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
    handleLogout,
  };
}
