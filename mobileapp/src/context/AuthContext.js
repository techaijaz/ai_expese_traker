import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AuthService from '../services/AuthService';
import { getStoredToken, clearTokens } from '../api/httpClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const applyUser = useCallback((userData) => {
    setUser(userData);
    setIsAuthenticated(!!userData);
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const token = await getStoredToken();
        if (token) {
          const response = await AuthService.getSelf();
          if (response.success) {
            applyUser(response.data);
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
  }, [applyUser]);

  const login = async (email, password) => {
    const response = await AuthService.login(email, password);
    if (response.success) {
      const userData = {
        ...response.data.user,
        accessToken: response.data.accessToken,
      };
      applyUser(userData);
    }
    return response;
  };

  const googleLogin = async (credential) => {
    const response = await AuthService.googleLogin(credential);
    if (response.success) {
      const userData = {
        ...response.data.user,
        accessToken: response.data.accessToken,
      };
      applyUser(userData);
    }
    return response;
  };

  const register = async (name, email, password) => {
    return AuthService.register(name, email, password);
  };

  const logout = async () => {
    try {
      await AuthService.logout();
    } finally {
      applyUser(null);
    }
  };

  const refreshUser = async () => {
    const response = await AuthService.getSelf();
    if (response.success) {
      applyUser(response.data);
    }
    return response;
  };

  const value = {
    user,
    setUser: applyUser,
    isLoading,
    isAuthenticated,
    login,
    googleLogin,
    register,
    logout,
    refreshUser,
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
