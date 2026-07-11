import React, { createContext, useContext, useState, useEffect } from 'react';
import AuthService from '../services/AuthService';
import { getStoredToken, clearTokens, storeTokens } from '../api/httpClient';

const AuthContext = createContext(null);

/**
 * AuthProvider — manages global auth state (SRP).
 * Screens never touch auth logic directly; they consume via useAuth().
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Check for existing session on mount
  useEffect(() => {
    const bootstrap = async () => {
      try {
        const token = await getStoredToken();
        if (token) {
          const response = await AuthService.getSelf();
          if (response.success) {
            setUser(response.data);
            setIsAuthenticated(true);
          } else {
            await clearTokens();
          }
        }
      } catch {
        await clearTokens();
      } finally {
        setIsLoading(false);
      }
    };
    bootstrap();
  }, []);

  const login = async (email, password) => {
    const response = await AuthService.login(email, password);
    if (response.success) {
      const userData = {
        ...response.data.user,
        accessToken: response.data.accessToken,
      };
      setUser(userData);
      setIsAuthenticated(true);
    }
    return response;
  };

  const logout = async () => {
    try {
      await AuthService.logout();
    } finally {
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  const value = {
    user,
    setUser,
    isLoading,
    isAuthenticated,
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
