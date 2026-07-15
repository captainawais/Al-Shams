"""
Role-based access control.

The frontend has the same permission matrix, but that copy only shapes the UI.
**This module is the actual security boundary** — every request is checked here
regardless of what the client believes it is allowed to do.
"""

from __future__ import annotations

from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.constants import Permission, role_has_permission


class HasPermission(BasePermission):
    """
    Grants access when the user's role carries `required_permission`.

    Usage:
        class ProductViewSet(ModelViewSet):
            permission_classes = [HasPermission]
            required_permission = Permission.PRODUCT_MANAGE
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False

        required = getattr(view, "required_permission", None)
        if required is None:
            # Fail closed: a view opting into this class without declaring a
            # permission is a bug, and we must not silently allow everyone.
            return False

        return role_has_permission(user.role, required)


class HasReadWritePermission(BasePermission):
    """
    Two-tier permission: a lighter grant for reads, a stricter one for writes.

    Usage:
        class ProductViewSet(ModelViewSet):
            permission_classes = [HasReadWritePermission]
            read_permission = Permission.PRODUCT_VIEW
            write_permission = Permission.PRODUCT_MANAGE
    """

    message = "You do not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False

        attr = "read_permission" if request.method in SAFE_METHODS else "write_permission"
        required: Permission | None = getattr(view, attr, None)
        if required is None:
            return False

        return role_has_permission(user.role, required)


class IsOwnerOrHasPermission(BasePermission):
    """
    Allows a user to act on their own record, or anyone holding the permission.

    Used for profile endpoints: staff may edit themselves without being granted
    the blanket USER_MANAGE right.
    """

    message = "You may only modify your own record."

    def has_permission(self, request, view) -> bool:
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj) -> bool:
        user = request.user
        required = getattr(view, "required_permission", None)
        if required and role_has_permission(user.role, required):
            return True
        # Fall back to ownership: the object *is* the user, or points at them.
        owner = obj if obj.__class__.__name__ == "User" else getattr(obj, "user", None)
        return owner == user
