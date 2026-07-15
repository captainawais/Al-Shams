import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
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
      toast.success("Password updated. Please sign in with your new password.");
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Invalid reset link</h1>
          <p className="text-sm text-muted-foreground">
            This link is missing its reset token, or it has already been used. Request a new one to
            continue.
          </p>
        </div>
        <div className="space-y-3">
          <Button className="w-full" asChild>
            <Link to={paths.forgotPassword}>Request a new link</Link>
          </Button>
          <Button variant="ghost" className="w-full" asChild>
            <Link to={paths.login}>
              <ArrowLeft className="h-4 w-4" /> Back to sign in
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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Set a new password</h1>
        <p className="text-sm text-muted-foreground">
          Choose a strong password you don't use anywhere else.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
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
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </FormControl>
                <FormDescription>At least 8 characters, including a letter and a number.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm new password</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" size="lg" loading={form.formState.isSubmitting}>
            {!form.formState.isSubmitting && <CheckCircle2 className="h-4 w-4" />}
            Update password
          </Button>
        </form>
      </Form>

      <Button variant="ghost" className="w-full" asChild>
        <Link to={paths.login}>
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </Button>
    </div>
  );
}
