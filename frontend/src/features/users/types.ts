import type { BaseEntity, ISODateString } from "@/types/common";
import type { Permission, Role } from "@/constants/roles";
import type { MockListParams } from "@/lib/api/mock-store";

/** A staff account that can sign in to the ERP. */
export interface User extends BaseEntity {
  username: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: Role;
  avatar_url: string | null;
  last_login: ISODateString | null;
}

/**
 * Create/update payload. `password` is only sent when creating an account or
 * explicitly resetting it — it is never returned by the API.
 */
export interface UserInput {
  username: string;
  full_name: string;
  email: string;
  phone?: string | null;
  role: Role;
  password?: string;
  is_active: boolean;
}

export interface UserFilters extends MockListParams {
  role?: Role;
}

/** A role and the permissions granted to it (Roles & Permissions screen). */
export interface RoleDefinition {
  role: Role;
  label: string;
  description: string;
  permissions: Permission[];
  user_count: number;
  /** System roles cannot be deleted; their permissions may still be tuned. */
  is_system: boolean;
}
