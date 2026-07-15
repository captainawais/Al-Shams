import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/api/query-keys";
import type { ID } from "@/types/common";
import { salesService } from "./sales.service";
import type { SaleFilters, SalesReturnFilters } from "./types";

/** Paginated sales invoices. */
export function useSales(filters: SaleFilters) {
  return useQuery({
    queryKey: queryKeys.sales.list(filters),
    queryFn: () => salesService.list(filters),
    placeholderData: keepPreviousData,
  });
}

/** A single invoice with its lines. */
export function useSale(id: ID | undefined) {
  return useQuery({
    queryKey: queryKeys.sales.detail(id ?? ""),
    queryFn: () => salesService.get(id as ID),
    enabled: id !== undefined && id !== null && id !== "",
  });
}

/** Paginated sales returns (credit notes). */
export function useSalesReturns(filters: SalesReturnFilters) {
  return useQuery({
    queryKey: [...queryKeys.sales.all, "returns", filters],
    queryFn: () => salesService.listReturns(filters),
    placeholderData: keepPreviousData,
  });
}
