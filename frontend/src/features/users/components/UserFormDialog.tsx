import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { applyApiErrorsToForm } from "@/lib/api/form-errors";
import { PHONE_REGEX, emptyToNull, optionalMatching } from "@/lib/utils/validation";
import { ROLES, ROLE_LABELS, type Role } from "@/constants/roles";
import type { CrudFormProps } from "@/components/common/CrudPage";
import type { User, UserInput } from "@/features/users/types";

/**
 * A password is mandatory when creating an account, and optional when editing
 * (blank means "leave unchanged"), so the schema is built per mode.
 */
function buildSchema(mode: "create" | "edit") {
  const password =
    mode === "create"
      ? z.string().min(8, "Password must be at least 8 characters")
      : z.string().refine((v) => v === "" || v.length >= 8, "Password must be at least 8 characters").optional().or(z.literal(""));

  return z.object({
    full_name: z.string().trim().min(1, "Full name is required").max(120),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters")
      .max(40)
      .regex(/^[a-zA-Z0-9_.-]+$/, "Use letters, numbers, dot, dash, or underscore only"),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    phone: optionalMatching(PHONE_REGEX, "Enter a valid mobile number"),
    role: z.string().min(1, "Select a role"),
    password,
    is_active: z.boolean(),
  });
}

type FormValues = z.infer<ReturnType<typeof buildSchema>>;

/** Create/edit dialog for a staff account. */
export function UserFormDialog({ open, onOpenChange, mode, initial, onSubmit }: CrudFormProps<User, UserInput>) {
  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(mode)),
    defaultValues: {
      full_name: initial?.full_name ?? "",
      username: initial?.username ?? "",
      email: initial?.email ?? "",
      phone: initial?.phone ?? "",
      role: initial?.role ?? ROLES.SALES_STAFF,
      password: "",
      is_active: initial?.is_active ?? true,
    },
  });

  const submit = async (values: FormValues) => {
    try {
      await onSubmit({
        full_name: values.full_name.trim(),
        username: values.username.trim(),
        email: values.email.trim(),
        phone: emptyToNull(values.phone),
        role: values.role as Role,
        // Omit the password entirely on edit when left blank.
        ...(values.password ? { password: values.password } : {}),
        is_active: values.is_active,
      });
    } catch (error) {
      applyApiErrorsToForm(error, form.setError, [
        "full_name", "username", "email", "phone", "role", "password", "is_active",
      ]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New User" : "Edit User"}</DialogTitle>
          <DialogDescription>
            Staff accounts sign in with their username. The role decides what they can access.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl><Input placeholder="Usman Ali" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl><Input placeholder="usman" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl><Input type="email" placeholder="name@alshams.pk" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl><Input placeholder="0300 1234567" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {(Object.values(ROLES) as Role[]).map((role) => (
                        <SelectItem key={role} value={role}>{ROLE_LABELS[role]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{mode === "create" ? "Password" : "New password"}</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="new-password" placeholder="••••••••" {...field} />
                  </FormControl>
                  {mode === "edit" && <FormDescription>Leave blank to keep the current password.</FormDescription>}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-0.5">
                    <FormLabel>Active</FormLabel>
                    <FormDescription>Inactive users cannot sign in.</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {mode === "create" ? "Create user" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
