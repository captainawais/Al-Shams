"""Inventory routes — paths match the frontend's endpoint registry."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.inventory import views

router = DefaultRouter()
router.register("inventory/warehouses", views.WarehouseViewSet, basename="warehouse")
router.register("inventory/stock", views.StockViewSet, basename="stock")
router.register("inventory/movements", views.StockMovementViewSet, basename="stock-movement")
router.register("inventory/adjustments", views.StockAdjustmentView, basename="stock-adjustment")

urlpatterns = [path("", include(router.urls))]
