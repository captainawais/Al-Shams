import { makeCrudHooks } from "@/lib/api/use-crud";
import { queryKeys } from "@/lib/api/query-keys";
import { unitConversionsService, type ProductUnitConversionFilters } from "./unit-conversions.service";
import type { ProductUnitConversion, ProductUnitConversionInput } from "./types";

const hooks = makeCrudHooks<ProductUnitConversion, ProductUnitConversionInput, ProductUnitConversionFilters>({
  service: unitConversionsService,
  keys: queryKeys.productUnitConversions,
  label: "Alternate unit",
});

export const useProductUnitConversions = hooks.useList;
export const useCreateProductUnitConversion = hooks.useCreate;
export const useRemoveProductUnitConversion = hooks.useRemove;
