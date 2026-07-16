/// <reference types="vite/client" />

/**
 * Strongly-typed environment variables. Keep this in sync with `.env.example`.
 * Accessing `import.meta.env.VITE_*` anywhere in the app is type-checked here.
 */
interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string;
  readonly VITE_API_TIMEOUT: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_DEFAULT_CURRENCY: string;
  readonly VITE_DEFAULT_LOCALE: string;
  readonly VITE_ENABLE_QUERY_DEVTOOLS: string;
  readonly VITE_USE_MOCKS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  /** Set by the desktop app's preload script; always undefined on the web. */
  readonly isElectron?: boolean;
}
