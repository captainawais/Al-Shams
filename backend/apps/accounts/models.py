"""User accounts and roles."""

from __future__ import annotations

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone

from apps.accounts.constants import Role, get_role_permissions, role_has_permission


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
