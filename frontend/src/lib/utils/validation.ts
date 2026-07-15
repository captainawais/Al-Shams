import { z } from "zod";

/**
 * Shared validation primitives for Pakistani business data. Centralised so the
 * same rules apply to customers, suppliers, users, and the company profile.
 */

/** Pakistani mobile formats: 03001234567 or +92 300 1234567 (spaces/dashes ok). */
export const PHONE_REGEX = /^(\+92|0)?[\s-]?3\d{2}[\s-]?\d{7}$/;

/** CNIC: 12345-1234567-1 (dashes optional). */
export const CNIC_REGEX = /^\d{5}-?\d{7}-?\d$/;

/** NTN / STRN: 7 digits + check digit, e.g. 1234567-8 (dash optional). */
export const NTN_REGEX = /^\d{7}-?\d$/;

/** An optional free-text field that tolerates empty strings. */
export function optionalText(max = 200) {
  return z.string().trim().max(max).optional().or(z.literal(""));
}

/**
 * An optional field validated only when non-empty. Keeps "leave it blank" valid
 * while still rejecting malformed input.
 */
export function optionalMatching(regex: RegExp, message: string) {
  return z
    .string()
    .trim()
    .refine((v) => v === "" || regex.test(v), message)
    .optional()
    .or(z.literal(""));
}

/** Optional email that tolerates empty strings. */
export function optionalEmail(message = "Enter a valid email address") {
  return z
    .string()
    .trim()
    .refine((v) => v === "" || z.string().email().safeParse(v).success, message)
    .optional()
    .or(z.literal(""));
}

/** Normalise an optional string to `null` for API payloads. */
export function emptyToNull(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
