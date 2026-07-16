"""Catalog endpoints."""

from __future__ import annotations

from django.db.models import Count, F, Q, Sum
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.filters import OrderingFilter

from apps.accounts.constants import Permission
from apps.catalog.models import Brand, Category, Product, Unit
from apps.catalog.serializers import (
    BrandSerializer,
    CategorySerializer,
    ProductSerializer,
    UnitSerializer,
)
from apps.core.permissions import HasReadWritePermission
from apps.core.search import LexiconSearchFilter
from apps.inventory.queries import min_stock_canonical


class CategoryViewSet(viewsets.ModelViewSet):
    """/categories/ — product categories."""

    serializer_class = CategorySerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    # Lexicon-aware search so "chawal" also finds a category named "Rice".
    filter_backends = [DjangoFilterBackend, LexiconSearchFilter, OrderingFilter]
    search_fields = ["name", "name_ur", "aliases", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        # Annotate the count so the list costs one query, not one per row.
        return Category.objects.annotate(
            product_count=Count("products", filter=Q(products__is_active=True))
        )


class BrandViewSet(viewsets.ModelViewSet):
    """/brands/ — product brands."""

    serializer_class = BrandSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PRODUCT_VIEW
    write_permission = Permission.PRODUCT_MANAGE

    filter_backends = [DjangoFilterBackend, LexiconSearchFilter, OrderingFilter]
    search_fields = ["name", "name_ur", "aliases", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        return Brand.objects.annotate(
            product_count=Count("products", filter=Q(products__is_active=True))
        )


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
    filterset_fields = ["category", "brand", "base_unit"]
    search_fields = ["name", "name_ur", "sku", "aliases", "category__name", "brand__name"]
    ordering_fields = ["name", "sku", "retail_price", "created_at"]
    ordering = ["name"]

    def get_queryset(self):
        # select_related avoids a query per row for category/brand names;
        # the stock annotation avoids one per row for the quantity.
        queryset = Product.objects.select_related("category", "brand").annotate(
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
