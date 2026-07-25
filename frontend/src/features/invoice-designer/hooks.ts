import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { invoiceDesignerService } from "./invoice-designer.service";
import type { InvoiceTemplate, InvoiceTemplateFilters, InvoiceTemplateInput } from "./types";

const crudHooks = makeCrudHooks<InvoiceTemplate, InvoiceTemplateInput, InvoiceTemplateFilters>({
  service: invoiceDesignerService,
  keys: queryKeys.invoiceTemplates,
  label: "Template",
});

export const useInvoiceTemplates = crudHooks.useList;
export const useInvoiceTemplate = crudHooks.useDetail;
export const useCreateInvoiceTemplate = crudHooks.useCreate;
export const useUpdateInvoiceTemplate = crudHooks.useUpdate;
export const useRemoveInvoiceTemplate = crudHooks.useRemove;

/** The ~20 built-in starting points for the "new from template" picker. */
export function useBaseTemplates() {
  return useQuery({
    queryKey: [...queryKeys.invoiceTemplates.all, "base-templates"],
    queryFn: () => invoiceDesignerService.baseTemplates(),
    staleTime: Infinity,
  });
}

/** The template POS receipts and Sale/Purchase print use — null if none is configured. */
export function useDefaultInvoiceTemplate() {
  return useQuery({
    queryKey: [...queryKeys.invoiceTemplates.all, "default"],
    queryFn: () => invoiceDesignerService.getDefault(),
  });
}

export function useSetDefaultInvoiceTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: InvoiceTemplate["id"]) => invoiceDesignerService.setDefault(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.invoiceTemplates.all });
      toast.success("Default template updated.");
    },
  });
}
