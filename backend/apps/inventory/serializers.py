"""Inventory serializers."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.catalog.models import Product
from apps.core.mixins import AuditableModelMixin
from apps.inventory.models import AdjustmentReason, Stock, StockMovement, Warehouse


class WarehouseSerializer(AuditableModelMixin, serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, default=0)
    stock_value = serializers.DecimalField(
        max_digits=14, decimal_places=2, read_only=True, default=Decimal("0")
    )

    class Meta:
        model = Warehouse
        fields = (
            "id", "name", "code", "address", "city", "is_default",
            "product_count", "stock_value", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "product_count", "stock_value", "created_at", "updated_at")


class StockSerializer(serializers.ModelSerializer):
    """
    A stock position. Every quantity-derived field is computed by the model, so
    the bag/loose split can never disagree with the stored quantity.
    """

    product_id = serializers.IntegerField(source="product.id", read_only=True)
    sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    warehouse_id = serializers.IntegerField(source="warehouse.id", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    base_unit = serializers.CharField(source="product.base_unit", read_only=True)
    bag_weight_kg = serializers.DecimalField(
        source="product.bag_weight_kg", max_digits=14, decimal_places=3, read_only=True
    )
    min_stock = serializers.DecimalField(
        source="product.min_stock", max_digits=14, decimal_places=3, read_only=True
    )

    # The bag / loose-kg / loose-gram split is derived by the model from the
    # single canonical quantity, so these can never disagree with it.
    bags = serializers.IntegerField(read_only=True)
    loose_kg = serializers.IntegerField(read_only=True)
    loose_grams = serializers.IntegerField(read_only=True)
    total_grams = serializers.IntegerField(read_only=True)
    is_weight_based = serializers.BooleanField(read_only=True)
    status = serializers.CharField(read_only=True)
    stock_value = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)

    class Meta:
        model = Stock
        fields = (
            "id", "product_id", "sku", "product_name",
            "warehouse_id", "warehouse_name",
            "base_unit", "bag_weight_kg", "is_weight_based",
            "bags", "loose_kg", "loose_grams", "total_grams",
            "quantity", "min_stock", "status", "stock_value", "last_movement_at",
        )


class StockMovementSerializer(serializers.ModelSerializer):
    """Read-only movement record — the inventory audit trail."""

    product_id = serializers.IntegerField(source="product.id", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    sku = serializers.CharField(source="product.sku", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    performed_by = serializers.CharField(source="performed_by.full_name", read_only=True, default="System")
    type = serializers.CharField(source="movement_type", read_only=True)
    date = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = StockMovement
        fields = (
            "id", "date", "product_id", "product_name", "sku", "warehouse_name",
            "type", "quantity", "unit", "balance_after", "reference", "note", "performed_by",
        )


class StockAdjustmentSerializer(serializers.Serializer):
    """
    Write-only payload for a manual stock correction.

    Deliberately a plain Serializer, not a ModelSerializer: an adjustment is a
    *command*, not a row. The resulting StockMovement is produced by the service
    layer, which owns the locking and conversion.
    """

    product_id = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), source="product")
    warehouse_id = serializers.PrimaryKeyRelatedField(
        queryset=Warehouse.objects.all(), source="warehouse", required=False, allow_null=True
    )
    quantity = serializers.DecimalField(max_digits=14, decimal_places=3)
    unit = serializers.CharField()
    reason = serializers.ChoiceField(choices=AdjustmentReason.choices)
    note = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_quantity(self, value: Decimal) -> Decimal:
        if value == 0:
            raise serializers.ValidationError("Quantity cannot be zero — nothing would change.")
        return value
