import { z } from "zod";
import {
  NTN_REGEX,
  PHONE_REGEX,
  optionalEmail,
  optionalMatching,
  optionalText,
} from "@/lib/utils/validation";

/**
 * Validation for the supplier form. A supplier must be reachable by phone —
 * purchase orders and payment follow-ups depend on it.
 */
export const supplierSchema = z.object({
  name: z.string().trim().min(1, "Supplier name is required").max(120, "Name is too long"),
  business_name: optionalText(),
  contact_person: optionalText(120),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .refine((v) => PHONE_REGEX.test(v), "Enter a valid mobile number, e.g. 0300 1234567"),
  whatsapp: optionalMatching(PHONE_REGEX, "Enter a valid WhatsApp number"),
  email: optionalEmail(),
  tax_number: optionalMatching(NTN_REGEX, "NTN must look like 1234567-8"),
  address: optionalText(),
  city: optionalText(),
  payment_terms_days: z.coerce
    .number({ invalid_type_error: "Payment terms must be a number" })
    .int("Use whole days")
    .min(0, "Cannot be negative")
    .max(365, "Payment terms cannot exceed a year"),
  notes: optionalText(1000),
});

export type SupplierFormValues = z.infer<typeof supplierSchema>;
