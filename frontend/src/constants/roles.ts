/**
 * Role and permission definitions for role-based access control (RBAC).
 *
 * These mirror the roles/permissions the Django backend will enforce. The
 * frontend uses them for menu visibility and route guarding, but the backend
 * remains the source of truth for authorization.
 */

export const ROLES = {
  OWNER: "owner",
  MANAGER: "manager",
  ACCOUNTANT: "accountant",
  WAREHOUSE_MANAGER: "warehouse_manager",
  CASHIER: "cashier",
  SALES_STAFF: "sales_staff",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  [ROLES.OWNER]: "Owner",
  [ROLES.MANAGER]: "Manager",
  [ROLES.ACCOUNTANT]: "Accountant",
  [ROLES.WAREHOUSE_MANAGER]: "Warehouse Manager",
  [ROLES.CASHIER]: "Cashier",
  [ROLES.SALES_STAFF]: "Sales Staff",
};

/**
 * Permission keys follow a `<resource>.<action>` convention, matching Django's
 * permission code style. Extend this list as modules are added.
 */
export const PERMISSIONS = {
  DASHBOARD_VIEW: "dashboard.view",

  PRODUCT_VIEW: "product.view",
  PRODUCT_MANAGE: "product.manage",

  INVENTORY_VIEW: "inventory.view",
  INVENTORY_MANAGE: "inventory.manage",

  SALES_VIEW: "sales.view",
  SALES_CREATE: "sales.create",
  POS_OPERATE: "pos.operate",

  PURCHASE_VIEW: "purchase.view",
  PURCHASE_MANAGE: "purchase.manage",

  CUSTOMER_VIEW: "customer.view",
  CUSTOMER_MANAGE: "customer.manage",

  SUPPLIER_VIEW: "supplier.view",
  SUPPLIER_MANAGE: "supplier.manage",

  ACCOUNTING_VIEW: "accounting.view",
  ACCOUNTING_MANAGE: "accounting.manage",

  REPORT_VIEW: "report.view",

  USER_MANAGE: "user.manage",
  SETTINGS_MANAGE: "settings.manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

/**
 * Baseline permission matrix. The Owner has everything; other roles are scoped.
 * The backend may refine this — treat it as a UX convenience, not a security
 * boundary. `"*"` grants all permissions.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[] | ["*"]> = {
  [ROLES.OWNER]: ["*"],
  [ROLES.MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCT_VIEW,
    PERMISSIONS.PRODUCT_MANAGE,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.SALES_VIEW,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.POS_OPERATE,
    PERMISSIONS.PURCHASE_VIEW,
    PERMISSIONS.PURCHASE_MANAGE,
    PERMISSIONS.CUSTOMER_VIEW,
    PERMISSIONS.CUSTOMER_MANAGE,
    PERMISSIONS.SUPPLIER_VIEW,
    PERMISSIONS.SUPPLIER_MANAGE,
    PERMISSIONS.ACCOUNTING_VIEW,
    PERMISSIONS.REPORT_VIEW,
  ],
  [ROLES.ACCOUNTANT]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.ACCOUNTING_VIEW,
    PERMISSIONS.ACCOUNTING_MANAGE,
    PERMISSIONS.CUSTOMER_VIEW,
    PERMISSIONS.SUPPLIER_VIEW,
    PERMISSIONS.REPORT_VIEW,
  ],
  [ROLES.WAREHOUSE_MANAGER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.PRODUCT_VIEW,
    PERMISSIONS.INVENTORY_VIEW,
    PERMISSIONS.INVENTORY_MANAGE,
    PERMISSIONS.PURCHASE_VIEW,
    PERMISSIONS.SUPPLIER_VIEW,
  ],
  [ROLES.CASHIER]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.POS_OPERATE,
    PERMISSIONS.SALES_VIEW,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.CUSTOMER_VIEW,
  ],
  [ROLES.SALES_STAFF]: [
    PERMISSIONS.DASHBOARD_VIEW,
    PERMISSIONS.SALES_VIEW,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.CUSTOMER_VIEW,
    PERMISSIONS.PRODUCT_VIEW,
  ],
};

/** Every known permission code (used to expand the Owner's wildcard grant). */
export const ALL_PERMISSIONS: Permission[] = Object.values(PERMISSIONS);

/** Resolve a role to its concrete permission list, expanding the "*" wildcard. */
export function getRolePermissions(role: Role): Permission[] {
  const grants = ROLE_PERMISSIONS[role];
  if (grants[0] === "*") return [...ALL_PERMISSIONS];
  return grants as Permission[];
}

/** Whether a set of granted permissions satisfies a required permission. */
export function hasPermission(
  granted: readonly Permission[],
  required: Permission | undefined
): boolean {
  if (!required) return true;
  return granted.includes(required);
}
