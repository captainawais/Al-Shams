"""Activity endpoints — notifications and logs."""

from __future__ import annotations

from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.activity.models import ActivityLog, Notification
from apps.activity.serializers import ActivityLogSerializer, NotificationSerializer


class NotificationViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    """/notifications/ — user notifications."""

    serializer_class = NotificationSerializer
    # Unpaginated: this is a small bell-icon dropdown, not a paginated table —
    # the frontend expects a bare array, not {count, next, previous, results}.
    pagination_class = None

    def get_queryset(self):
        # Users only see their own notifications
        return Notification.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        """Mark a notification as read."""
        notification = self.get_object()
        notification.read = True
        notification.save()
        return Response(NotificationSerializer(notification).data)

    @action(detail=False, methods=["post"])
    def read_all(self, request):
        """Mark all user notifications as read."""
        Notification.objects.filter(user=request.user, read=False).update(read=True)
        return Response({"status": "all notifications marked as read"})


class ActivityLogViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """/activity-logs/ — user activity logs."""

    queryset = ActivityLog.objects.all()
    serializer_class = ActivityLogSerializer

    def get_queryset(self):
        # Filter by user if requested
        user_id = self.request.query_params.get("user_id")
        if user_id:
            return ActivityLog.objects.filter(user_id=user_id).order_by("-created_at")
        return ActivityLog.objects.all().order_by("-created_at")
