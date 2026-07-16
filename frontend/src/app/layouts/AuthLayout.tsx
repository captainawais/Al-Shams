import { Navigate, Outlet } from "react-router-dom";
import { Sun } from "lucide-react";
import { useAuth } from "@/features/auth/auth-provider";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { APP_TAGLINE, PRODUCT_NAME } from "@/constants/app";
import { useBranding } from "@/lib/branding/useBranding";
import { paths } from "@/app/router/paths";

/**
 * Split-screen layout for unauthenticated pages (login, password reset).
 * A branded panel on the left, the form on the right. Already-authenticated
 * users are redirected straight to the dashboard.
 *
 * Shows the customer's own business name/logo (from the public `/branding/`
 * endpoint — no auth required, since this renders before sign-in) once one
 * is configured; falls back to the product name until then.
 */
export function AuthLayout() {
  const { isAuthenticated, isInitializing } = useAuth();
  const { data: branding } = useBranding();
  const brandName = branding?.name?.trim() || PRODUCT_NAME;

  if (isInitializing) return <FullScreenLoader label="Loading…" />;
  if (isAuthenticated) return <Navigate to={paths.dashboard} replace />;

  return (
    <div className="flex min-h-screen w-full bg-background">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, hsl(var(--sidebar-accent)) 0, transparent 40%), radial-gradient(circle at 80% 60%, hsl(var(--primary)) 0, transparent 45%)",
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sidebar-accent text-sidebar-accent-foreground">
            {branding?.logo_url ? (
              <img src={branding.logo_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <Sun className="h-6 w-6" />
            )}
          </div>
          <div>
            <p className="text-lg font-semibold text-white">{brandName}</p>
            <p className="text-sm text-sidebar-foreground/70">{APP_TAGLINE}</p>
          </div>
        </div>

        <div className="relative space-y-4">
          <h2 className="max-w-md text-3xl font-semibold leading-tight text-white">
            Run your entire business from one powerful platform.
          </h2>
          <p className="max-w-md text-sidebar-foreground/80">
            Inventory, point of sale, purchasing, customer ledgers, and accounting — all in
            one place.
          </p>
        </div>

        <p className="relative text-xs text-sidebar-foreground/50">
          © {new Date().getFullYear()} {brandName}. All rights reserved.
        </p>
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
