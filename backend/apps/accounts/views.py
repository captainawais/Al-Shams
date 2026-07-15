"""Authentication and user-management endpoints."""

from __future__ import annotations

from django.conf import settings
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts import services
from apps.accounts.constants import Permission, Role, get_role_permissions
from apps.accounts.models import User
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    ResetPasswordSerializer,
    UserSerializer,
    UserWriteSerializer,
)
from apps.core.permissions import HasPermission


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request: Request) -> Response:
    """POST /auth/login/ — exchange credentials for a JWT pair + profile."""
    serializer = LoginSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    return Response(serializer.to_representation(serializer.validated_data), status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_view(request: Request) -> Response:
    """
    POST /auth/logout/ — blacklist the refresh token.

    Without this the refresh token would remain valid until it expired, so a
    "sign out" on a shared counter machine would not actually end the session.
    """
    refresh = request.data.get("refresh")
    if not refresh:
        return Response({"detail": "A refresh token is required.", "code": "missing_token"},
                        status=status.HTTP_400_BAD_REQUEST)
    try:
        RefreshToken(refresh).blacklist()
    except TokenError:
        # Already expired or blacklisted — the desired end state either way.
        pass
    return Response(status=status.HTTP_205_RESET_CONTENT)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request: Request) -> Response:
    """GET /auth/me/ — the signed-in user's profile; restores the session."""
    return Response(UserSerializer(request.user, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([AllowAny])
def forgot_password_view(request: Request) -> Response:
    """
    POST /auth/password/forgot/ — email a reset link.

    Always 202, even for an unknown address, so the endpoint cannot be used to
    discover which emails have accounts.
    """
    serializer = ForgotPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    reset_base = getattr(settings, "FRONTEND_RESET_URL", "http://localhost:5173/reset-password")
    services.request_password_reset(serializer.validated_data["email"], reset_base)

    return Response(
        {"detail": "If that email is registered, a reset link is on its way."},
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def reset_password_view(request: Request) -> Response:
    """POST /auth/password/reset/ — set a new password using a reset token."""
    serializer = ResetPasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    services.reset_password(serializer.validated_data["token"], serializer.validated_data["password"])
    return Response({"detail": "Your password has been updated."}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_password_view(request: Request) -> Response:
    """POST /auth/password/change/ — change your own password."""
    serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response({"detail": "Your password has been updated."}, status=status.HTTP_200_OK)


class UserViewSet(viewsets.ModelViewSet):
    """
    /users/ — staff account management. Requires the USER_MANAGE permission.
    """

    queryset = User.objects.all()
    permission_classes = [HasPermission]
    required_permission = Permission.USER_MANAGE

    filterset_fields = ["role", "is_active"]
    search_fields = ["full_name", "username", "email", "phone"]
    ordering_fields = ["full_name", "created_at", "last_login"]
    ordering = ["full_name"]

    def get_serializer_class(self):
        # Reads expose derived permissions; writes accept a password.
        return UserSerializer if self.action in ("list", "retrieve") else UserWriteSerializer

    def perform_destroy(self, instance: User) -> None:
        """
        Deactivate rather than delete.

        A user is referenced by every invoice they raised; removing the row
        would orphan that history. Deactivating also blocks sign-in immediately.
        """
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def roles_view(_request: Request) -> Response:
    """
    GET /roles/ — the RBAC matrix with live user counts.

    Read-only: the matrix is defined in code so it is versioned and reviewable,
    rather than editable at runtime by whoever holds the admin password.
    """
    descriptions = {
        Role.OWNER: "Full, unrestricted access to every module and setting.",
        Role.MANAGER: "Runs day-to-day operations: catalog, stock, trade, and parties.",
        Role.ACCOUNTANT: "Financial records, ledgers, and reporting.",
        Role.WAREHOUSE_MANAGER: "Stock levels, adjustments, and incoming goods.",
        Role.CASHIER: "Operates the POS and records sales.",
        Role.SALES_STAFF: "Creates sales and views customers and products.",
    }

    # One grouped query instead of a count per role.
    from django.db.models import Count

    counts = dict(
        User.objects.filter(is_active=True)
        .values_list("role")
        .annotate(total=Count("id"))
    )

    return Response([
        {
            "role": role.value,
            "label": role.label,
            "description": descriptions[role],
            "permissions": get_role_permissions(role.value),
            "user_count": counts.get(role.value, 0),
            "is_system": True,
        }
        for role in Role
    ])


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def permissions_view(_request: Request) -> Response:
    """GET /permissions/ — every permission code with a human label."""
    return Response([{"code": p.value, "label": p.label} for p in Permission])
