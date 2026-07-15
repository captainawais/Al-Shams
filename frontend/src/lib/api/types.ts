/**
 * Transport-level API contracts shared by every service.
 *
 * These shapes mirror Django REST Framework conventions so that swapping the
 * mock/service implementations for real endpoints requires no changes to
 * components or hooks — only the service layer.
 */
import type { ApiError } from "./api-error";

/** Standard DRF page shape from PageNumberPagination / LimitOffsetPagination. */
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/** Normalised pagination the UI works with, decoupled from DRF's URL cursors. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Common query parameters accepted by list endpoints. */
export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  ordering?: string;
  [key: string]: string | number | boolean | undefined;
}

/** DRF validation error body: { field: ["msg"], non_field_errors: ["msg"] }. */
export type FieldErrors = Record<string, string[]>;

/** Shape DRF returns on error responses (best-effort — fields are optional). */
export interface ApiErrorBody {
  detail?: string;
  code?: string;
  non_field_errors?: string[];
  [field: string]: unknown;
}

/** Discriminated result type for service methods that should not throw. */
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiError };

/** Re-exported so consumers can import error + types from one module. */
export type { ApiError };
