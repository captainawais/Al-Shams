import type { Page, PaginatedResponse } from "./types";

/**
 * Convert a Django REST Framework paginated payload into the normalised
 * {@link Page} shape the UI works with. Keeps DRF's cursor URLs out of
 * components — they only need page numbers and totals.
 */
export function toPage<T>(
  response: PaginatedResponse<T>,
  page: number,
  pageSize: number
): Page<T> {
  const safeSize = pageSize > 0 ? pageSize : response.results.length || 1;
  return {
    items: response.results,
    total: response.count,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(response.count / safeSize)),
  };
}

/**
 * Build an in-memory {@link Page} from a full array. Useful for endpoints that
 * are not yet paginated on the backend, or for client-side derived lists.
 */
export function toClientPage<T>(items: T[], page = 1, pageSize = items.length || 1): Page<T> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(items.length / (pageSize || 1))),
  };
}
