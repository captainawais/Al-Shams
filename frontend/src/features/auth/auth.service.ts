import { apiGet, apiPost } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { env } from "@/config/env";
import { tokenStorage } from "@/lib/storage/token-storage";
import { authMock } from "./auth.mock";
import type {
  AuthUser,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  ResetPasswordRequest,
} from "./types";

/**
 * Authentication service — the single boundary between the auth UI and the
 * backend. Components and the AuthProvider only ever call these methods.
 *
 * Each method delegates to the real Django endpoint, or to the isolated mock
 * when `env.useMocks` is on. Switching to the real backend is therefore a
 * configuration change, not a code change.
 */
export const authService = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const result = env.useMocks
      ? await authMock.login(payload)
      : await apiPost<LoginResponse>(endpoints.auth.login, {
          username: payload.identifier,
          password: payload.password,
        });

    tokenStorage.setTokens({ access: result.access, refresh: result.refresh });
    return result;
  },

  async getCurrentUser(): Promise<AuthUser> {
    if (env.useMocks) return authMock.me();
    return apiGet<AuthUser>(endpoints.auth.me);
  },

  async logout(): Promise<void> {
    try {
      if (env.useMocks) {
        await authMock.logout();
      } else {
        const refresh = tokenStorage.getRefresh();
        if (refresh) await apiPost(endpoints.auth.logout, { refresh });
      }
    } finally {
      // Always clear local tokens even if the server call fails.
      tokenStorage.clear();
    }
  },

  async forgotPassword(payload: ForgotPasswordRequest): Promise<void> {
    if (env.useMocks) return authMock.forgotPassword();
    await apiPost(endpoints.auth.forgotPassword, payload);
  },

  async resetPassword(payload: ResetPasswordRequest): Promise<void> {
    if (env.useMocks) return authMock.resetPassword(payload.token);
    await apiPost(endpoints.auth.resetPassword, payload);
  },
};
