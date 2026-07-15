/**
 * Persistence for JWT access/refresh tokens.
 *
 * Isolated behind this module so the storage strategy (localStorage today,
 * potentially httpOnly cookies or Electron secure storage later) can change
 * without touching the HTTP client or auth service.
 */

const ACCESS_TOKEN_KEY = "alshams.auth.access";
const REFRESH_TOKEN_KEY = "alshams.auth.refresh";

export interface AuthTokens {
  access: string;
  refresh: string;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Storage may be unavailable (private mode / Electron sandbox). */
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* no-op */
  }
}

export const tokenStorage = {
  getAccess: (): string | null => safeGet(ACCESS_TOKEN_KEY),
  getRefresh: (): string | null => safeGet(REFRESH_TOKEN_KEY),

  setTokens: ({ access, refresh }: AuthTokens): void => {
    safeSet(ACCESS_TOKEN_KEY, access);
    safeSet(REFRESH_TOKEN_KEY, refresh);
  },

  setAccess: (access: string): void => safeSet(ACCESS_TOKEN_KEY, access),

  clear: (): void => {
    safeRemove(ACCESS_TOKEN_KEY);
    safeRemove(REFRESH_TOKEN_KEY);
  },

  hasSession: (): boolean => Boolean(safeGet(ACCESS_TOKEN_KEY)),
};
