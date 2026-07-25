"""Catalog endpoints."""

from __future__ import annotations

from django.db.models import Count, F, Q, Sum
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.filters import OrderingFilter

from apps.accounts.constants import Permission
from apps.activity.constants import ACTION_DELETE
from apps.activity.services import record_activity
from apps.catalog.models import Brand, Category, Product, ProductUnitConversion, Unit
from apps.catalog.serializers import (
    BrandSerializer,
    CategorySerializer,
    ProductSerializer,
    ProductUnitConversionSerializer,
    UnitSerializer,
)
from apps.core.permissions import HasReadWritePermission
from apps.core.search import LexiconSearchFilter
from apps.inventory.queries import min_stock_canonical


def _log_soft_delete(request, instance) -> None:
    """Shared `perform_destroy` logging — soft-delete bypasses the serializer's
    `AuditableModelMixin.update()`, so this is its own explicit call site."""
    record_activity(
        user=request.user,
        action=ACTION_DELETE,
        resource=type(instance).__name__,
        resource_id=instance.pk,
        description=f"Deleted {type(instance).__name__} {instance}",
        request=request,
    )


class CategoryViewSet(viewsets.ModelViewSet):
    """/categories/ — product categories."""

    serializer_class = CategorySerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    # Lexicon-aware search so "chawal" also finds a category named "Rice".
    filter_backends = [DjangoFilterBackend, LexiconSearchFilter, OrderingFilter]
    filterset_fields = ["parent"]
    search_fields = ["name", "name_ur", "aliases", "description"]
    ordering_fields = ["name", "sort_order", "created_at"]
    ordering = ["sort_order", "name"]

    def get_queryset(self):
        # Annotate the count so the list costs one query, not one per row;
        # select_related avoids a query per row for parent_name.
        return Category.objects.select_related("parent").annotate(
            product_count=Count("products", filter=Q(products__is_active=True))
        )

    def perform_destroy(self, instance):
        _log_soft_delete(self.request, instance)
        instance.delete()


class BrandViewSet(viewsets.ModelViewSet):
    """/brands/ — product brands."""

    serializer_class = BrandSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    filter_backends = [DjangoFilterBackend, LexiconSearchFilter, OrderingFilter]
    search_fields = ["name", "name_ur", "aliases", "description"]
    ordering_fields = ["name", "sort_order", "created_at"]
    ordering = ["sort_order", "name"]

    def get_queryset(self):
        return Brand.objects.annotate(
            product_count=Count("products", filter=Q(products__is_active=True))
        )

    def perform_destroy(self, instance):
        _log_soft_delete(self.request, instance)
        instance.delete()


class ProductUnitConversionViewSet(viewsets.ModelViewSet):
    """/product-unit-conversions/ — optional alternate selling units, filterable by `?product=`."""

    serializer_class = ProductUnitConversionSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    filterset_fields = ["product"]

    def get_queryset(self):
        return ProductUnitConversion.objects.select_related("product")


class UnitViewSet(viewsets.ModelViewSet):
    """/units/ — units of measure."""

    queryset = Unit.objects.all()
    serializer_class = UnitSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    search_fields = ["name", "short_code"]
    ordering_fields = ["name"]
    ordering = ["name"]


class ProductViewSet(viewsets.ModelViewSet):
    """
    /products/ — the catalog.

    Supports `?search=`, `?category=`, and `?status=` to match the frontend's
    product filters.
    """

    serializer_class = ProductSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    filter_backends = [DjangoFilterBackend, LexiconSearchFilter, OrderingFilter]
    filterset_fields = ["category", "brand", "supplier", "base_unit"]
    search_fields = ["name", "name_ur", "sku", "barcode", "aliases", "category__name", "brand__name"]
    ordering_fields = ["name", "sku", "retail_price", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        # select_related avoids a query per row for category/brand/supplier
        # names; the stock annotation avoids one per row for the quantity.
        queryset = Product.objects.select_related("category", "brand", "supplier").annotate(
            total_stock=Sum("stock_entries__quantity"),
            # min_stock is entered in base units (bags) but stock is canonical
            # (kg), so it must be converted before any comparison.
            threshold=min_stock_canonical(),
        )

        # `status` is derived, so it cannot be a plain filterset field — it is
        # translated into a comparison against each product's own threshold.
        status = self.request.query_params.get("status")
        if status == "out_of_stock":
            queryset = queryset.filter(Q(total_stock__lte=0) | Q(total_stock__isnull=True))
        elif status == "low_stock":
            queryset = queryset.filter(total_stock__gt=0, total_stock__lte=F("threshold"))
        elif status == "in_stock":
            queryset = queryset.filter(total_stock__gt=F("threshold"))

        return queryset

    def perform_destroy(self, instance):
        _log_soft_delete(self.request, instance)
        instance.delete()
