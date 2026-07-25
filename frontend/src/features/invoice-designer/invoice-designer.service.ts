import { createCrudService } from "@/lib/api/crud-service";
import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type {
  BaseTemplatePreset,
  InvoiceTemplate,
  InvoiceTemplateFilters,
  InvoiceTemplateInput,
} from "./types";

/**
 * Invoice Designer service — standard CRUD plus the two custom actions
 * (`base-templates`, `set-default`) the generic CRUD factory doesn't cover.
 */
export const invoiceDesignerService = {
  ...createCrudService<InvoiceTemplate, InvoiceTemplateInput, InvoiceTemplateFilters>({
    endpoints: {
      collection: endpoints.invoiceTemplates.root,
      detail: (id) => endpoints.invoiceTemplates.detail(id),
    },
  }),

  baseTemplates(): Promise<BaseTemplatePreset[]> {
    return apiGet<BaseTemplatePreset[]>(endpoints.invoiceTemplates.baseTemplates);
  },

  getDefault(): Promise<InvoiceTemplate | null> {
    return apiGet<InvoiceTemplate | null>(endpoints.invoiceTemplates.default);
  },

  setDefault(id: InvoiceTemplate["id"]): Promise<InvoiceTemplate> {
    return apiPost<InvoiceTemplate>(endpoints.invoiceTemplates.setDefault(id));
  },
};
