"""Reusable ViewSet/serializer mixins."""

from __future__ import annotations

from apps.core.middleware import get_current_user


class AuditableModelMixin:
    """
    Stamps `created_by` / `updated_by` on write.

    Applied at the serializer layer rather than in every view, so no endpoint can
    forget it. The user comes from the request context when available and falls
    back to the middleware's context variable (Celery tasks, management
    commands).
    """

    def create(self, validated_data: dict):
        user = self._acting_user()
        if user is not None:
            validated_data.setdefault("created_by", user)
            validated_data.setdefault("updated_by", user)
        return super().create(validated_data)  # type: ignore[misc]

    def update(self, instance, validated_data: dict):
        user = self._acting_user()
        if user is not None:
            validated_data["updated_by"] = user
        return super().update(instance, validated_data)  # type: ignore[misc]

    def _acting_user(self):
        request = self.context.get("request") if hasattr(self, "context") else None
        user = getattr(request, "user", None)
        if user is not None and user.is_authenticated:
            return user
        return get_current_user()
