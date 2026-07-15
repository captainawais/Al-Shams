import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { toPage } from "@/lib/api/pagination";
import type { Page, PaginatedResponse } from "@/lib/api/types";
import type { ID } from "@/types/common";
import { purchasesMock } from "./purchases.mock";
import type {
  Purchase,
  PurchaseDetail,
  PurchaseFilters,
  PurchaseInput,
  PurchaseReturn,
  PurchaseReturnFilters,
} from "./types";

/**
 * Purchases service. Recording a purchase is the primary way stock enters the
 * business — Django performs the stock-in and supplier ledger posting.
 */
export const purchasesService = {
  async list(filters: PurchaseFilters = {}): Promise<Page<Purchase>> {
    if (env.useMocks) return purchasesMock.list(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<Purchase>>(endpoints.purchases.orders, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        payment_status: filters.payment_status || undefined,
        status: filters.status || undefined,
        supplier: filters.supplier_id || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },

  get(id: ID): Promise<PurchaseDetail> {
    if (env.useMocks) return purchasesMock.get(id);
    return apiGet<PurchaseDetail>(endpoints.purchases.orderDetail(id));
  },

  create(input: PurchaseInput): Promise<Purchase> {
    if (env.useMocks) return purchasesMock.create(input);
    return apiPost<Purchase>(endpoints.purchases.orders, input);
  },

  async listReturns(filters: PurchaseReturnFilters = {}): Promise<Page<PurchaseReturn>> {
    if (env.useMocks) return purchasesMock.listReturns(filters);
    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 10;
    const response = await apiGet<PaginatedResponse<PurchaseReturn>>(endpoints.purchases.returns, {
      params: {
        page,
        page_size: pageSize,
        search: filters.search || undefined,
        status: filters.status || undefined,
      },
    });
    return toPage(response, page, pageSize);
  },
};
