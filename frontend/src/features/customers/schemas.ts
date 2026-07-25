import { z } from "zod";
import {
  CNIC_REGEX,
  PHONE_REGEX,
  optionalEmail,
  optionalMatching,
  optionalText,
} from "@/lib/utils/validation";

/**
 * Validation for the customer form.
 *
 * Walk-in customers only need a name — they are transient buyers. Regular
 * customers require a contact number, since the ledger and reminder workflows
 * depend on being able to reach them. Optional fields accept empty strings and
 * are normalised to `null` before being sent to the API.
 */
export const customerSchema = z
  .object({
    customer_type: z.enum(["walk_in", "regular"]),
    segment: z.enum(["retail", "wholesale", "vip", "credit"]),
    name: z.string().trim().min(1, "Name is required").max(120, "Name is too long"),
    business_name: optionalText(),
    phone: optionalMatching(PHONE_REGEX, "Enter a valid mobile number, e.g. 0300 1234567"),
    whatsapp: optionalMatching(PHONE_REGEX, "Enter a valid WhatsApp number"),
    email: optionalEmail(),
    cnic: optionalMatching(CNIC_REGEX, "CNIC must look like 42101-1234567-1"),
    address: optionalText(),
    city: optionalText(),
    credit_limit: z.coerce
      .number({ invalid_type_error: "Credit limit must be a number" })
      .min(0, "Credit limit cannot be negative")
      .max(100_000_000, "Credit limit is unrealistically high"),
    notes: optionalText(1000),
    status: z.enum(["active", "inactive", "blocked"]),
    blocked_reason: optionalText(200),
    /** Comma-separated in the form; split into an array before submitting. */
    tags: z.string().max(300).optional().default(""),
  })
  .refine((data) => data.status !== "blocked" || (data.blocked_reason ?? "") !== "", {
    message: "A reason is required when blocking a customer",
    path: ["blocked_reason"],
  })
  // A regular customer must be reachable — the ledger and reminders depend on it.
  .refine((data) => data.customer_type !== "regular" || (data.phone ?? "") !== "", {
    message: "A phone number is required for regular customers",
    path: ["phone"],
  });

export type CustomerFormValues = z.infer<typeof customerSchema>;

export { emptyToNull } from "@/lib/utils/validation";
