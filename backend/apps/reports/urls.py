"""Reports URL configuration."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.reports import views

router = DefaultRouter()
router.register("reports", views.ReportsViewSet, basename="report")

urlpatterns = [path("", include(router.urls))]
