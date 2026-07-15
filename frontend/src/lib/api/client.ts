import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";
import { env } from "@/config/env";
import { tokenStorage } from "@/lib/storage/token-storage";
import { ApiError } from "./api-error";
import type { ApiErrorBody } from "./types";
import { endpoints } from "./endpoints";

/**
 * Central HTTP client for the Al Shams ERP.
 *
 * Responsibilities:
 *  - Attach the JWT access token to every request.
 *  - Transparently refresh an expired access token once (SimpleJWT flow) and
 *    replay the original request, queueing concurrent requests during refresh.
 *  - Convert every failure into a normalised {@link ApiError}.
 *
 * The typed helpers (apiGet/apiPost/…) return the response body directly, so
 * services and hooks never touch Axios internals.
 */

/** Emitted when the session cannot be recovered; the auth layer listens for it. */
export const AUTH_EXPIRED_EVENT = "alshams:auth-expired";

function emitAuthExpired(): void {
  window.dispatchEvent(new CustomEvent(AUTH_EXPIRED_EVENT));
}

export const httpClient: AxiosInstance = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeout,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

// --- Request interceptor: attach bearer token ------------------------------
httpClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccess();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

// --- Response interceptor: refresh-on-401 + error normalisation ------------
interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

function flushQueue(token: string | null): void {
  pendingQueue.forEach((resolve) => resolve(token));
  pendingQueue = [];
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;
  try {
    // Bare axios call (not httpClient) to avoid recursive interceptors.
    const { data } = await axios.post<{ access: string }>(
      `${env.apiBaseUrl}${endpoints.auth.refresh}`,
      { refresh },
      { timeout: env.apiTimeout, headers: { "Content-Type": "application/json" } }
    );
    tokenStorage.setAccess(data.access);
    return data.access;
  } catch {
    return null;
  }
}

httpClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetryableConfig | undefined;
    const status = error.response?.status;

    // Attempt a one-time silent refresh on 401 (but never for the refresh call).
    const isRefreshCall = original?.url?.includes(endpoints.auth.refresh);
    if (status === 401 && original && !original._retry && !isRefreshCall) {
      original._retry = true;

      if (isRefreshing) {
        // Wait for the in-flight refresh, then replay with the new token.
        return new Promise((resolve, reject) => {
          pendingQueue.push((token) => {
            if (!token) {
              reject(ApiError.fromAxios(error));
              return;
            }
            original.headers.set("Authorization", `Bearer ${token}`);
            resolve(httpClient(original));
          });
        });
      }

      isRefreshing = true;
      const newToken = await refreshAccessToken();
      isRefreshing = false;
      flushQueue(newToken);

      if (newToken) {
        original.headers.set("Authorization", `Bearer ${newToken}`);
        return httpClient(original);
      }

      // Refresh failed — clear the dead session and notify the app.
      tokenStorage.clear();
      emitAuthExpired();
    }

    return Promise.reject(ApiError.fromAxios(error));
  }
);

// --- Typed request helpers -------------------------------------------------
export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await httpClient.get<T>(url, config);
  return data;
}

export async function apiPost<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await httpClient.post<T>(url, body, config);
  return data;
}

export async function apiPut<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await httpClient.put<T>(url, body, config);
  return data;
}

export async function apiPatch<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await httpClient.patch<T>(url, body, config);
  return data;
}

export async function apiDelete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const { data } = await httpClient.delete<T>(url, config);
  return data;
}
