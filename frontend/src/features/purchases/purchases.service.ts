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
  PurchaseDraftInput,
  PurchaseFilters,
  PurchaseInput,
  PurchaseReceivePayload,
  PurchaseReturn,
  PurchaseReturnFilters,
  PurchaseReturnInput,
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

  /** Create a draft PO — priced and line-itemized, posts nothing yet. */
  createDraft(input: PurchaseDraftInput): Promise<Purchase> {
    if (env.useMocks) return purchasesMock.createDraft(input);
    return apiPost<Purchase>(endpoints.purchases.draft, input);
  },

  /** Receive a draft PO — posts stock and the supplier ledger. */
  receive(id: ID, payload: PurchaseReceivePayload): Promise<PurchaseDetail> {
    if (env.useMocks) return purchasesMock.receive(id, payload);
    return apiPost<PurchaseDetail>(endpoints.purchases.receive(id), payload);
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

  /** Raise a purchase return against a completed purchase — restocks and credits the supplier. */
  createReturn(input: PurchaseReturnInput): Promise<PurchaseReturn> {
    if (env.useMocks) return purchasesMock.createReturn(input);
    return apiPost<PurchaseReturn>(endpoints.purchases.returns, input);
  },
};
