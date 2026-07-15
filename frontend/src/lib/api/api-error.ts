import type { AxiosError } from "axios";
import type { ApiErrorBody, FieldErrors } from "./types";

/**
 * A normalised error the entire UI can rely on, regardless of whether the
 * failure originated from the network, a timeout, or a DRF error response.
 *
 * Components should never inspect raw AxiosError objects — they consume this.
 */
export class ApiError extends Error {
  /** HTTP status code, or 0 for network/timeout/abort errors. */
  readonly status: number;
  /** Machine-readable code (from DRF `code` or a synthetic value). */
  readonly code: string;
  /** Per-field validation messages, keyed by field name. */
  readonly fieldErrors: FieldErrors;
  /** True when the request never reached the server. */
  readonly isNetworkError: boolean;

  constructor(params: {
    message: string;
    status: number;
    code: string;
    fieldErrors?: FieldErrors;
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = "ApiError";
    this.status = params.status;
    this.code = params.code;
    this.fieldErrors = params.fieldErrors ?? {};
    this.isNetworkError = params.isNetworkError ?? false;
  }

  /** Whether the failure is an authentication problem (expired/invalid token). */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  /** Whether the user is authenticated but lacks permission. */
  get isForbidden(): boolean {
    return this.status === 403;
  }

  /** Whether the response was a 400 validation error with field details. */
  get isValidationError(): boolean {
    return this.status === 400 && Object.keys(this.fieldErrors).length > 0;
  }

  /** Build a normalised ApiError from any Axios failure. */
  static fromAxios(error: AxiosError<ApiErrorBody>): ApiError {
    // No response => network failure, timeout, or aborted request.
    if (!error.response) {
      const isTimeout = error.code === "ECONNABORTED";
      return new ApiError({
        message: isTimeout
          ? "The request timed out. Please check your connection and try again."
          : "Unable to reach the server. Please check your connection.",
        status: 0,
        code: error.code ?? "network_error",
        isNetworkError: true,
      });
    }

    const { status, data } = error.response;
    const fieldErrors: FieldErrors = {};
    let message = data?.detail ?? "";

    // Collect DRF field-level validation errors.
    if (data && typeof data === "object") {
      for (const [key, value] of Object.entries(data)) {
        if (key === "detail" || key === "code") continue;
        if (Array.isArray(value)) {
          fieldErrors[key] = value.map(String);
        } else if (typeof value === "string") {
          fieldErrors[key] = [value];
        }
      }
    }

    if (!message) {
      message =
        fieldErrors.non_field_errors?.[0] ??
        ApiError.defaultMessageForStatus(status);
    }

    return new ApiError({
      message,
      status,
      code: data?.code ?? `http_${status}`,
      fieldErrors,
    });
  }

  private static defaultMessageForStatus(status: number): string {
    switch (status) {
      case 400:
        return "Some of the information provided is invalid.";
      case 401:
        return "Your session has expired. Please sign in again.";
      case 403:
        return "You do not have permission to perform this action.";
      case 404:
        return "The requested resource was not found.";
      case 409:
        return "This action conflicts with the current state of the data.";
      case 422:
        return "The submitted data could not be processed.";
      case 429:
        return "Too many requests. Please slow down and try again shortly.";
      case 500:
      case 502:
      case 503:
        return "The server encountered an error. Please try again later.";
      default:
        return "Something went wrong. Please try again.";
    }
  }
}
