import { createMockStore, mockAudit } from "@/lib/api/mock-store";
import { ROLES, ROLE_LABELS, getRolePermissions } from "@/constants/roles";
import type { Role } from "@/constants/roles";
import type { RoleDefinition, User, UserInput } from "./types";

/** Dev mocks for user management and the role matrix. */

const SEED: User[] = [
  { id: 1, username: "owner", full_name: "Haji Muhammad Shams", email: "owner@alshams.pk", phone: "+92 300 1234567", role: ROLES.OWNER, avatar_url: null, last_login: "2026-07-15T09:40:00Z", ...mockAudit() },
  { id: 2, username: "manager", full_name: "Bilal Ahmed", email: "manager@alshams.pk", phone: "+92 321 2345678", role: ROLES.MANAGER, avatar_url: null, last_login: "2026-07-15T08:15:00Z", ...mockAudit() },
  { id: 3, username: "cashier", full_name: "Usman Ali", email: "cashier@alshams.pk", phone: "+92 333 3456789", role: ROLES.CASHIER, avatar_url: null, last_login: "2026-07-15T09:05:00Z", ...mockAudit() },
  { id: 4, username: "accountant", full_name: "Fatima Noor", email: "accountant@alshams.pk", phone: "+92 345 4567890", role: ROLES.ACCOUNTANT, avatar_url: null, last_login: "2026-07-14T17:20:00Z", ...mockAudit() },
  { id: 5, username: "warehouse", full_name: "Kashif Raza", email: "warehouse@alshams.pk", phone: "+92 301 5678901", role: ROLES.WAREHOUSE_MANAGER, avatar_url: null, last_login: "2026-07-13T11:00:00Z", ...mockAudit() },
  { id: 6, username: "sales1", full_name: "Ahmed Hassan", email: "sales1@alshams.pk", phone: null, role: ROLES.SALES_STAFF, avatar_url: null, last_login: null, ...mockAudit() },
];

export const userStore = createMockStore<User, UserInput>({
  seed: SEED,
  searchFields: ["full_name", "username", "email", "phone"],
  extraFilter: (user, params) => !params.role || user.role === params.role,
  makeEntity: (input, id) => ({
    id,
    username: input.username,
    full_name: input.full_name,
    email: input.email,
    phone: input.phone ?? null,
    role: input.role,
    avatar_url: null,
    last_login: null,
    ...mockAudit(),
    is_active: input.is_active,
  }),
  applyUpdate: (entity, input) => {
    // Never persist the password onto the entity — it is write-only.
    const { password: _password, ...rest } = input;
    return { ...entity, ...rest, updated_at: new Date().toISOString() };
  },
});

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  [ROLES.OWNER]: "Full, unrestricted access to every module and setting.",
  [ROLES.MANAGER]: "Runs day-to-day operations: catalog, stock, trade, and parties.",
  [ROLES.ACCOUNTANT]: "Financial records, ledgers, and reporting.",
  [ROLES.WAREHOUSE_MANAGER]: "Stock levels, adjustments, and incoming goods.",
  [ROLES.CASHIER]: "Operates the POS and records sales.",
  [ROLES.SALES_STAFF]: "Creates sales and views customers and products.",
};

/** Roles with their live permission sets and user counts. */
export function buildRoleDefinitions(): Promise<RoleDefinition[]> {
  const users = userStore.raw();
  const definitions: RoleDefinition[] = (Object.values(ROLES) as Role[]).map((role) => ({
    role,
    label: ROLE_LABELS[role],
    description: ROLE_DESCRIPTIONS[role],
    permissions: getRolePermissions(role),
    user_count: users.filter((u) => u.role === role).length,
    is_system: true,
  }));
  return new Promise((resolve) => setTimeout(() => resolve(definitions), 300));
}
