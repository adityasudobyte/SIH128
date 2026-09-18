import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, getStoredUser } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setTokenState] = useState(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('pashu_token') || localStorage.getItem('token') || api.getAuthToken?.() || null;
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function checkAuth() {
      if (token) {
        try {
          const meData = await api.getMe();
          const profile = meData?.user || meData?.data;
          if (profile) {
            setUser(profile);
            if (typeof window !== 'undefined') {
              localStorage.setItem('pashu_user', JSON.stringify(profile));
            }
          }
        } catch (err) {
          console.warn('[AuthContext] Session verification notice:', err.message);
        }
      }
    }
    checkAuth();
  }, [token]);

  const sendOtp = async (phone) => {
    setLoading(true);
    try {
      return await api.sendOtp(phone);
    } finally {
      setLoading(false);
    }
  };

  const verifyOtp = async (phone, otp, role = 'farmer', name = '', district = '') => {
    setLoading(true);
    try {
      const res = await api.verifyOtp(phone, otp, role, name, district);
      if (res.token && res.user) {
        setTokenState(res.token);
        setUser(res.user);
      }
      return res;
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (role = 'vet', district = null, phone = null) => {
    setLoading(true);
    try {
      const res = await api.devLogin(role, district, phone);
      if (res.token && res.user) {
        setTokenState(res.token);
        setUser(res.user);
      }
      return res;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    api.logout();
    setTokenState(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isVet: user?.role === 'vet' || user?.role === 'admin',
        isFarmer: user?.role === 'farmer',
        loading,
        sendOtp,
        verifyOtp,
        demoLogin,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
