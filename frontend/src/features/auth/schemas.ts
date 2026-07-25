import { z } from "zod";

/**
 * Zod validation schemas for auth forms. Reused by React Hook Form (client-side
 * validation) and to derive request types, keeping form + payload in sync.
 */
export const loginSchema = z.object({
  identifier: z
    .string()
    .min(1, "Please enter your username or email")
    .max(150, "That is too long"),
  password: z.string().min(1, "Please enter your password"),
  remember: z.boolean().optional().default(true),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const forgotUsernameSchema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
});

export type ForgotUsernameFormValues = z.infer<typeof forgotUsernameSchema>;

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/[0-9]/, "Include at least one number"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
