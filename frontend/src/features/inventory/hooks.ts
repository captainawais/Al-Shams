import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { inventoryService, warehousesService } from "./inventory.service";
import type {
  MovementFilters,
  StockAdjustmentInput,
  StockFilters,
  Warehouse,
  WarehouseInput,
} from "./types";

const stockKeys = {
  all: ["inventory"] as const,
  stock: (filters: StockFilters) => ["inventory", "stock", filters] as const,
  movements: (filters: MovementFilters) => ["inventory", "movements", filters] as const,
};

/** Paginated stock positions. */
export function useStock(filters: StockFilters) {
  return useQuery({
    queryKey: stockKeys.stock(filters),
    queryFn: () => inventoryService.listStock(filters),
    placeholderData: keepPreviousData,
  });
}

/** Paginated stock movement history (the inventory audit trail). */
export function useStockMovements(filters: MovementFilters) {
  return useQuery({
    queryKey: stockKeys.movements(filters),
    queryFn: () => inventoryService.listMovements(filters),
    placeholderData: keepPreviousData,
  });
}

/**
 * Record a manual stock adjustment. Invalidates inventory *and* products,
 * because an adjustment changes on-hand quantities shown in both modules.
 */
export function useCreateAdjustment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: StockAdjustmentInput) => inventoryService.createAdjustment(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: stockKeys.all });
      qc.invalidateQueries({ queryKey: queryKeys.products.all });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      toast.success("Stock adjustment recorded.");
    },
  });
}

/** Standard CRUD hooks for warehouses. */
export const warehouseHooks = makeCrudHooks<Warehouse, WarehouseInput>({
  service: warehousesService,
  keys: queryKeys.warehouses,
  label: "Warehouse",
});
