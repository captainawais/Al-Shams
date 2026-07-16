"""Dashboard URL configuration."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.dashboard import views

router = DefaultRouter()
router.register("dashboard", views.DashboardViewSet, basename="dashboard")

urlpatterns = [path("", include(router.urls))]
