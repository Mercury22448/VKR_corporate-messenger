import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { email: string; password: string }) => Promise<any>;
  register: (data: { email: string; password: string; fullName: string; position?: string; role?: string }) => Promise<any>;
  verify2fa: (tempToken: string, code: string) => Promise<any>;
  logout: () => void;
  updateUser: (user: User) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => api.getToken());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    async function initAuth() {
      const savedToken = api.getToken();
      if (savedToken) {
        try {
          const res = await api.getMe();
          setUser(res.user);
        } catch (err) {
          console.error('Failed to restore session:', err);
          api.setToken(null);
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    }
    initAuth();
  }, []);

  const login = async (credentials: { email: string; password: string }) => {
    return api.login(credentials);
  };

  const register = async (data: { email: string; password: string; fullName: string; position?: string; role?: string }) => {
    return api.register(data);
  };

  const verify2fa = async (tempToken: string, code: string) => {
    const res = await api.verify2fa(tempToken, code);
    api.setToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res;
  };

  const logout = () => {
    api.setToken(null);
    setToken(null);
    setUser(null);
  };

  const updateUser = (updated: User) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : updated));
  };

  const refreshUser = async () => {
    try {
      const res = await api.getMe();
      setUser(res.user);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        login,
        register,
        verify2fa,
        logout,
        updateUser,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
