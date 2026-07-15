import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { ID } from "@/types/common";
import type { MockListParams } from "./mock-store";
import type { CrudService } from "./crud-service";

interface CrudKeys {
  all: readonly unknown[];
  list: (filters: MockListParams) => readonly unknown[];
  detail: (id: ID) => readonly unknown[];
}

/**
 * Builds the standard React Query hooks for a CRUD resource: a paginated list,
 * a single detail, and create/update/remove mutations that invalidate the
 * resource cache and raise success toasts. Feature modules call this once and
 * export the resulting hooks, eliminating repetitive query wiring (DRY).
 */
export function makeCrudHooks<
  T extends { id: ID },
  TInput,
  TFilters extends MockListParams = MockListParams,
>(config: {
  service: CrudService<T, TInput, TFilters>;
  keys: CrudKeys;
  /** Singular label used in toast messages, e.g. "Category". */
  label: string;
}) {
  const { service, keys, label } = config;

  function useList(filters: TFilters) {
    return useQuery({
      queryKey: keys.list(filters),
      queryFn: () => service.list(filters),
      placeholderData: keepPreviousData,
    });
  }

  function useDetail(id: ID | undefined) {
    return useQuery({
      queryKey: keys.detail(id ?? ""),
      queryFn: () => service.get(id as ID),
      enabled: id !== undefined && id !== null && id !== "",
    });
  }

  function useCreate() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (input: TInput) => service.create(input),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: keys.all });
        toast.success(`${label} created successfully.`);
      },
    });
  }

  function useUpdate() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: ({ id, input }: { id: ID; input: Partial<TInput> }) => service.update(id, input),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: keys.all });
        toast.success(`${label} updated successfully.`);
      },
    });
  }

  function useRemove() {
    const qc = useQueryClient();
    return useMutation({
      mutationFn: (id: ID) => service.remove(id),
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: keys.all });
        toast.success(`${label} deleted.`);
      },
    });
  }

  return { useList, useDetail, useCreate, useUpdate, useRemove };
}
