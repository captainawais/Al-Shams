/** Static application metadata shared across the UI. */
export const APP_VERSION = "0.1.0";
export const APP_TAGLINE = "ERP & Smart POS";

/**
 * The commercial software product's own name — shown only before a business
 * has been configured (the Setup Wizard welcome) and as a fallback until the
 * live `/branding/` call resolves. Once a business is configured, its own
 * name (from Company Settings) is shown everywhere else instead — see
 * `useBrandName()` in `@/lib/branding/useBranding`.
 */
export const PRODUCT_NAME = "Smart POS Software";

/**
 * The software product's own developer/support identity — shown only in
 * About Software / Help / Contact Support, never as the customer's own
 * branding. Kept in sync with `backend/apps/core/constants.py` and used here
 * only as a fallback before `useAbout()`'s API call resolves.
 */
export const DEVELOPED_BY = "Engr. Awais Farooq";
export const POWERED_BY = "Tech Fact Official";
export const SUPPORT_EMAILS = ["techfactuk@gmail.com", "thetechstudyuk@gmail.com"];
