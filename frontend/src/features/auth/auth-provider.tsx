import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { tokenStorage } from "@/lib/storage/token-storage";
import { AUTH_EXPIRED_EVENT } from "@/lib/api/client";
import { hasPermission as checkPermission, type Permission } from "@/constants/roles";
import { authService } from "./auth.service";
import type { AuthUser, LoginRequest } from "./types";

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** True while the initial session is being restored. */
  isInitializing: boolean;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Permission check against the current user's granted permissions. */
  can: (permission?: Permission) => boolean;
  /** Re-fetch the current user — used after changing your own email, etc. */
  refreshUser: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = React.useState(true);

  // Restore the session on first load if a token is present.
  React.useEffect(() => {
    let active = true;
    async function restore() {
      if (!tokenStorage.hasSession()) {
        setIsInitializing(false);
        return;
      }
      try {
        const current = await authService.getCurrentUser();
        if (active) setUser(current);
      } catch {
        tokenStorage.clear();
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, []);

  // React to forced logout emitted by the HTTP client when refresh fails.
  React.useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      queryClient.clear();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [queryClient]);

  const login = React.useCallback(
    async (payload: LoginRequest) => {
      const { user: loggedIn } = await authService.login(payload);
      setUser(loggedIn);
      // Branding/receipt-profile may have been fetched (or left in-flight and
      // cancelled) while the pre-login screens were briefly mounted; force a
      // fresh read now so the signed-in app never shows stale business
      // identity in the sidebar, window title, or receipts.
      queryClient.invalidateQueries({ queryKey: ["branding"] });
      queryClient.invalidateQueries({ queryKey: ["receipt-profile"] });
      return loggedIn;
    },
    [queryClient]
  );

  const logout = React.useCallback(async () => {
    await authService.logout();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const can = React.useCallback(
    (permission?: Permission) => checkPermission(user?.permissions ?? [], permission),
    [user]
  );

  const refreshUser = React.useCallback(async () => {
    const current = await authService.getCurrentUser();
    setUser(current);
  }, []);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      logout,
      can,
      refreshUser,
    }),
    [user, isInitializing, login, logout, can, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
