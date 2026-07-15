"""Inventory endpoints."""

from __future__ import annotations

from django.db.models import Count, F, Q, Sum
from rest_framework import mixins, status, viewsets
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission, HasReadWritePermission
from apps.inventory import services
from apps.inventory.models import Stock, StockMovement, Warehouse
from apps.inventory.queries import min_stock_canonical
from apps.inventory.serializers import (
    StockAdjustmentSerializer,
    StockMovementSerializer,
    StockSerializer,
    WarehouseSerializer,
)


class WarehouseViewSet(viewsets.ModelViewSet):
    """/inventory/warehouses/ — storage locations."""

    serializer_class = WarehouseSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.INVENTORY_VIEW
    write_permission = Permission.INVENTORY_MANAGE

    search_fields = ["name", "code", "city"]
    ordering_fields = ["name", "code"]
    ordering = ["name"]

    def get_queryset(self):
        return Warehouse.objects.annotate(
            product_count=Count("stock_entries", filter=Q(stock_entries__quantity__gt=0)),
            stock_value=Sum(F("stock_entries__quantity") * F("stock_entries__product__purchase_price")),
        )


class StockViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    /inventory/stock/ — read-only stock positions.

    List-only by design: stock is never edited directly. It changes exclusively
    through a movement, which is what keeps the audit trail complete.
    """

    serializer_class = StockSerializer
    permission_classes = [HasPermission]
    required_permission = Permission.INVENTORY_VIEW

    filterset_fields = ["warehouse", "product"]
    search_fields = ["product__name", "product__sku"]
    ordering_fields = ["quantity", "product__name"]
    ordering = ["product__name"]

    def get_queryset(self):
        # `threshold` converts min_stock into the canonical unit; comparing
        # against the raw column would misreport status (see queries.py).
        queryset = Stock.objects.select_related("product", "warehouse").annotate(
            threshold=min_stock_canonical("product__")
        )

        # Status is derived per product's own threshold, so it is applied here
        # rather than as a filterset field.
        stock_status = self.request.query_params.get("status")
        if stock_status == "out_of_stock":
            queryset = queryset.filter(quantity__lte=0)
        elif stock_status == "low_stock":
            queryset = queryset.filter(quantity__gt=0, quantity__lte=F("threshold"))
        elif stock_status == "in_stock":
            queryset = queryset.filter(quantity__gt=F("threshold"))

        return queryset


class StockMovementViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    /inventory/movements/ — the append-only stock audit trail.

    Read-only: movements are facts about what happened and must never be edited
    or deleted, or the trail stops being trustworthy.
    """

    serializer_class = StockMovementSerializer
    permission_classes = [HasPermission]
    required_permission = Permission.INVENTORY_VIEW

    filterset_fields = {
        "product": ["exact"],
        "warehouse": ["exact"],
        "movement_type": ["exact"],
        "created_at": ["gte", "lte"],
    }
    search_fields = ["product__name", "product__sku", "reference"]
    ordering = ["-created_at"]

    def get_queryset(self):
        return StockMovement.objects.select_related("product", "warehouse", "performed_by")


class StockAdjustmentView(viewsets.ViewSet):
    """/inventory/adjustments/ — record a manual stock correction."""

    permission_classes = [HasPermission]
    required_permission = Permission.INVENTORY_MANAGE

    def create(self, request: Request) -> Response:
        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # All locking, unit conversion, and validation live in the service.
        movement = services.record_adjustment(
            product=data["product"],
            warehouse=data.get("warehouse") or services.get_default_warehouse(),
            quantity=data["quantity"],
            unit=data["unit"],
            reason=data["reason"],
            note=data.get("note"),
            performed_by=request.user,
        )

        return Response(StockMovementSerializer(movement).data, status=status.HTTP_201_CREATED)
