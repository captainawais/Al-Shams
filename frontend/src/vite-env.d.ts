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

/** Result of the desktop app's "restore a database file" flow. */
interface ElectronRestoreResult {
  ok?: boolean;
  cancelled?: boolean;
  message?: string;
}

/** Exposed by the desktop app's main-window preload script; undefined on the web. */
interface ElectronApi {
  restoreDatabase: () => Promise<ElectronRestoreResult>;
  /** Returns an unsubscribe function — call it once the restore attempt finishes. */
  onRestoreProgress: (callback: (message: string) => void) => () => void;
}

interface Window {
  /** Set by the desktop app's preload script; always undefined on the web. */
  readonly isElectron?: boolean;
  /** Set by the desktop app's preload script; always undefined on the web. */
  readonly electronApi?: ElectronApi;
}
