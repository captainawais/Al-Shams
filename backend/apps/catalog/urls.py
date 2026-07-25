"""Catalog routes — paths match the frontend's endpoint registry."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.catalog import views

router = DefaultRouter()
router.register("products", views.ProductViewSet, basename="product")
router.register("categories", views.CategoryViewSet, basename="category")
router.register("brands", views.BrandViewSet, basename="brand")
router.register("units", views.UnitViewSet, basename="unit")
router.register(
    "product-unit-conversions", views.ProductUnitConversionViewSet, basename="product-unit-conversion"
)

urlpatterns = [path("", include(router.urls))]
