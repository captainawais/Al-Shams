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
    """Activity log serializer."""

    user_name = serializers.CharField(source="user.full_name", read_only=True, default="System")

    class Meta:
        model = ActivityLog
        fields = (
            "id", "action", "resource", "resource_id", "description", "user_name", "ip_address", "created_at"
        )
        read_only_fields = ("created_at",)
