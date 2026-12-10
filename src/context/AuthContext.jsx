import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { logoutUser } from '../api/authApi';

const AuthContext = createContext(null);
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

function safeGetStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browser environments
  }
}

function safeRemoveStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function isValidUser(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const userId = obj.id ?? obj.userId;
  return (
    typeof userId === 'string' &&
    userId.trim().length > 0 &&
    typeof obj.role === 'string' &&
    obj.role.trim().length > 0
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearLocalSession = useCallback(() => {
    safeRemoveStorage('aeromro_token');
    safeRemoveStorage('aeromro_refresh_token');
    safeRemoveStorage('aeromro_user');
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      const savedToken = safeGetStorage('aeromro_token');
      const savedRefreshToken = safeGetStorage('aeromro_refresh_token');
      const rawUser = safeGetStorage('aeromro_user');

      let parsedUser = null;
      if (rawUser) {
        try {
          const candidate = JSON.parse(rawUser);
          if (isValidUser(candidate)) {
            parsedUser = candidate;
          }
        } catch {
          parsedUser = null;
        }
      }

      if (!parsedUser || (!savedToken && !savedRefreshToken)) {
        if (isMounted) {
          clearLocalSession();
          setLoading(false);
        }
        return;
      }

      if (savedRefreshToken) {
        try {
          const res = await axios.post(
            `${API_BASE_URL}/api/auth/refresh`,
            { refreshToken: savedRefreshToken },
            { timeout: 10000 }
          );
          const data = res.data?.data || res.data;
          const newAccessToken = data?.accessToken || data?.token;
          const newRefreshToken = data?.refreshToken;

          if (!newAccessToken) {
            throw new Error('Missing access token on session restore');
          }

          safeSetStorage('aeromro_token', newAccessToken);
          if (newRefreshToken) {
            safeSetStorage('aeromro_refresh_token', newRefreshToken);
          }

          if (isMounted) {
            setToken(newAccessToken);
            setUser(parsedUser);
          }
        } catch {
          if (isMounted) {
            clearLocalSession();
          }
        } finally {
          if (isMounted) setLoading(false);
        }
        return;
      }

      if (isMounted) {
        setToken(savedToken);
        setUser(parsedUser);
        setLoading(false);
      }
    }

    restoreSession();
    return () => {
      isMounted = false;
    };
  }, [clearLocalSession]);

  const login = (userData, accessToken, refreshToken = null) => {
    if (!isValidUser(userData) || typeof accessToken !== 'string' || !accessToken.trim()) {
      throw new Error('Invalid user session payload.');
    }

    safeSetStorage('aeromro_token', accessToken);
    if (refreshToken) {
      safeSetStorage('aeromro_refresh_token', refreshToken);
    } else {
      safeRemoveStorage('aeromro_refresh_token');
    }
    safeSetStorage('aeromro_user', JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
  };

  const logout = async () => {
    const savedRefreshToken = safeGetStorage('aeromro_refresh_token');
    try {
      if (savedRefreshToken) {
        await logoutUser(savedRefreshToken);
      }
    } catch {
      // Clear local auth state even if backend logout fails or is offline
    } finally {
      clearLocalSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && isValidUser(user)),
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}