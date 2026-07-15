import { apiGet, apiPost, apiPatch, apiDelete } from "./client";
import { env } from "@/config/env";
import { toPage } from "./pagination";
import type { Page, PaginatedResponse } from "./types";
import type { MockListParams, MockStore } from "./mock-store";
import type { ID } from "@/types/common";

/**
 * Generic, typed CRUD service factory.
 *
 * Most modules (categories, brands, units, warehouses, expenses, …) need the
 * same five operations against a DRF ViewSet. This factory produces them once —
 * mapping UI filters to query params, normalising pagination, and delegating to
 * the mock store in dev — so each feature's `*.service.ts` stays a few lines and
 * there is one place to change transport behaviour (DRY + SRP).
 */
export interface CrudEndpoints {
  /** Collection URL, e.g. "/categories/". */
  collection: string;
  /** Detail URL builder, e.g. (id) => `/categories/${id}/`. */
  detail: (id: ID) => string;
}

export interface CrudService<T, TInput, TFilters extends MockListParams> {
  list(filters?: TFilters): Promise<Page<T>>;
  get(id: ID): Promise<T>;
  create(input: TInput): Promise<T>;
  update(id: ID, input: Partial<TInput>): Promise<T>;
  remove(id: ID): Promise<void>;
}

/** Translate UI filter keys to DRF-style snake_case query params. */
function toQueryParams(filters: MockListParams): Record<string, unknown> {
  const { page, pageSize, search, ordering, ...rest } = filters;
  return {
    page,
    page_size: pageSize,
    search: search || undefined,
    ordering: ordering || undefined,
    ...rest,
  };
}

export function createCrudService<
  T extends { id: ID },
  TInput,
  TFilters extends MockListParams = MockListParams,
>(config: {
  endpoints: CrudEndpoints;
  mock?: MockStore<T, TInput>;
}): CrudService<T, TInput, TFilters> {
  const { endpoints, mock } = config;

  return {
    async list(filters = {} as TFilters) {
      if (env.useMocks && mock) return mock.list(filters);
      const page = filters.page ?? 1;
      const pageSize = filters.pageSize ?? 10;
      const response = await apiGet<PaginatedResponse<T>>(endpoints.collection, {
        params: toQueryParams(filters),
      });
      return toPage(response, page, pageSize);
    },

    get(id) {
      if (env.useMocks && mock) return mock.get(id);
      return apiGet<T>(endpoints.detail(id));
    },

    create(input) {
      if (env.useMocks && mock) return mock.create(input);
      return apiPost<T>(endpoints.collection, input);
    },

    update(id, input) {
      if (env.useMocks && mock) return mock.update(id, input);
      return apiPatch<T>(endpoints.detail(id), input);
    },

    remove(id) {
      if (env.useMocks && mock) return mock.remove(id);
      return apiDelete(endpoints.detail(id));
    },
  };
}
