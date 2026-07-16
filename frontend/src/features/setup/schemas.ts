import { z } from "zod";

export const setupSchema = z.object({
  business_name: z.string().min(2, "Business name is required"),
  business_type: z.string().optional(),
  owner_name: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  printer_name: z.string().optional(),
  printer_paper_width: z.coerce.number().int().positive().default(80),
  printer_paper_height: z.coerce.number().int().positive().default(200),
  admin_username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Only letters, numbers, and . _ - are allowed"),
  admin_password: z.string().min(8, "Password must be at least 8 characters"),
  admin_password_confirm: z.string(),
}).refine((data) => data.admin_password === data.admin_password_confirm, {
  message: "Passwords do not match",
  path: ["admin_password_confirm"],
});

export type SetupFormValues = z.infer<typeof setupSchema>;
