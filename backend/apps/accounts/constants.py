"""
Roles and permissions — the authoritative RBAC matrix.

This mirrors `frontend/src/constants/roles.ts`, but **this file is the security
boundary**: the frontend copy only decides which menu items to draw. If the two
ever disagree, this one wins and the request is refused.
"""

from __future__ import annotations

from django.db import models


class Role(models.TextChoices):
    """Staff roles. Values are stored in the database — never renumber them."""

    OWNER = "owner", "Owner"
    MANAGER = "manager", "Manager"
    ACCOUNTANT = "accountant", "Accountant"
    WAREHOUSE_MANAGER = "warehouse_manager", "Warehouse Manager"
    CASHIER = "cashier", "Cashier"
    SALES_STAFF = "sales_staff", "Sales Staff"


class Permission(models.TextChoices):
    """
    Fine-grained permission codes, `<resource>.<action>`.

    Kept as a TextChoices so they can be surfaced in the API and admin without a
    parallel list.
    """

    DASHBOARD_VIEW = "dashboard.view", "View dashboard"

    PRODUCT_VIEW = "product.view", "View products"
    PRODUCT_MANAGE = "product.manage", "Manage products"

    INVENTORY_VIEW = "inventory.view", "View inventory"
    INVENTORY_MANAGE = "inventory.manage", "Manage inventory"

    SALES_VIEW = "sales.view", "View sales"
    SALES_CREATE = "sales.create", "Create sales"
    POS_OPERATE = "pos.operate", "Operate POS"

    PURCHASE_VIEW = "purchase.view", "View purchases"
    PURCHASE_MANAGE = "purchase.manage", "Manage purchases"

    CUSTOMER_VIEW = "customer.view", "View customers"
    CUSTOMER_MANAGE = "customer.manage", "Manage customers"

    SUPPLIER_VIEW = "supplier.view", "View suppliers"
    SUPPLIER_MANAGE = "supplier.manage", "Manage suppliers"

    ACCOUNTING_VIEW = "accounting.view", "View accounting"
    ACCOUNTING_MANAGE = "accounting.manage", "Manage accounting"

    REPORT_VIEW = "report.view", "View reports"

    USER_MANAGE = "user.manage", "Manage users"
    SETTINGS_VIEW = "settings.view", "View settings"
    SETTINGS_MANAGE = "settings.manage", "Manage settings"


#: Permissions granted to each role. The Owner is granted everything implicitly
#: (see `get_role_permissions`) so a newly added permission is never accidentally
#: withheld from the account that must always be able to fix things.
ROLE_PERMISSIONS: dict[str, tuple[str, ...]] = {
    Role.MANAGER: (
        Permission.DASHBOARD_VIEW,
        Permission.PRODUCT_VIEW,
        Permission.PRODUCT_MANAGE,
        Permission.INVENTORY_VIEW,
        Permission.INVENTORY_MANAGE,
        Permission.SALES_VIEW,
        Permission.SALES_CREATE,
        Permission.POS_OPERATE,
        Permission.PURCHASE_VIEW,
        Permission.PURCHASE_MANAGE,
        Permission.CUSTOMER_VIEW,
        Permission.CUSTOMER_MANAGE,
        Permission.SUPPLIER_VIEW,
        Permission.SUPPLIER_MANAGE,
        Permission.ACCOUNTING_VIEW,
        Permission.REPORT_VIEW,
    ),
    Role.ACCOUNTANT: (
        Permission.DASHBOARD_VIEW,
        Permission.ACCOUNTING_VIEW,
        Permission.ACCOUNTING_MANAGE,
        Permission.CUSTOMER_VIEW,
        Permission.SUPPLIER_VIEW,
        Permission.REPORT_VIEW,
    ),
    Role.WAREHOUSE_MANAGER: (
        Permission.DASHBOARD_VIEW,
        Permission.PRODUCT_VIEW,
        Permission.INVENTORY_VIEW,
        Permission.INVENTORY_MANAGE,
        Permission.PURCHASE_VIEW,
        Permission.SUPPLIER_VIEW,
    ),
    Role.CASHIER: (
        Permission.DASHBOARD_VIEW,
        Permission.POS_OPERATE,
        Permission.SALES_VIEW,
        Permission.SALES_CREATE,
        Permission.CUSTOMER_VIEW,
    ),
    Role.SALES_STAFF: (
        Permission.DASHBOARD_VIEW,
        Permission.SALES_VIEW,
        Permission.SALES_CREATE,
        Permission.CUSTOMER_VIEW,
        Permission.PRODUCT_VIEW,
    ),
}


def get_role_permissions(role: str) -> list[str]:
    """Concrete permission list for a role. The Owner receives every permission."""
    if role == Role.OWNER:
        return [p.value for p in Permission]
    return list(ROLE_PERMISSIONS.get(role, ()))


def role_has_permission(role: str, permission: str) -> bool:
    """Whether `role` carries `permission`. The single check used by the API."""
    if role == Role.OWNER:
        return True
    return permission in ROLE_PERMISSIONS.get(role, ())
