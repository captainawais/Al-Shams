"""User accounts and roles."""

from __future__ import annotations

from datetime import timedelta

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.accounts.constants import Role, get_role_permissions, role_has_permission

# Narrow, additive brute-force guard — deliberately separate from the
# fixed-role permission system in accounts/constants.py.
FAILED_LOGIN_LOCKOUT_THRESHOLD = 5
FAILED_LOGIN_LOCKOUT_DURATION = timedelta(minutes=15)


class UserManager(BaseUserManager):
    """Manager for the custom user model (username-based, email required)."""

    use_in_migrations = True

    def _create_user(self, username: str, email: str, password: str | None, **extra):
        if not username:
            raise ValueError("A username is required.")
        if not email:
            raise ValueError("An email address is required.")

        email = self.normalize_email(email)
        user = self.model(username=username, email=email, **extra)
        # set_password hashes; never assign to `password` directly.
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, username: str, email: str, password: str | None = None, **extra):
        extra.setdefault("role", Role.SALES_STAFF)
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(username, email, password, **extra)

    def create_superuser(self, username: str, email: str, password: str | None = None, **extra):
        # A Django superuser is the business Owner: full API access *and* admin.
        extra.setdefault("role", Role.OWNER)
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)

        if extra["is_staff"] is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra["is_superuser"] is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self._create_user(username, email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """
    A staff account.

    Custom rather than Django's default because the ERP role drives every
    authorization decision and must live on the user itself. Note this model
    deliberately does *not* extend core.BaseModel: `is_active` here means "can
    sign in", which is a different concept from soft deletion.
    """

    username = models.CharField(max_length=40, unique=True, db_index=True)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=20, blank=True, null=True)

    role = models.CharField(
        max_length=32,
        choices=Role.choices,
        default=Role.SALES_STAFF,
        db_index=True,
        help_text="Determines which modules and actions this user may access.",
    )

    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)

    is_active = models.BooleanField(
        default=True,
        help_text="Inactive users cannot sign in. Preserves their history.",
    )
    is_staff = models.BooleanField(default=False, help_text="Access to the Django admin site.")

    date_joined = models.DateTimeField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # Failed-login lockout — resets on a successful sign-in.
    failed_login_attempts = models.PositiveIntegerField(default=0)
    locked_until = models.DateTimeField(null=True, blank=True)

    objects = UserManager()

    USERNAME_FIELD = "username"
    REQUIRED_FIELDS = ["email", "full_name"]

    class Meta:
        db_table = "accounts_user"
        ordering = ["full_name"]
        indexes = [models.Index(fields=["role", "is_active"])]

    def __str__(self) -> str:
        return f"{self.full_name} (@{self.username})"

    @property
    def permissions(self) -> list[str]:
        """Effective permission codes — serialised to the frontend on login."""
        return get_role_permissions(self.role)

    def has_erp_permission(self, permission: str) -> bool:
        """
        ERP permission check.

        Named distinctly from Django's `has_perm` to avoid confusion: that one
        governs the admin site, this one governs the REST API.
        """
        return role_has_permission(self.role, permission)

    @property
    def is_locked_out(self) -> bool:
        return bool(self.locked_until and self.locked_until > timezone.now())

    def register_failed_login(self) -> None:
        """Count a failed attempt; lock the account once the threshold is hit."""
        self.failed_login_attempts += 1
        if self.failed_login_attempts >= FAILED_LOGIN_LOCKOUT_THRESHOLD:
            self.locked_until = timezone.now() + FAILED_LOGIN_LOCKOUT_DURATION
            self.failed_login_attempts = 0
        self.save(update_fields=["failed_login_attempts", "locked_until"])

    def register_successful_login(self) -> None:
        """Clear any lockout state — a good password is proof this wasn't an attacker."""
        if self.failed_login_attempts or self.locked_until:
            self.failed_login_attempts = 0
            self.locked_until = None
            self.save(update_fields=["failed_login_attempts", "locked_until"])


class OTPPurpose(models.TextChoices):
    """What a one-time code is being used to verify."""

    SETUP_VERIFY = "setup_verify", "First-run setup email verification"
    EMAIL_CHANGE = "email_change", "Email address change"


class EmailOTP(models.Model):
    """
    A short-lived, single-use verification code sent to an email address.

    Not tied to a `User` — used before an account exists (first-run setup) and
    to verify a *new* address before it replaces an existing one (email
    change), so it stands alone rather than living on `User`.
    """

    email = models.EmailField(db_index=True)
    purpose = models.CharField(max_length=20, choices=OTPPurpose.choices)
    code_hash = models.CharField(max_length=64)
    expires_at = models.DateTimeField()
    attempts = models.PositiveIntegerField(default=0)
    consumed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "accounts_email_otp"
        indexes = [models.Index(fields=["email", "purpose"])]

    def __str__(self) -> str:
        return f"OTP({self.email}, {self.purpose})"
