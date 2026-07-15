import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/auth-provider";
import { paths } from "./paths";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import type { Permission } from "@/constants/roles";

interface ProtectedRouteProps {
  /** Optional permission required to access the nested routes. */
  permission?: Permission;
}

/**
 * Route guard. Redirects unauthenticated users to login (preserving the
 * intended destination) and blocks users who lack the required permission.
 * The backend remains the real authority; this only shapes the UX.
 */
export function ProtectedRoute({ permission }: ProtectedRouteProps) {
  const { isAuthenticated, isInitializing, can } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return <FullScreenLoader label="Restoring your session…" />;
  }

  if (!isAuthenticated) {
    return <Navigate to={paths.login} replace state={{ from: location }} />;
  }

  if (permission && !can(permission)) {
    return <Navigate to={paths.dashboard} replace />;
  }

  return <Outlet />;
}
