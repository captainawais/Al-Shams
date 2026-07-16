"""Purchases URL configuration."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.purchases import views

router = DefaultRouter()
router.register("purchases/orders", views.PurchaseViewSet, basename="purchase")
router.register("purchases/returns", views.PurchaseReturnViewSet, basename="purchase-return")

urlpatterns = [path("", include(router.urls))]
