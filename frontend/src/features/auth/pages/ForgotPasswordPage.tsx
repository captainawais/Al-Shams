import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowLeft, MailCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { authService } from "@/features/auth/auth.service";
import { forgotPasswordSchema, type ForgotPasswordFormValues } from "@/features/auth/schemas";
import { paths } from "@/app/router/paths";

/**
 * Request a password reset link.
 *
 * On success we show the same confirmation regardless of whether the email is
 * registered. Revealing "no such account" would let anyone enumerate valid
 * users, so the response is deliberately identical either way.
 */
export default function ForgotPasswordPage() {
  const { t } = useTranslation("auth");
  const [sent, setSent] = useState(false);

  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    try {
      await authService.forgotPassword({ email: values.email.trim() });
      setSent(true);
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, ["email"]);
    }
  };

  if (sent) {
    return (
      <div className="space-y-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/12 text-success">
          <MailCheck className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("checkYourEmail")}</h1>
          <p className="text-sm text-muted-foreground">
            <Trans
              i18nKey="checkYourEmailDescription"
              ns="auth"
              values={{ email: form.getValues("email") }}
              components={{ bold: <span className="font-medium text-foreground" /> }}
            />
          </p>
        </div>
        <div className="space-y-3">
          <Button variant="outline" className="w-full" onClick={() => setSent(false)}>
            {t("useDifferentEmail")}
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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("forgotPasswordTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("forgotPasswordDescription")}</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("emailAddress")}</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" placeholder="name@alshams.pk" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" size="lg" loading={form.formState.isSubmitting}>
            {!form.formState.isSubmitting && <Send className="h-4 w-4" />}
            {t("sendResetLink")}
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
