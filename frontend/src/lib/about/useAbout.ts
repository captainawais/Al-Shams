import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { DEVELOPED_BY, POWERED_BY, PRODUCT_NAME, SUPPORT_EMAILS } from "@/constants/app";

/** The software product's own identity — About Software / Help / Contact Support only. */
export interface AboutInfo {
  product_name: string;
  developed_by: string;
  powered_by: string;
  support_emails: string[];
}

const FALLBACK: AboutInfo = {
  product_name: PRODUCT_NAME,
  developed_by: DEVELOPED_BY,
  powered_by: POWERED_BY,
  support_emails: SUPPORT_EMAILS,
};

/**
 * The software product's identity (not the customer's business — see
 * `useBranding` for that). Public endpoint, but this screen is only reached
 * from inside the authenticated app, so no special handling is needed.
 */
export function useAbout() {
  return useQuery({
    queryKey: ["about"],
    queryFn: () => apiGet<AboutInfo>(endpoints.about),
    staleTime: Infinity,
    enabled: !env.useMocks,
    placeholderData: FALLBACK,
  });
}
