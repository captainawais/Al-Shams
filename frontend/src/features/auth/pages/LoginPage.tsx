import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { Eye, EyeOff, LogIn, DatabaseBackup } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api/api-error";
import { env } from "@/config/env";
import { PRODUCT_NAME } from "@/constants/app";
import { useBranding } from "@/lib/branding/useBranding";
import { useAuth } from "@/features/auth/auth-provider";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import { paths } from "@/app/router/paths";

/** Credential sign-in screen. Validates client-side, then delegates to authService. */
export default function LoginPage() {
  const { t } = useTranslation("auth");
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const { data: branding } = useBranding();
  const brandName = branding?.name?.trim() || PRODUCT_NAME;

  const redirectTo = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? paths.dashboard;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", remember: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login({ identifier: values.identifier, password: values.password });
      toast.success(t("welcomeBack", { name: user.full_name.split(" ")[0] }));
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        // Surface field-level errors from DRF when present, else a form-level one.
        if (error.isValidationError) {
          for (const [field, messages] of Object.entries(error.fieldErrors)) {
            if (field === "identifier" || field === "password") {
              setError(field, { message: messages[0] });
            }
          }
        } else {
          setError("password", { message: error.message });
        }
      } else {
        toast.error(t("unexpectedError"));
      }
    }
  };

  // Only available in the packaged desktop app — the native file picker and
  // confirmation dialog live in the Electron main process, not the browser,
  // so this restores an existing/older database without requiring a sign-in
  // first (whoever can launch the app already has full filesystem access to
  // the database file itself; the confirmation dialog is the real safeguard
  // against an accidental click, not this app's own login).
  const onRestoreDatabase = async () => {
    if (!window.electronApi) return;
    setRestoring(true);
    const unsubscribe = window.electronApi.onRestoreProgress((message) => toast.message(message));
    try {
      const result = await window.electronApi.restoreDatabase();
      if (result.ok) {
        toast.success(t("restoreDatabaseSuccess"));
        window.location.reload();
      } else if (result.cancelled) {
        toast.info(t("restoreDatabaseCancelled"));
      } else {
        toast.error(result.message || t("unexpectedError"));
      }
    } finally {
      setRestoring(false);
      unsubscribe?.();
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("signIn")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("signInDescription", { appName: brandName })}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="identifier">{t("usernameOrEmail")}</Label>
            <Link to={paths.forgotUsername} className="text-xs font-medium text-primary hover:underline">
              {t("forgotUsername")}
            </Link>
          </div>
          <Input
            id="identifier"
            autoComplete="username"
            placeholder="owner"
            aria-invalid={Boolean(errors.identifier)}
            {...register("identifier")}
          />
          {errors.identifier && <p className="text-xs text-destructive">{errors.identifier.message}</p>}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("password")}</Label>
            <Link to={paths.forgotPassword} className="text-xs font-medium text-primary hover:underline">
              {t("forgotPassword")}
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(errors.password)}
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              aria-label={showPassword ? t("hidePassword") : t("showPassword")}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input text-primary focus:ring-ring"
            {...register("remember")}
          />
          {t("keepMeSignedIn")}
        </label>

        <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
          {!isSubmitting && <LogIn className="h-4 w-4" />}
          {t("signIn")}
        </Button>
      </form>

      {env.useMocks && (
        <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{t("demoModeLabel")}</span> {t("demoModeIntro")}{" "}
          <code className="rounded bg-background px-1 py-0.5 font-mono">owner</code> /{" "}
          <code className="rounded bg-background px-1 py-0.5 font-mono">alshams</code>. {t("demoModeOtherRoles")}
        </div>
      )}

      {window.isElectron && (
        <button
          type="button"
          onClick={onRestoreDatabase}
          disabled={restoring}
          className="flex w-full items-center justify-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
        >
          <DatabaseBackup className="h-3.5 w-3.5" />
          {t("restoreDatabase")}
        </button>
      )}
    </div>
  );
}
