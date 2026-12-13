
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { api } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [firm, setFirm] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((data) => {
    setUser(data.user);
    setFirm(data.firm);
    setRole(data.role);
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
    setFirm(null);
    setRole(null);
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const response = await api.currentUser();

        if (active && response.success) {
          applySession(response.data);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = async (credentials) => {
    const response = await api.login(credentials);

    applySession(response.data);

    return response;
  };

  const register = async (details) => {
    await api.register(details);

    // Registration creates the account.
    // Login creates the authenticated session cookie.
    const response = await api.login({
      email: details.email,
      password: details.password,
    });

    applySession(response.data);

    return response;
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      clearSession();
    }
  };

  const value = {
    user,
    firm,
    role,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider.",
    );
  }

  return context;
}
