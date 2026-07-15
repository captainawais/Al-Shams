import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "./api-error";

/**
 * Map a failed API mutation onto a React Hook Form, so DRF validation errors
 * appear inline on the correct fields, while non-field errors surface as a
 * toast. Every create/edit form calls this in its mutation `onError`, keeping
 * error handling uniform across the app.
 *
 * @param error   The caught error (only ApiError is actionable).
 * @param setError RHF's setError for the form.
 * @param fields  Known form field names, so unknown server fields fall back to a toast.
 */
export function applyApiErrorsToForm<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Array<Path<T>>
): void {
  if (!(error instanceof ApiError)) {
    toast.error("Something went wrong. Please try again.");
    return;
  }

  if (error.isValidationError) {
    let matchedAny = false;
    for (const [field, messages] of Object.entries(error.fieldErrors)) {
      if (field === "non_field_errors") continue;
      if (fields.includes(field as Path<T>)) {
        setError(field as Path<T>, { type: "server", message: messages[0] });
        matchedAny = true;
      }
    }
    const nonField = error.fieldErrors.non_field_errors?.[0];
    if (nonField) toast.error(nonField);
    else if (!matchedAny) toast.error(error.message);
    return;
  }

  toast.error(error.message);
}
