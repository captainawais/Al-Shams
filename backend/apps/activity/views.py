"""Activity endpoints — notifications and logs."""

from __future__ import annotations

from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.filters import SearchFilter
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.activity.models import ActivityLog, Notification
from apps.activity.serializers import ActivityLogSerializer, NotificationSerializer
from apps.core.permissions import HasPermission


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
    """/activity-logs/ — read-only, append-only activity feed."""

    queryset = ActivityLog.objects.all()
    serializer_class = ActivityLogSerializer
    permission_classes = [HasPermission]
    required_permission = Permission.USER_MANAGE

    filter_backends = [SearchFilter]
    search_fields = ["description", "action", "resource", "user__full_name"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = ActivityLog.objects.select_related("user").order_by("-created_at")

        user_id = self.request.query_params.get("user_id")
        if user_id:
            queryset = queryset.filter(user_id=user_id)

        # Aliased as `module` on the wire (see ActivityLogSerializer); the
        # underlying column is `resource`.
        module = self.request.query_params.get("module")
        if module:
            queryset = queryset.filter(resource=module)

        return queryset
