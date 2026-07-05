import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { User } from "@/types";
import { authService } from "@/services/authService";
import { connectSocket, disconnectSocket } from "@/lib/socket";
import { notify } from "@/utils/notification";

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "smartaccess_token";
const USER_KEY = "smartaccess_user";

const getStoredUser = (): User | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(getStoredUser);

  // Only show a loading state when there is a token but we haven't
  // confirmed it with the server yet. If user is already hydrated from
  // localStorage we can skip the spinner entirely.
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const hasToken = !!localStorage.getItem(TOKEN_KEY);
    const hasUser = !!getStoredUser();
    // Need to verify only when token exists but user isn't cached yet,
    // or on a hard reload where we want to confirm the token is still valid.
    return hasToken && !hasUser;
  });

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      setIsLoading(false);
      return;
    }

    // Token present — verify it once on mount and refresh the stored user.
    authService
      .getMe()
      .then((freshUser) => {
        setUser(freshUser);
        localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
        connectSocket();
      })
      .catch(() => {
        // Token is invalid or expired — clear everything.
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const { token, user: loggedInUser } = await authService.login(email, password);

    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(loggedInUser));

    // Set user before navigation so ProtectedRoute sees isAuthenticated = true
    // immediately without needing another getMe() round-trip.
    setUser(loggedInUser);
    setIsLoading(false);

    connectSocket();
  }, []);

  const logout = useCallback((): void => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    disconnectSocket();
    notify.info("Logged out");
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};
