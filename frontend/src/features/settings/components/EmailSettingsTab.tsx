import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, Save, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { useSendTestEmail, useUpdateSettings } from "@/features/settings/hooks";
import type { EmailSettings } from "@/features/settings/types";

const schema = z.object({
  smtp_host: z.string().trim().max(200),
  smtp_port: z.coerce.number().int().min(1).max(65535),
  smtp_username: z.string().trim().max(200),
  smtp_password: z.string().max(200).optional(),
  smtp_use_tls: z.boolean(),
  smtp_from_email: z.string().trim().max(200),
});

type FormValues = z.infer<typeof schema>;

/**
 * Outbound SMTP configuration for password-reset/OTP/username-recovery mail.
 * A desktop install has no mail server of its own — until this is filled in,
 * recovery email is only visible in the backend's own console log, which a
 * real customer never sees. Blank host = "use the software's built-in
 * default," matching how this reads on a fresh, unconfigured install.
 */
export function EmailSettingsTab({ email }: { email: EmailSettings }) {
  const mutation = useUpdateSettings();
  const testMutation = useSendTestEmail();
  const [testRecipient, setTestRecipient] = useState("");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      smtp_host: email.smtp_host,
      smtp_port: email.smtp_port,
      smtp_username: email.smtp_username,
      smtp_password: "",
      smtp_use_tls: email.smtp_use_tls,
      smtp_from_email: email.smtp_from_email,
    },
  });

  const submit = async (values: FormValues) => {
    try {
      // `smtp_password_set` is server-computed and read-only; the PATCH body
      // just needs the writable fields, so this satisfies the shared
      // `Settings` write type without the backend ever reading this value.
      await mutation.mutateAsync({ email: { ...values, smtp_password_set: email.smtp_password_set } });
      form.reset({ ...values, smtp_password: "" });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "smtp_host", "smtp_port", "smtp_username", "smtp_password", "smtp_from_email",
      ]);
    }
  };

  return (
    <div className="space-y-4">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> Outbound email (SMTP)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Used to deliver password-reset links, sign-up verification codes, and username
                recovery mail. Leave blank to keep the software's built-in default — on a desktop
                install that means recovery mail is never actually delivered anywhere visible, so
                fill this in with your own mailbox or an SMTP relay to make recovery mail work.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="smtp_host"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>SMTP host</FormLabel>
                      <FormControl><Input placeholder="smtp.gmail.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="smtp_port"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Port</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="smtp_username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl><Input autoComplete="off" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="smtp_password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete="new-password"
                          placeholder={email.smtp_password_set ? "•••••••• (unchanged)" : ""}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>Leave blank to keep the currently saved password.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="smtp_from_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>"From" address</FormLabel>
                      <FormControl><Input type="email" placeholder="no-reply@yourbusiness.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="smtp_use_tls"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-md border border-border p-3">
                      <FormLabel className="mb-0">Use TLS</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" loading={mutation.isPending} disabled={!form.formState.isDirty}>
              <Save className="h-4 w-4" /> Save changes
            </Button>
          </div>
        </form>
      </Form>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Send a test email</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              type="email"
              placeholder="you@example.com"
              value={testRecipient}
              onChange={(e) => setTestRecipient(e.target.value)}
              className="max-w-xs"
            />
            <Button
              type="button"
              variant="outline"
              loading={testMutation.isPending}
              disabled={!testRecipient}
              onClick={() => testMutation.mutate(testRecipient)}
            >
              <Send className="h-4 w-4" /> Send test
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
