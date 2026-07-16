import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { authService } from "@/features/auth/auth.service";
import { resetPasswordSchema, type ResetPasswordFormValues } from "@/features/auth/schemas";
import { paths } from "@/app/router/paths";

/**
 * Set a new password using the token from the emailed reset link.
 *
 * The token arrives as `?token=...`. If it is absent the form is not rendered
 * at all — submitting without one could only ever fail, so we explain the
 * problem instead of letting the user type a password for nothing.
 */
export default function ResetPasswordPage() {
  const { t } = useTranslation("auth");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const token = searchParams.get("token") ?? "";

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    try {
      await authService.resetPassword({ token: values.token, password: values.password });
      toast.success(t("passwordUpdated"));
      navigate(paths.login, { replace: true });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["token", "password", "confirmPassword"]);
    }
  };

  if (!token) {
    return (
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <TriangleAlert className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("invalidResetLink")}</h1>
          <p className="text-sm text-muted-foreground">{t("invalidResetLinkDescription")}</p>
        </div>
        <div className="space-y-3">
          <Button className="w-full" asChild>
            <Link to={paths.forgotPassword}>{t("requestNewLink")}</Link>
          </Button>
          <Button variant="ghost" className="w-full" asChild>
            <Link to={paths.login}>
              <ArrowLeft className="h-4 w-4" /> {t("backToSignIn")}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <KeyRound className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("setNewPassword")}</h1>
        <p className="text-sm text-muted-foreground">{t("setNewPasswordDescription")}</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("newPassword")}</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="••••••••"
                      className="pr-10"
                      {...field}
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
                </FormControl>
                <FormDescription>{t("passwordHint")}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("confirmNewPassword")}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" size="lg" loading={form.formState.isSubmitting}>
            {!form.formState.isSubmitting && <CheckCircle2 className="h-4 w-4" />}
            {t("updatePassword")}
          </Button>
        </form>
      </Form>

      <Button variant="ghost" className="w-full" asChild>
        <Link to={paths.login}>
          <ArrowLeft className="h-4 w-4" /> {t("backToSignIn")}
        </Link>
      </Button>
    </div>
  );
}
