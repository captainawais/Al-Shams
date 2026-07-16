import { useEffect } from "react";
import { PRODUCT_NAME } from "@/constants/app";
import { configureFormatting } from "@/lib/utils/format";
import { useBranding } from "./useBranding";

/**
 * Keeps the browser/window title and the money/date formatters in sync with
 * the customer's own business configuration (name, currency, locale) once
 * it's set — falls back to the product name/`.env` defaults before setup, or
 * if the branding call hasn't resolved yet.
 */
export function useDocumentTitle(): void {
  const { data } = useBranding();

  useEffect(() => {
    document.title = data?.name?.trim() || PRODUCT_NAME;
  }, [data?.name]);

  useEffect(() => {
    if (data?.locale && data?.currency) {
      configureFormatting(data.locale, data.currency);
    }
  }, [data?.locale, data?.currency]);
}
