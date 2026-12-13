import { createContext, useCallback, useContext, useState } from 'react';
import { MOCK_USERS } from '../data/mockUsers';
import { useToast } from './ToastContext';

const SESSION_KEY = 'shgconnect_demo_session';
const REMEMBER_EMAIL_KEY = 'shgconnect_remembered_identifier';

/**
 * Normalize phone numbers so users can sign in with "+91 98204 51234" or "9820451234".
 */
function normalizePhone(value = '') {
  const digits = value.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function readPersistedSession() {
  try {
    const raw =
      localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.userId || !parsed.role) return null;
    const matched = MOCK_USERS.find(
      (u) => u.id === parsed.userId && u.role === parsed.role
    );
    if (!matched) return null;
    const { password: _pwd, ...safeUser } = matched;
    return safeUser;
  } catch {
    return null;
  }
}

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
  const [currentUser, setCurrentUser] = useState(() => readPersistedSession());

  const login = useCallback(
    ({ identifier, password, role, rememberMe = true }) => {
      const cleanId = (identifier || '').trim();
      const lowerId = cleanId.toLowerCase();
      const normalizedInputPhone = normalizePhone(cleanId);

      // Find user by email or phone
      const matchedAccount = MOCK_USERS.find((user) => {
        const emailMatch = user.email.toLowerCase() === lowerId;
        const phoneMatch =
          normalizedInputPhone.length === 10 &&
          normalizePhone(user.phone) === normalizedInputPhone;
        return emailMatch || phoneMatch;
      });

      if (!matchedAccount) {
        return {
          success: false,
          error:
            'No demo account found for that email address or phone number. Please check the demo credentials below.',
        };
      }

      if (matchedAccount.role !== role) {
        const expectedLabel =
          matchedAccount.role === 'admin' ? 'Group Leader (Admin)' : 'Member';
        return {
          success: false,
          error: `This account belongs to the ${expectedLabel} role. Switch the role selector to "${expectedLabel}" to sign in.`,
        };
      }

      if (matchedAccount.password !== password) {
        return {
          success: false,
          error: 'Incorrect password. Please check your password and try again.',
        };
      }

      const { password: _pwd, ...safeUser } = matchedAccount;
      const sessionPayload = JSON.stringify({
        userId: safeUser.id,
        role: safeUser.role,
        signedInAt: new Date().toISOString(),
      });

      try {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        if (rememberMe) {
          localStorage.setItem(SESSION_KEY, sessionPayload);
          localStorage.setItem(REMEMBER_EMAIL_KEY, cleanId);
        } else {
          // Maintain session across page refreshes in the active tab only
          sessionStorage.setItem(SESSION_KEY, sessionPayload);
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage quota errors in restricted environments
      }

      setCurrentUser(safeUser);
      showToast({
        type: 'success',
        title: `Welcome, ${safeUser.name}`,
        message: `Signed in as ${safeUser.roleLabel}.`,
      });

      return { success: true, user: safeUser };
    },
    [showToast]
  );

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    setCurrentUser(null);
    showToast({
      type: 'info',
      title: 'Signed Out',
      message: 'Your demo session has been cleared.',
    });
  }, [showToast]);

  const value = {
    currentUser,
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
