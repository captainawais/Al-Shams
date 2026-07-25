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
    ChangeEmailSerializer,
    ChangePasswordSerializer,
    ForgotPasswordSerializer,
    ForgotUsernameSerializer,
    LoginSerializer,
    RequestEmailChangeOtpSerializer,
    ResetPasswordSerializer,
    UserSerializer,
    UserWriteSerializer,
)
from apps.activity.constants import ACTION_CREATE, ACTION_DELETE, ACTION_LOGIN, ACTION_LOGOUT, ACTION_UPDATE
from apps.activity.services import record_activity
from apps.core.permissions import HasPermission


@api_view(["POST"])
@permission_classes([AllowAny])
def login_view(request: Request) -> Response:
    """POST /auth/login/ — exchange credentials for a JWT pair + profile."""
    serializer = LoginSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    record_activity(
        user=data["user"], action=ACTION_LOGIN, resource="User",
        resource_id=data["user"].id, description=f"{data['user'].username} signed in", request=request,
    )
    return Response(serializer.to_representation(data), status=status.HTTP_200_OK)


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
    record_activity(
        user=request.user, action=ACTION_LOGOUT, resource="User",
        resource_id=request.user.id, description=f"{request.user.username} signed out", request=request,
    )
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


@api_view(["POST"])
@permission_classes([AllowAny])
def forgot_username_view(request: Request) -> Response:
    """
    POST /auth/username/forgot/ — email a username reminder.

    Always 202, even for an unknown address — same enumeration-safe shape as
    the password-reset request.
    """
    serializer = ForgotUsernameSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    services.request_username_reminder(serializer.validated_data["email"])
    return Response(
        {"detail": "If that email is registered, its username is on its way."},
        status=status.HTTP_202_ACCEPTED,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def request_email_change_otp_view(request: Request) -> Response:
    """POST /accounts/me/email/request-otp/ — verify you control the *new* address."""
    serializer = RequestEmailChangeOtpSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response({"status": "sent"})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def change_email_view(request: Request) -> Response:
    """POST /accounts/me/email/ — change your own email (password + new-address OTP required)."""
    serializer = ChangeEmailSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    record_activity(
        user=user, action=ACTION_UPDATE, resource="User",
        resource_id=user.id, description="Changed account email", request=request,
    )
    return Response(UserSerializer(user, context={"request": request}).data)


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

    def perform_create(self, serializer) -> None:
        instance = serializer.save()
        record_activity(
            user=self.request.user, action=ACTION_CREATE, resource="User",
            resource_id=instance.id, description=f"Created user {instance.username}", request=self.request,
        )

    def perform_update(self, serializer) -> None:
        instance = serializer.save()
        record_activity(
            user=self.request.user, action=ACTION_UPDATE, resource="User",
            resource_id=instance.id, description=f"Updated user {instance.username}", request=self.request,
        )

    def perform_destroy(self, instance: User) -> None:
        """
        Deactivate rather than delete.

        A user is referenced by every invoice they raised; removing the row
        would orphan that history. Deactivating also blocks sign-in immediately.
        """
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])
        record_activity(
            user=self.request.user, action=ACTION_DELETE, resource="User",
            resource_id=instance.id, request=self.request,
            description=f"Deactivated user {instance.username}",
        )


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
