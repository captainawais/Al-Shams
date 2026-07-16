import { Navigate, Outlet, useLocation } from "react-router-dom";
import { paths } from "./paths";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { useSetupStatus } from "@/features/setup/useSetupStatus";

/**
 * Gates the entire app behind the first-run wizard. A fresh install has no
 * admin user yet, so every route — including `/login` — is meaningless until
 * `/setup/initialize/` has run once. Once configured, `/setup` itself
 * redirects away so it can never be replayed.
 */
export function SetupGate() {
  const location = useLocation();
  const { data, isLoading, isError } = useSetupStatus();

  if (isLoading) {
    return <FullScreenLoader label="Starting up…" />;
  }

  // If the status check fails (backend not reachable yet), let the rest of
  // the app render as normal rather than block the user on the loader forever
  // — the API client's own error handling will surface the real problem.
  const isConfigured = isError ? true : data?.is_configured ?? true;

  if (!isConfigured && location.pathname !== paths.setup) {
    return <Navigate to={paths.setup} replace />;
  }

  if (isConfigured && location.pathname === paths.setup) {
    return <Navigate to={paths.login} replace />;
  }

  return <Outlet />;
}
