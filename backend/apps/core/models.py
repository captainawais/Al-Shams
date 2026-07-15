"""
Abstract base models shared by every app.

These give the whole schema a consistent spine: creation/update timestamps, who
touched a row, and soft deletion. Concrete models inherit rather than redeclare
these fields, so an audit column can never be forgotten on a new table.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.utils import timezone


class TimeStampedModel(models.Model):
    """Adds created/updated timestamps, both indexed for reporting queries."""

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SoftDeleteQuerySet(models.QuerySet):
    """QuerySet that understands the `is_active` soft-delete flag."""

    def alive(self) -> SoftDeleteQuerySet:
        return self.filter(is_active=True)

    def dead(self) -> SoftDeleteQuerySet:
        return self.filter(is_active=False)

    def delete(self):
        """Soft-delete in bulk. Use `hard_delete()` to actually remove rows."""
        return self.update(is_active=False, updated_at=timezone.now())

    def hard_delete(self):
        return super().delete()


class SoftDeleteManager(models.Manager):
    """
    Default manager that hides soft-deleted rows.

    Financial records must never truly disappear — an invoice referencing a
    deleted product still has to render years later. Hiding rather than deleting
    keeps history intact while removing the row from day-to-day lists.
    """

    def get_queryset(self) -> SoftDeleteQuerySet:
        return SoftDeleteQuerySet(self.model, using=self._db).filter(is_active=True)


class AllObjectsManager(models.Manager):
    """Escape hatch that includes soft-deleted rows (admin, audit, reports)."""

    def get_queryset(self) -> SoftDeleteQuerySet:
        return SoftDeleteQuerySet(self.model, using=self._db)


class BaseModel(TimeStampedModel):
    """
    The standard base for business entities: timestamps, soft delete, and the
    users who created/updated the row.

    `objects` excludes soft-deleted rows; `all_objects` includes them.
    """

    is_active = models.BooleanField(default=True, db_index=True)

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="%(app_label)s_%(class)s_created",
        editable=False,
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="%(app_label)s_%(class)s_updated",
        editable=False,
    )

    objects = SoftDeleteManager()
    all_objects = AllObjectsManager()

    class Meta:
        abstract = True

    def delete(self, using=None, keep_parents=False):
        """Soft delete. Call `hard_delete()` when a row must really go."""
        self.is_active = False
        self.save(update_fields=["is_active", "updated_at"])

    def hard_delete(self, using=None, keep_parents=False):
        return super().delete(using=using, keep_parents=keep_parents)

    def restore(self) -> None:
        self.is_active = True
        self.save(update_fields=["is_active", "updated_at"])
