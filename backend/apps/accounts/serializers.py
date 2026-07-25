"""Serializers for authentication and user management."""

from __future__ import annotations

import math

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils import timezone
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import OTPPurpose, User
from apps.accounts.services import issue_otp, verify_otp


class UserSerializer(serializers.ModelSerializer):
    """
    Read representation of a user. Matches the frontend's `AuthUser` type.

    `permissions` is derived from the role rather than stored, so it can never
    drift out of step with the matrix the API actually enforces.
    """

    permissions = serializers.ListField(child=serializers.CharField(), read_only=True)
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "full_name",
            "phone",
            "role",
            "permissions",
            "avatar_url",
            "is_active",
            "last_login",
        )
        read_only_fields = ("id", "permissions", "last_login")

    def get_avatar_url(self, obj: User) -> str | None:
        if not obj.avatar:
            return None
        request = self.context.get("request")
        url = obj.avatar.url
        return request.build_absolute_uri(url) if request else url


class LoginSerializer(serializers.Serializer):
    """
    Credential check for POST /auth/login/.

    Accepts a username *or* an email in one field, because shop staff do not
    reliably remember which they registered with.
    """

    username = serializers.CharField(write_only=True)
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    def validate(self, attrs: dict) -> dict:
        identifier = attrs["username"].strip()
        password = attrs["password"]

        # Resolve an email to its username before authenticating.
        if "@" in identifier:
            match = User.objects.filter(email__iexact=identifier).first()
            if match:
                identifier = match.username

        # Resolved separately from `authenticate()` below: Django's helper only
        # says "these credentials didn't work", never which user was involved,
        # so lockout tracking needs its own lookup by username.
        target_user = User.objects.filter(username=identifier).first()

        if target_user and target_user.is_locked_out:
            raise serializers.ValidationError(
                {"non_field_errors": [self._lockout_message(target_user)]},
                code="account_locked",
            )

        user = authenticate(
            request=self.context.get("request"),
            username=identifier,
            password=password,
        )

        if user is None:
            if target_user:
                target_user.register_failed_login()
                if target_user.is_locked_out:
                    raise serializers.ValidationError(
                        {"non_field_errors": [self._lockout_message(target_user)]},
                        code="account_locked",
                    )
            # Deliberately identical for "no such user" and "wrong password":
            # a distinct message would let an attacker enumerate accounts.
            raise serializers.ValidationError(
                {"non_field_errors": ["Invalid username or password."]},
                code="invalid_credentials",
            )

        if not user.is_active:
            raise serializers.ValidationError(
                {"non_field_errors": ["This account has been deactivated. Contact your manager."]},
                code="account_disabled",
            )

        user.register_successful_login()
        attrs["user"] = user
        return attrs

    @staticmethod
    def _lockout_message(user: User) -> str:
        remaining = user.locked_until - timezone.now()
        minutes = max(1, math.ceil(remaining.total_seconds() / 60))
        plural = "s" if minutes != 1 else ""
        return f"Too many failed attempts. Try again in {minutes} minute{plural}."

    def to_representation(self, instance: dict) -> dict:
        """Issue the SimpleJWT pair plus the resolved profile."""
        user: User = instance["user"]
        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSerializer(user, context=self.context).data,
        }


class UserWriteSerializer(serializers.ModelSerializer):
    """
    Create/update a staff account.

    `password` is write-only and optional on update — omitting it leaves the
    existing password untouched, which is what the frontend's edit form expects.
    """

    password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        style={"input_type": "password"},
    )

    class Meta:
        model = User
        fields = ("id", "username", "email", "full_name", "phone", "role", "password", "is_active")
        read_only_fields = ("id",)

    def validate_password(self, value: str) -> str:
        if not value:
            return value
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def validate(self, attrs: dict) -> dict:
        # A password is mandatory when creating; optional when editing.
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": ["A password is required for a new user."]})
        return attrs

    def create(self, validated_data: dict) -> User:
        password = validated_data.pop("password")
        return User.objects.create_user(password=password, **validated_data)

    def update(self, instance: User, validated_data: dict) -> User:
        password = validated_data.pop("password", None)
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class ChangePasswordSerializer(serializers.Serializer):
    """Password change for the signed-in user."""

    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Your current password is incorrect.")
        return value

    def validate_new_password(self, value: str) -> str:
        try:
            validate_password(value, self.context["request"].user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value

    def save(self, **kwargs) -> User:
        user = self.context["request"].user
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        return user


class ForgotPasswordSerializer(serializers.Serializer):
    """Request a reset link."""

    email = serializers.EmailField()


class ForgotUsernameSerializer(serializers.Serializer):
    """Request a username reminder."""

    email = serializers.EmailField()


class RequestEmailChangeOtpSerializer(serializers.Serializer):
    """Write-only payload for /accounts/me/email/request-otp/ — verifies the *new* address."""

    new_email = serializers.EmailField()

    def validate_new_email(self, value: str) -> str:
        user = self.context["request"].user
        if User.objects.exclude(pk=user.pk).filter(email__iexact=value).exists():
            raise serializers.ValidationError("Another account already uses that email address.")
        return value

    def save(self, **kwargs) -> None:
        from apps.company.models import Company

        issue_otp(
            self.validated_data["new_email"],
            OTPPurpose.EMAIL_CHANGE,
            business_name=Company.get_instance().name or None,
        )


class ChangeEmailSerializer(serializers.Serializer):
    """
    Change the signed-in user's email.

    Requires the current password (proves it's really them) plus a code
    already sent to the *new* address via `RequestEmailChangeOtpSerializer`
    (proves they control it) — both checks the spec calls for before an
    account's recovery email can be replaced.
    """

    current_password = serializers.CharField(write_only=True)
    new_email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, write_only=True)

    def validate_current_password(self, value: str) -> str:
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Your current password is incorrect.")
        return value

    def validate(self, attrs: dict) -> dict:
        from apps.core.exceptions import BusinessRuleError

        try:
            verify_otp(attrs["new_email"], OTPPurpose.EMAIL_CHANGE, attrs["otp_code"])
        except BusinessRuleError as exc:
            raise serializers.ValidationError({"otp_code": [exc.message]}) from exc
        return attrs

    def save(self, **kwargs) -> User:
        user = self.context["request"].user
        user.email = self.validated_data["new_email"]
        user.save(update_fields=["email", "updated_at"])
        return user


class ResetPasswordSerializer(serializers.Serializer):
    """Complete a reset using the emailed token."""

    token = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate_password(self, value: str) -> str:
        try:
            validate_password(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(list(exc.messages)) from exc
        return value
