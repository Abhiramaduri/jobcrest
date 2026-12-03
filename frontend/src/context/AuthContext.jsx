import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import authApi from '../api/authApi';
import {
  clearAccessToken,
  getAccessToken,
  refreshAccessToken,
  setAccessToken,
} from '../api/axiosInstance';
import queryClient from '../api/queryClient';

const AuthContext = createContext(null);

const purgeLegacyLocalStorageTokens = () => {
  try {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('jobcrest_user');
  } catch {
    // Ignore storage access errors in restricted contexts
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate session on startup via httpOnly refresh cookie -> in-memory access token
  const checkAuth = useCallback(async () => {
    purgeLegacyLocalStorageTokens();
    try {
      if (!getAccessToken()) {
        await refreshAccessToken();
      }
      if (!getAccessToken()) {
        setUser(null);
        return;
      }
      const userData = await authApi.getMe();
      setUser(userData);
    } catch {
      clearAccessToken();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();

    const handleForceLogout = () => {
      clearAccessToken();
      setUser(null);
      queryClient.clear();
    };

    window.addEventListener('auth:logout', handleForceLogout);
    return () => window.removeEventListener('auth:logout', handleForceLogout);
  }, [checkAuth]);

  const login = async (credentials) => {
    const data = await authApi.login(credentials);
    setAccessToken(data.access);
    setUser(data.user);
    queryClient.clear();
    return data.user;
  };

  const register = async (payload) => {
    const data = await authApi.register(payload);
    setAccessToken(data.access);
    setUser(data.user);
    queryClient.clear();
    return data.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      clearAccessToken();
      purgeLegacyLocalStorageTokens();
      setUser(null);
      queryClient.clear();
    }
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
  };

  const role = user?.user_type || null; // 'jobseeker' | 'employer' | 'admin'
  const isJobSeeker = role === 'jobseeker';
  const isEmployer = role === 'employer';
  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isJobSeeker,
        isEmployer,
        isAuthenticated,
        isLoading,
        login,
        register,
        logout,
        updateUser,
        refreshProfile: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
