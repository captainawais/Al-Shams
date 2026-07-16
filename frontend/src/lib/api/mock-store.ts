import type { ID } from "@/types/common";
import type { Page } from "./types";
import { ApiError } from "./api-error";
import { expandSearchTerm } from "@/lib/search/normalize";

/** Filter/sort/paginate params accepted by a mock store's `list`. */
export interface MockListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  ordering?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface MockStore<T, TInput> {
  list(params?: MockListParams): Promise<Page<T>>;
  get(id: ID): Promise<T>;
  create(input: TInput): Promise<T>;
  update(id: ID, input: Partial<TInput>): Promise<T>;
  remove(id: ID): Promise<void>;
  /** Direct access to the in-memory rows (for cross-entity mock relations). */
  raw(): T[];
}

interface MockStoreConfig<T extends { id: ID }, TInput> {
  /** Initial rows. */
  seed: T[];
  /** Fields searched by the `search` param (case-insensitive substring). */
  searchFields: Array<keyof T>;
  /** Build a full entity from a create payload + generated id. */
  makeEntity: (input: TInput, id: number) => T;
  /** Apply a partial update to an existing entity. */
  applyUpdate: (entity: T, input: Partial<TInput>) => T;
  /** Optional extra predicate for custom filters (status, category, …). */
  extraFilter?: (entity: T, params: MockListParams) => boolean;
  /** Simulated latency in ms. */
  latency?: number;
}

function delay<T>(value: T, ms: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/** Convenience audit fields for seeding/creating mock entities. */
export function mockAudit(): {
  created_at: string;
  updated_at: string;
  is_active: boolean;
} {
  const now = new Date().toISOString();
  return { created_at: now, updated_at: now, is_active: true };
}

/**
 * Creates an in-memory CRUD store used by the development mock adapter. It
 * mirrors DRF semantics (search, ordering, pagination) so a service backed by
 * this store behaves like one backed by the real API. Isolated to dev only.
 */
export function createMockStore<T extends { id: ID }, TInput>(
  config: MockStoreConfig<T, TInput>
): MockStore<T, TInput> {
  const latency = config.latency ?? 350;
  let rows: T[] = [...config.seed];
  let nextId = rows.reduce((max, r) => Math.max(max, Number(r.id)), 0) + 1;

  function findIndex(id: ID): number {
    return rows.findIndex((r) => String(r.id) === String(id));
  }

  return {
    raw: () => rows,

    list(params = {}) {
      const page = params.page ?? 1;
      const pageSize = params.pageSize ?? 10;
      const search = String(params.search ?? "").trim().toLowerCase();
      // Expanding through the lexicon lets "chawal" also match a row named "Rice".
      const searchVariants = expandSearchTerm(search);

      let filtered = rows.filter((row) => {
        const matchesSearch =
          !search ||
          config.searchFields.some((field) => {
            const value = String(row[field] ?? "").toLowerCase();
            return searchVariants.some((variant) => value.includes(variant));
          });
        const matchesExtra = config.extraFilter ? config.extraFilter(row, params) : true;
        return matchesSearch && matchesExtra;
      });

      if (params.ordering) {
        const desc = params.ordering.startsWith("-");
        const key = (desc ? params.ordering.slice(1) : params.ordering) as keyof T;
        filtered = [...filtered].sort((a, b) => {
          const av = a[key];
          const bv = b[key];
          if (typeof av === "number" && typeof bv === "number") return desc ? bv - av : av - bv;
          return desc
            ? String(bv).localeCompare(String(av))
            : String(av).localeCompare(String(bv));
        });
      }

      const total = filtered.length;
      const start = (page - 1) * pageSize;
      return delay(
        {
          items: filtered.slice(start, start + pageSize),
          total,
          page,
          pageSize,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
        latency
      );
    },

    get(id) {
      const row = rows[findIndex(id)];
      if (!row) {
        return Promise.reject(
          new ApiError({ message: "Record not found.", status: 404, code: "not_found" })
        );
      }
      return delay(row, latency);
    },

    create(input) {
      const entity = config.makeEntity(input, nextId++);
      rows = [entity, ...rows];
      return delay(entity, latency);
    },

    update(id, input) {
      const index = findIndex(id);
      if (index === -1) {
        return Promise.reject(
          new ApiError({ message: "Record not found.", status: 404, code: "not_found" })
        );
      }
      const updated = config.applyUpdate(rows[index], input);
      rows[index] = updated;
      return delay(updated, latency);
    },

    remove(id) {
      const index = findIndex(id);
      if (index === -1) {
        return Promise.reject(
          new ApiError({ message: "Record not found.", status: 404, code: "not_found" })
        );
      }
      rows = rows.filter((_, i) => i !== index);
      return delay(undefined, latency);
    },
  };
}
