"""Catalog serializers. Field names match the frontend's TypeScript types."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers

from apps.catalog.models import Brand, Category, Product, StockStatus, Unit, UnitType
from apps.core.mixins import AuditableModelMixin


class CategorySerializer(AuditableModelMixin, serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = (
            "id", "name", "name_ur", "aliases", "description",
            "product_count", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "product_count", "created_at", "updated_at")


class BrandSerializer(AuditableModelMixin, serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Brand
        fields = (
            "id", "name", "name_ur", "aliases", "description",
            "product_count", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "product_count", "created_at", "updated_at")


class UnitSerializer(AuditableModelMixin, serializers.ModelSerializer):
    class Meta:
        model = Unit
        fields = (
            "id", "name", "short_code", "unit_type", "is_weight",
            "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")


class ProductSerializer(AuditableModelMixin, serializers.ModelSerializer):
    """
    Read/write product.

    `stock` and `status` are aggregated across warehouses and are read-only:
    stock may only change through an inventory movement, never by PATCHing a
    product.
    """

    category_id = serializers.PrimaryKeyRelatedField(
        source="category", queryset=Category.objects.all(), allow_null=True, required=False
    )
    brand_id = serializers.PrimaryKeyRelatedField(
        source="brand", queryset=Brand.objects.all(), allow_null=True, required=False
    )
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)

    stock = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id", "sku", "name", "name_ur", "aliases", "description",
            "category_id", "category_name", "brand_id", "brand_name",
            "base_unit", "bag_weight_kg",
            "purchase_price", "wholesale_price", "retail_price",
            "min_stock", "stock", "status", "image_url",
            "is_active", "created_at", "updated_at",
        )
        read_only_fields = (
            "id", "stock", "status", "category_name", "brand_name",
            "created_at", "updated_at",
        )

    def get_stock(self, obj: Product) -> Decimal:
        """
        Total on-hand across warehouses.

        Uses the annotation added by the ViewSet's queryset when present, so a
        list of 200 products costs one query rather than 200.
        """
        annotated = getattr(obj, "total_stock", None)
        if annotated is not None:
            return annotated
        return obj.stock_entries.aggregate(total=Sum("quantity"))["total"] or Decimal("0")

    def get_status(self, obj: Product) -> str:
        """
        Derived status. Compares against `min_stock_canonical`, not `min_stock`:
        the threshold is entered in bags while stock is stored in kilograms.
        """
        stock = self.get_stock(obj)
        if stock <= 0:
            return StockStatus.OUT_OF_STOCK
        if stock <= obj.min_stock_canonical:
            return StockStatus.LOW_STOCK
        return StockStatus.IN_STOCK

    def get_image_url(self, obj: Product) -> str | None:
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url

    def validate(self, attrs: dict) -> dict:
        """
        Mirror the frontend's rules so the API is safe on its own.

        `self.instance` is consulted so a PATCH that changes only one of these
        fields is still validated against the stored value of the others.
        """
        base_unit = attrs.get("base_unit", getattr(self.instance, "base_unit", None))
        bag_weight = attrs.get("bag_weight_kg", getattr(self.instance, "bag_weight_kg", None))
        purchase = attrs.get("purchase_price", getattr(self.instance, "purchase_price", Decimal("0")))
        retail = attrs.get("retail_price", getattr(self.instance, "retail_price", Decimal("0")))
        wholesale = attrs.get("wholesale_price", getattr(self.instance, "wholesale_price", Decimal("0")))

        errors: dict[str, list[str]] = {}

        if base_unit == UnitType.BAG and not bag_weight:
            errors["bag_weight_kg"] = ["Bag weight is required for products sold by bag."]

        if retail < purchase:
            errors["retail_price"] = ["Retail price is below the purchase price."]
        if wholesale < purchase:
            errors["wholesale_price"] = ["Wholesale price is below the purchase price."]

        if errors:
            raise serializers.ValidationError(errors)
        return attrs
