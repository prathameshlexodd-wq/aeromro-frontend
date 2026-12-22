import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  setAccessToken,
  clearAccessToken,
  requestTokenRefresh
} from '../api/axiosClient';
import { logoutUser } from '../api/authApi';

const AuthContext = createContext(null);

function cleanupLegacyStorage() {
  try {
    localStorage.removeItem('aeromro_token');
    localStorage.removeItem('aeromro_refresh_token');
    localStorage.removeItem('aeromro_user');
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
    clearAccessToken();
    cleanupLegacyStorage();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      cleanupLegacyStorage();
      try {
        const { accessToken, user: refreshedUser } = await requestTokenRefresh();
        if (!isValidUser(refreshedUser)) {
          throw new Error('Invalid user payload on session restore');
        }
        if (isMounted) {
          setAccessToken(accessToken);
          setToken(accessToken);
          setUser(refreshedUser);
        }
      } catch {
        if (isMounted) {
          clearLocalSession();
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      isMounted = false;
    };
  }, [clearLocalSession]);

  const login = (userData, accessToken) => {
    if (!isValidUser(userData) || typeof accessToken !== 'string' || !accessToken.trim()) {
      throw new Error('Invalid user session payload.');
    }
    cleanupLegacyStorage();
    setAccessToken(accessToken);
    setToken(accessToken);
    setUser(userData);
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local auth state even if backend logout fails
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