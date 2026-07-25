import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";

/** The customer's own business identity — public, no auth required. */
export interface Branding {
  name: string;
  logo_url: string | null;
  logo_thumbnail_url: string | null;
  currency: string;
  locale: string;
  currency_symbol: string;
  currency_position: "before" | "after";
  decimal_places: number;
  thousands_separator: string;
}

/**
 * The customer's business name/logo, fetched from the public `/branding/`
 * endpoint so it's available on the (pre-login) sign-in screen and in the
 * sidebar for every signed-in role — unlike `/settings/company/`, which
 * requires the `settings.view` permission.
 *
 * Falls back to the software's own product name until this loads, and if
 * this install predates any business name being set.
 */
export function useBranding() {
  return useQuery({
    queryKey: ["branding"],
    queryFn: () => apiGet<Branding>(endpoints.branding),
    staleTime: 60_000,
    enabled: !env.useMocks,
  });
}

/** Convenience: the display name to show, falling back to the product name. */
export function useBrandName(fallback: string): string {
  const { data } = useBranding();
  return data?.name?.trim() || fallback;
}

/** Everything the POS receipt template needs — requires sign-in, any role. */
export interface ReceiptProfile {
  name: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  tax_number: string | null;
  receipt_header: string | null;
  receipt_footer: string | null;
  currency: string;
}

export function useReceiptProfile() {
  return useQuery({
    queryKey: ["receipt-profile"],
    queryFn: () => apiGet<ReceiptProfile>(endpoints.receiptProfile),
    staleTime: 60_000,
    enabled: !env.useMocks,
  });
}
