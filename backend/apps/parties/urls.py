"""Parties routes — paths match the frontend's endpoint registry."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.parties import views

router = DefaultRouter()
router.register("customers", views.CustomerViewSet, basename="customer")
router.register("suppliers", views.SupplierViewSet, basename="supplier")

urlpatterns = [path("", include(router.urls))]
