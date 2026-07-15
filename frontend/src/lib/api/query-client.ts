import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-error";

/**
 * Application-wide React Query client with sensible enterprise defaults.
 *
 * - Do not retry client errors (4xx) — they will not succeed on retry.
 * - Retry transient network/5xx errors twice with backoff.
 * - A short staleTime avoids refetch storms while keeping dashboards fresh.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError) {
          if (error.isNetworkError) return failureCount < 2;
          if (error.status >= 500) return failureCount < 2;
          return false; // Never retry 4xx.
        }
        return failureCount < 1;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    },
    mutations: {
      retry: false,
    },
  },
});
