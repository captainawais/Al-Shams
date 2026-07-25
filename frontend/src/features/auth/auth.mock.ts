import { ROLES, getRolePermissions } from "@/constants/roles";
import { ApiError } from "@/lib/api/api-error";
import type { AuthUser, LoginRequest, LoginResponse } from "./types";

/**
 * Development-only mock authentication.
 *
 * This exists solely so the UI is runnable before the Django backend is wired
 * up. It is isolated here and only invoked when `env.useMocks` is true; the real
 * service path calls the API. No business logic lives in components as a result.
 *
 * Demo credentials: any of the usernames below with password `alshams`.
 */
interface MockAccount extends AuthUser {
  password: string;
}

function buildUser(
  id: number,
  username: string,
  fullName: string,
  role: AuthUser["role"]
): MockAccount {
  return {
    id,
    username,
    email: `${username}@alshams.pk`,
    full_name: fullName,
    role,
    permissions: getRolePermissions(role),
    phone: "+92 300 1234567",
    avatar_url: null,
    is_active: true,
    last_login: new Date().toISOString(),
    password: "alshams",
  };
}

const MOCK_ACCOUNTS: MockAccount[] = [
  buildUser(1, "owner", "Haji Muhammad Shams", ROLES.OWNER),
  buildUser(2, "manager", "Bilal Ahmed", ROLES.MANAGER),
  buildUser(3, "cashier", "Usman Ali", ROLES.CASHIER),
  buildUser(4, "accountant", "Fatima Noor", ROLES.ACCOUNTANT),
];

function delay<T>(value: T, ms = 500): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function stripPassword({ password: _password, ...user }: MockAccount): AuthUser {
  return user;
}

let currentUserId: number | null = null;

export const authMock = {
  async login({ identifier, password }: LoginRequest): Promise<LoginResponse> {
    const account = MOCK_ACCOUNTS.find(
      (a) => a.username === identifier.trim().toLowerCase() || a.email === identifier.trim().toLowerCase()
    );
    if (!account || account.password !== password) {
      throw new ApiError({
        message: "Invalid username or password. Try the demo account: owner / alshams",
        status: 401,
        code: "invalid_credentials",
      });
    }
    currentUserId = Number(account.id);
    const user = stripPassword(account);
    return delay({
      access: `mock-access-${account.id}-${Date.now()}`,
      refresh: `mock-refresh-${account.id}`,
      user,
    });
  },

  async me(): Promise<AuthUser> {
    const account = MOCK_ACCOUNTS.find((a) => Number(a.id) === currentUserId) ?? MOCK_ACCOUNTS[0];
    return delay(stripPassword(account), 200);
  },

  async logout(): Promise<void> {
    currentUserId = null;
    return delay(undefined, 100);
  },

  /**
   * Always resolves, matching the real endpoint's behaviour: revealing whether
   * an email is registered would allow account enumeration.
   */
  async forgotPassword(): Promise<void> {
    return delay(undefined, 700);
  },

  async resetPassword(token: string): Promise<void> {
    if (!token.trim()) {
      throw new ApiError({
        message: "This reset link is invalid or has expired.",
        status: 400,
        code: "invalid_token",
      });
    }
    return delay(undefined, 700);
  },

  /** Always resolves — same enumeration-safe shape as the real endpoint. */
  async forgotUsername(): Promise<void> {
    return delay(undefined, 700);
  },

  async changePassword(currentPassword: string): Promise<void> {
    const account = MOCK_ACCOUNTS.find((a) => Number(a.id) === currentUserId);
    if (!account || account.password !== currentPassword) {
      throw new ApiError({
        message: "Your current password is incorrect.",
        status: 400,
        code: "invalid_credentials",
        fieldErrors: { current_password: ["Your current password is incorrect."] },
      });
    }
    return delay(undefined, 500);
  },

  async requestEmailChangeOtp(): Promise<void> {
    return delay(undefined, 500);
  },

  async changeEmail(currentPassword: string, newEmail: string): Promise<AuthUser> {
    const account = MOCK_ACCOUNTS.find((a) => Number(a.id) === currentUserId);
    if (!account || account.password !== currentPassword) {
      throw new ApiError({
        message: "Your current password is incorrect.",
        status: 400,
        code: "invalid_credentials",
        fieldErrors: { current_password: ["Your current password is incorrect."] },
      });
    }
    account.email = newEmail;
    return delay(stripPassword(account), 500);
  },
};
