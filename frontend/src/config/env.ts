/**
 * Centralised, validated access to environment configuration.
 *
 * Reading `import.meta.env` directly throughout the app is fragile: typos fail
 * silently and defaults get duplicated. Instead the whole app imports the frozen
 * `env` object from here, giving one source of truth and one place to change
 * defaults when wiring up the Django backend.
 */

function readString(value: string | undefined, fallback: string): string {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function readNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value.trim().toLowerCase() === "true";
}

export const env = Object.freeze({
  /** Base URL of the Django REST API, e.g. http://localhost:8000/api/v1 */
  apiBaseUrl: readString(import.meta.env.VITE_API_BASE_URL, "http://localhost:8000/api/v1"),
  /** Request timeout in milliseconds. */
  apiTimeout: readNumber(import.meta.env.VITE_API_TIMEOUT, 30_000),
  /**
   * Fallback product name shown only before a business is configured (the
   * Setup Wizard) or before the live `/branding/` call resolves. Once a
   * business exists, its own name is shown instead — see `useBrandName()`.
   */
  appName: readString(import.meta.env.VITE_APP_NAME, "Smart POS Software"),
  /** ISO currency code used for money formatting. */
  currency: readString(import.meta.env.VITE_DEFAULT_CURRENCY, "PKR"),
  /** BCP-47 locale used for number/date formatting. */
  locale: readString(import.meta.env.VITE_DEFAULT_LOCALE, "en-PK"),
  /** Whether React Query Devtools should mount (dev only regardless). */
  enableQueryDevtools: readBoolean(import.meta.env.VITE_ENABLE_QUERY_DEVTOOLS, true),
  /**
   * When true, services resolve against the in-memory development mock adapter
   * instead of the HTTP client. This lets the UI run before the Django backend
   * exists; set to false (the default in production) to hit real endpoints.
   */
  useMocks: readBoolean(import.meta.env.VITE_USE_MOCKS, import.meta.env.DEV),
  /** True when running the Vite dev server. */
  isDev: import.meta.env.DEV,
  isProd: import.meta.env.PROD,
});

export type Env = typeof env;
