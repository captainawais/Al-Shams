import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { createCrudService } from "@/lib/api/crud-service";
import { toPage } from "@/lib/api/pagination";
import type { Page, PaginatedResponse } from "@/lib/api/types";
import { inventoryMock, warehouseStore } from "./inventory.mock";
import type {
  MovementFilters,
  StockAdjustmentInput,
  StockFilters,
  StockItem,
  StockMovement,
  Warehouse,
  WarehouseInput,
} from "./types";

/**
 * Inventory services.
 *
 * Stock positions and movements are read-only projections owned by Django;
 * the only write is a manual adjustment. Warehouses are ordinary CRUD.
 */
export const inventoryService = {
  async listStock(filters: StockFilters = {}): Promise<Page<StockItem>> {
    if (env.useMocks) return inventoryMock.listStock(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<StockItem>>(endpoints.inventory.stock, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        warehouse: filters.warehouse_id || undefined,
        status: filters.status || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },

  async listMovements(filters: MovementFilters = {}): Promise<Page<StockMovement>> {
    if (env.useMocks) return inventoryMock.listMovements(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<StockMovement>>(endpoints.inventory.movements, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        product: filters.product_id || undefined,
        type: filters.type || undefined,
        warehouse: filters.warehouse_id || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },

  createAdjustment(input: StockAdjustmentInput): Promise<StockMovement> {
    if (env.useMocks) return inventoryMock.createAdjustment(input);
    return apiPost<StockMovement>(endpoints.inventory.adjustments, input);
  },
};

/** Warehouses are standard CRUD from the shared factory. */
export const warehousesService = createCrudService<Warehouse, WarehouseInput>({
  endpoints: {
    collection: endpoints.inventory.warehouses,
    detail: (id) => `${endpoints.inventory.warehouses}${id}/`,
  },
  mock: warehouseStore,
});
