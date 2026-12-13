import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, apiGet, apiPost } from '../services/apiClient';
import { useToast } from './ToastContext';

const REMEMBER_EMAIL_KEY = 'shgconnect_remembered_identifier';

export function getRememberedIdentifier() {
  try {
    return localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { showToast } = useToast();
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    apiGet('/auth/me', { signal: controller.signal })
      .then(({ user }) => {
        if (active) setCurrentUser(user);
      })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setSessionError(error.message || 'Could not restore your sign-in session.');
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(async ({ identifier, password, role, rememberMe = true }) => {
    try {
      const { user } = await apiPost('/auth/login', {
        identifier: identifier.trim(),
        password,
      });

      if (user.role !== role) {
        await apiPost('/auth/logout');
        return {
          success: false,
          error: `This account belongs to the ${user.role === 'admin' ? 'Group Leader (Admin)' : 'Member'} role. Select the matching role to sign in.`,
        };
      }

      try {
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, identifier.trim());
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        showToast({
          type: 'warning',
          title: 'Identifier not remembered',
          message: 'Your secure sign-in succeeded, but this browser could not save the identifier.',
        });
      }

      setCurrentUser(user);
      setSessionError('');
      showToast({
        type: 'success',
        title: `Welcome, ${user.name}`,
        message: `Signed in as ${user.role === 'admin' ? 'Group Leader (Admin)' : 'Member'}.`,
      });
      return { success: true, user };
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Sign-in failed. Please try again.',
      };
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    let logoutError;
    try {
      await apiPost('/auth/logout');
    } catch (error) {
      logoutError = error;
    }
    setCurrentUser(null);
    if (logoutError) {
      showToast({
        type: 'error',
        title: 'Could not confirm sign out',
        message: logoutError.message,
      });
    } else {
      showToast({
        type: 'info',
        title: 'Signed Out',
        message: 'Your session has been cleared.',
      });
    }
  }, [showToast]);

  const value = {
    currentUser,
    authLoading,
    sessionError,
    isAuthenticated: Boolean(currentUser),
    isAdmin: currentUser?.role === 'admin',
    isMember: currentUser?.role === 'member',
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
