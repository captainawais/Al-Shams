import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ApiError } from "@/lib/api/api-error";
import { env } from "@/config/env";
import { paths } from "@/app/router/paths";
import { setupSchema, type SetupFormValues } from "@/features/setup/schemas";
import { setupService } from "@/features/setup/setup.service";

/**
 * One-time first-run wizard. Only reachable when the backend reports
 * `is_configured: false` (see `SetupGate`) — collects the business profile,
 * printer/receipt preferences, and the initial administrator account, then
 * hands off to the normal login screen.
 */
export default function SetupWizardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SetupFormValues>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      language: "en",
      currency: "PKR",
      printer_paper_width: 80,
      printer_paper_height: 200,
    },
  });

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setLogoFile(file);
    setLogoPreview(file ? URL.createObjectURL(file) : null);
  };

  const onSubmit = async (values: SetupFormValues) => {
    try {
      await setupService.initialize({
        business_name: values.business_name,
        business_type: values.business_type,
        owner_name: values.owner_name,
        phone: values.phone,
        whatsapp: values.whatsapp,
        email: values.email,
        address: values.address,
        logo: logoFile,
        language: values.language,
        currency: values.currency,
        printer_name: values.printer_name,
        printer_paper_width: values.printer_paper_width,
        printer_paper_height: values.printer_paper_height,
        receipt_header: values.receipt_header,
        receipt_footer: values.receipt_footer,
        admin_username: values.admin_username,
        admin_password: values.admin_password,
      });
      queryClient.setQueryData(["setup", "status"], { is_configured: true });
      toast.success("Setup complete — you can now sign in.");
      navigate(paths.login, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        toast.error(error.message);
      } else {
        toast.error("Something went wrong while setting up the application.");
      }
    }
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center px-4 py-12">
      <div className="mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Building2 className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Welcome to {env.appName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Let's set up your business before you start using the system.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8" noValidate>
        <section className="space-y-4 rounded-lg border border-border p-5">
          <h2 className="text-sm font-semibold text-foreground">Business Profile</h2>

          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo preview" className="h-full w-full object-cover" />
              ) : (
                <Upload className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="space-y-1">
              <Label htmlFor="logo">Business Logo (optional)</Label>
              <Input id="logo" type="file" accept="image/*" onChange={handleLogoChange} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="business_name">Business Name</Label>
              <Input id="business_name" {...register("business_name")} />
              {errors.business_name && (
                <p className="text-xs text-destructive">{errors.business_name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="business_type">Business Type</Label>
              <Input id="business_type" placeholder="e.g. Grocery Wholesale" {...register("business_type")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="owner_name">Owner Name</Label>
              <Input id="owner_name" {...register("owner_name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" {...register("phone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp">WhatsApp</Label>
              <Input id="whatsapp" {...register("whatsapp")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea id="address" rows={2} {...register("address")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="language">Language</Label>
              <Controller
                control={control}
                name="language"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="language"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="ur">اردو (Urdu)</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="currency">Currency</Label>
              <Controller
                control={control}
                name="currency"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="currency"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PKR">PKR — Pakistani Rupee</SelectItem>
                      <SelectItem value="USD">USD — US Dollar</SelectItem>
                      <SelectItem value="AED">AED — UAE Dirham</SelectItem>
                      <SelectItem value="SAR">SAR — Saudi Riyal</SelectItem>
                      <SelectItem value="GBP">GBP — British Pound</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border p-5">
          <h2 className="text-sm font-semibold text-foreground">Printer &amp; Receipt Settings</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2 sm:col-span-1">
              <Label htmlFor="printer_name">Printer Name</Label>
              <Input id="printer_name" placeholder="e.g. EPSON TM-T88" {...register("printer_name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="printer_paper_width">Paper Width (mm)</Label>
              <Input id="printer_paper_width" type="number" {...register("printer_paper_width")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="printer_paper_height">Paper Height (mm)</Label>
              <Input id="printer_paper_height" type="number" {...register("printer_paper_height")} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="receipt_header">Receipt Header</Label>
              <Textarea id="receipt_header" rows={2} {...register("receipt_header")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="receipt_footer">Receipt Footer</Label>
              <Textarea id="receipt_footer" rows={2} {...register("receipt_footer")} />
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-border p-5">
          <h2 className="text-sm font-semibold text-foreground">Administrator Account</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="admin_username">Admin Username</Label>
              <Input id="admin_username" autoComplete="username" {...register("admin_username")} />
              {errors.admin_username && (
                <p className="text-xs text-destructive">{errors.admin_username.message}</p>
              )}
            </div>
            <div />
            <div className="space-y-2">
              <Label htmlFor="admin_password">Admin Password</Label>
              <Input
                id="admin_password"
                type="password"
                autoComplete="new-password"
                {...register("admin_password")}
              />
              {errors.admin_password && (
                <p className="text-xs text-destructive">{errors.admin_password.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin_password_confirm">Confirm Password</Label>
              <Input
                id="admin_password_confirm"
                type="password"
                autoComplete="new-password"
                {...register("admin_password_confirm")}
              />
              {errors.admin_password_confirm && (
                <p className="text-xs text-destructive">{errors.admin_password_confirm.message}</p>
              )}
            </div>
          </div>
        </section>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Finish Setup
        </Button>
      </form>
    </div>
  );
}
