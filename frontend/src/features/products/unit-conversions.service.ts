import { createCrudService } from "@/lib/api/crud-service";
import { endpoints } from "@/lib/api/endpoints";
import type { ProductUnitConversion, ProductUnitConversionInput } from "./types";
import type { ID } from "@/types/common";
import type { MockListParams } from "@/lib/api/mock-store";

export interface ProductUnitConversionFilters extends MockListParams {
  product?: ID;
}

/** CRUD for a product's optional alternate selling units (e.g. "1 Carton = 24"). */
export const unitConversionsService = createCrudService<
  ProductUnitConversion,
  ProductUnitConversionInput,
  ProductUnitConversionFilters
>({
  endpoints: {
    collection: endpoints.catalog.productUnitConversions,
    detail: (id) => endpoints.catalog.productUnitConversionDetail(id),
  },
});
