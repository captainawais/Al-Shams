import type { ID, ISODateString } from "@/types/common";
import type { Permission, Role } from "@/constants/roles";

/** Authenticated user as returned by the backend `/auth/me/` endpoint. */
export interface AuthUser {
  id: ID;
  username: string;
  email: string;
  full_name: string;
  role: Role;
  /** Effective permission codes granted to this user. */
  permissions: Permission[];
  phone?: string | null;
  avatar_url?: string | null;
  is_active: boolean;
  last_login?: ISODateString | null;
}

/** Credentials submitted on the login form. */
export interface LoginRequest {
  /** Username, email, or phone — the backend decides which it accepts. */
  identifier: string;
  password: string;
  remember?: boolean;
}

/** SimpleJWT-style token pair plus the resolved user profile. */
export interface LoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface ForgotUsernameRequest {
  email: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface RequestEmailChangeOtpRequest {
  new_email: string;
}

export interface ChangeEmailRequest {
  current_password: string;
  new_email: string;
  otp_code: string;
}
