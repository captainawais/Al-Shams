import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Loader2, Mail, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { ApiError } from "@/lib/api/api-error";
import { authService } from "@/features/auth/auth.service";
import { useAuth } from "@/features/auth/auth-provider";

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Required"),
    new_password: z.string().min(8, "At least 8 characters"),
    confirm_password: z.string(),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });
type PasswordFormValues = z.infer<typeof passwordSchema>;

const emailSchema = z.object({
  new_email: z.string().email("Enter a valid email"),
  otp_code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  current_password: z.string().min(1, "Required"),
});
type EmailFormValues = z.infer<typeof emailSchema>;

/** Change your own password or email — the account self-service section every signed-in user has. */
export function AccountTab() {
  const { user, refreshUser } = useAuth();
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: "", new_password: "", confirm_password: "" },
  });

  const emailForm = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { new_email: "", otp_code: "", current_password: "" },
  });

  const submitPassword = async (values: PasswordFormValues) => {
    try {
      await authService.changePassword(values.current_password, values.new_password);
      toast.success("Password updated.");
      passwordForm.reset();
    } catch (error) {
      applyApiErrorsToForm(error, passwordForm.setError, ["current_password", "new_password"]);
    }
  };

  const newEmailValue = emailForm.watch("new_email");
  const newEmailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmailValue ?? "");

  const sendEmailOtp = async () => {
    if (!newEmailIsValid) return;
    setSendingOtp(true);
    try {
      await authService.requestEmailChangeOtp({ new_email: newEmailValue });
      setOtpSent(true);
      toast.success("Verification code sent to the new address.");
    } catch (error) {
      if (error instanceof ApiError) {
        emailForm.setError("new_email", { message: error.fieldErrors.new_email?.[0] ?? error.message });
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const submitEmail = async (values: EmailFormValues) => {
    try {
      await authService.changeEmail(values);
      await refreshUser();
      toast.success("Email address updated.");
      emailForm.reset();
      setOtpSent(false);
    } catch (error) {
      applyApiErrorsToForm(error, emailForm.setError, ["current_password", "new_email", "otp_code"]);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4" /> Change password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...passwordForm}>
            <form onSubmit={passwordForm.handleSubmit(submitPassword)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField
                  control={passwordForm.control}
                  name="current_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current password</FormLabel>
                      <FormControl><Input type="password" autoComplete="current-password" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={passwordForm.control}
                  name="new_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New password</FormLabel>
                      <FormControl><Input type="password" autoComplete="new-password" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={passwordForm.control}
                  name="confirm_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm new password</FormLabel>
                      <FormControl><Input type="password" autoComplete="new-password" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={passwordForm.formState.isSubmitting}>
                  <Save className="h-4 w-4" /> Update password
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4" /> Change email
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Current email: <span className="font-medium text-foreground">{user?.email}</span>. Changing it
            requires your current password and a code sent to the new address.
          </p>
          <Form {...emailForm}>
            <form onSubmit={emailForm.handleSubmit(submitEmail)} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={emailForm.control}
                  name="new_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New email</FormLabel>
                      <div className="flex gap-2">
                        <FormControl><Input type="email" autoComplete="email" {...field} /></FormControl>
                        <Button
                          type="button"
                          variant="outline"
                          className="shrink-0"
                          disabled={!newEmailIsValid || sendingOtp}
                          onClick={sendEmailOtp}
                        >
                          {sendingOtp ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          {otpSent ? "Resend" : "Send code"}
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {otpSent && (
                  <FormField
                    control={emailForm.control}
                    name="otp_code"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Verification code</FormLabel>
                        <FormControl>
                          <Input inputMode="numeric" maxLength={6} className="tracking-widest" {...field} />
                        </FormControl>
                        <FormDescription>Sent to the new address above.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
                <FormField
                  control={emailForm.control}
                  name="current_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current password</FormLabel>
                      <FormControl><Input type="password" autoComplete="current-password" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end">
                <Button type="submit" loading={emailForm.formState.isSubmitting} disabled={!otpSent}>
                  <Save className="h-4 w-4" /> Update email
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
