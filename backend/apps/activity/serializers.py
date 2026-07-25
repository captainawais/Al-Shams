"""Activity serializers."""

from __future__ import annotations

from rest_framework import serializers

from apps.activity.models import ActivityLog, Notification


class NotificationSerializer(serializers.ModelSerializer):
    """Notification serializer."""

    user_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = Notification
        fields = ("id", "type", "title", "message", "read", "user_name", "created_at")
        read_only_fields = ("created_at",)


class ActivityLogSerializer(serializers.ModelSerializer):
    """
    Activity log serializer.

    `actor`/`module` are the frontend's field names (`features/activity/types.ts`
    ::ActivityLog) — aliased here from the model's `user`/`resource` rather than
    renaming the columns themselves, since the model names read naturally from
    the backend/audit side (`resource` = "what was affected", `user` = the FK).
    """

    actor = serializers.CharField(source="user.full_name", read_only=True, default="System")
    module = serializers.CharField(source="resource", read_only=True)

    class Meta:
        model = ActivityLog
        fields = (
            "id", "action", "module", "resource_id", "description", "actor", "ip_address", "created_at"
        )
        read_only_fields = ("created_at",)
