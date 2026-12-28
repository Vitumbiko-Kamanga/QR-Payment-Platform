import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { authService } from "../services/auth.service.js";
import { AuthContext } from "./auth-context.js";

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Restore an existing authenticated session when the app loads.
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const response = await authService.getCurrentUser();

        if (isMounted) {
          setUser(response.data.user);
          setAuthError(null);
        }
      } catch (error) {
        if (isMounted) {
          if (error.status === 401) {
            setUser(null);
            setAuthError(null);
          } else {
            setAuthError(error.message);
          }
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Authenticate an existing user.
  const login = useCallback(async (credentials) => {
    setAuthError(null);

    try {
      const response = await authService.login(credentials);
      setUser(response.data.user);

      return response;
    } catch (error) {
      setAuthError(error.message);
      throw error;
    }
  }, []);

  // Register a new customer account.
  const register = useCallback(async (userData) => {
    setAuthError(null);

    try {
      const response = await authService.register(userData);
      setUser(response.data.user);

      return response;
    } catch (error) {
      setAuthError(error.message);
      throw error;
    }
  }, []);

  // Log out the current session.
  const logout = useCallback(async () => {
    setAuthError(null);

    try {
      const response = await authService.logout();
      setUser(null);

      return response;
    } catch (error) {
      setAuthError(error.message);
      throw error;
    }
  }, []);

  // Revoke every active session belonging to the current user.
  const logoutAll = useCallback(async () => {
    setAuthError(null);

    try {
      const response = await authService.logoutAll();
      setUser(null);

      return response;
    } catch (error) {
      setAuthError(error.message);
      throw error;
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authError,
      login,
      register,
      logout,
      logoutAll,
    }),
    [
      user,
      isLoading,
      authError,
      login,
      register,
      logout,
      logoutAll,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export { AuthProvider };