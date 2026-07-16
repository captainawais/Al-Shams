"""Activity URL configuration."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.activity import views

router = DefaultRouter()
router.register("notifications", views.NotificationViewSet, basename="notification")
router.register("activity-logs", views.ActivityLogViewSet, basename="activity-log")

urlpatterns = [path("", include(router.urls))]
