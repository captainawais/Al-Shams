import { useQuery } from "@tanstack/react-query";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import type { ID } from "@/types/common";
import { suppliersService } from "./suppliers.service";
import type { Supplier, SupplierFilters, SupplierInput } from "./types";

/** Standard CRUD hooks for suppliers. */
export const supplierHooks = makeCrudHooks<Supplier, SupplierInput, SupplierFilters>({
  service: suppliersService,
  keys: queryKeys.suppliers,
  label: "Supplier",
});

export const supplierLedgerKey = (id: ID) => [...queryKeys.suppliers.all, "ledger", id] as const;

/** Read-only running payable ledger for a single supplier. */
export function useSupplierLedger(id: ID | undefined) {
  return useQuery({
    queryKey: supplierLedgerKey(id ?? ""),
    queryFn: () => suppliersService.getLedger(id as ID),
    enabled: id !== undefined && id !== null && id !== "",
  });
}
