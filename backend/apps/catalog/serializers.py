"""Catalog serializers. Field names match the frontend's TypeScript types."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers

from apps.catalog.models import (
    QTY,
    Brand,
    Category,
    Product,
    ProductUnitConversion,
    StockStatus,
    Unit,
    UnitType,
)
from apps.company.models import Company
from apps.core.mixins import AuditableModelMixin
from apps.inventory.models import AdjustmentReason, Warehouse
from apps.parties.models import Supplier


class CategorySerializer(AuditableModelMixin, serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)
    parent_id = serializers.PrimaryKeyRelatedField(
        source="parent", queryset=Category.objects.all(), allow_null=True, required=False
    )
    parent_name = serializers.CharField(source="parent.name", read_only=True, default=None)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = (
            "id", "name", "name_ur", "aliases", "description",
            "parent_id", "parent_name", "image_url", "sort_order",
            "product_count", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "product_count", "parent_name", "image_url", "created_at", "updated_at")

    def get_image_url(self, obj: Category) -> str | None:
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url

    def validate_parent_id(self, value: Category | None) -> Category | None:
        if value is None or self.instance is None:
            return value
        if value.id == self.instance.id:
            raise serializers.ValidationError("A category cannot be its own parent.")
        # Walk up the proposed parent's ancestor chain — reject if it would
        # loop back to this category (a cycle no PROTECT constraint catches).
        node = value.parent
        while node is not None:
            if node.id == self.instance.id:
                raise serializers.ValidationError("This would create a circular category hierarchy.")
            node = node.parent
        return value


class BrandSerializer(AuditableModelMixin, serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Brand
        fields = (
            "id", "name", "name_ur", "aliases", "description", "image_url", "sort_order",
            "product_count", "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "product_count", "image_url", "created_at", "updated_at")

    def get_image_url(self, obj: Brand) -> str | None:
        if not obj.image:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.image.url) if request else obj.image.url


class UnitSerializer(AuditableModelMixin, serializers.ModelSerializer):
    class Meta:
        model = Unit
        fields = (
            "id", "name", "short_code", "unit_type", "is_weight",
            "is_active", "created_at", "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")


class ProductUnitConversionSerializer(AuditableModelMixin, serializers.ModelSerializer):
    """
    An optional "sell in N of these" convenience for a counted product —
    e.g. "1 Carton = 24". Rejected for weight-based products, since those
    already have their own bag↔kg conversion via `bag_weight_kg`.
    """

    product_id = serializers.PrimaryKeyRelatedField(source="product", queryset=Product.objects.all())

    class Meta:
        model = ProductUnitConversion
        fields = ("id", "product_id", "alternate_unit_label", "conversion_ratio", "is_active")
        read_only_fields = ("id",)

    def validate_product_id(self, product: Product) -> Product:
        if product.is_weight_based:
            raise serializers.ValidationError(
                "Alternate units are only for counted products — "
                f"{product.name} already converts by weight via its bag weight."
            )
        return product


class ProductSerializer(AuditableModelMixin, serializers.ModelSerializer):
    """
    Read/write product.

    `stock` and `status` are aggregated across warehouses and are read-only:
    stock may only change through an inventory movement, never by PATCHing a
    product.
    """

    # Optional: left blank, the model auto-generates a `SKU-00001`-style code
    # on save so a shopkeeper never has to invent one by hand.
    sku = serializers.CharField(max_length=40, required=False, allow_blank=True)

    category_id = serializers.PrimaryKeyRelatedField(
        source="category", queryset=Category.objects.all(), allow_null=True, required=False
    )
    brand_id = serializers.PrimaryKeyRelatedField(
        source="brand", queryset=Brand.objects.all(), allow_null=True, required=False
    )
    supplier_id = serializers.PrimaryKeyRelatedField(
        source="supplier", queryset=Supplier.objects.all(), allow_null=True, required=False
    )
    category_name = serializers.CharField(source="category.name", read_only=True, default=None)
    brand_name = serializers.CharField(source="brand.name", read_only=True, default=None)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True, default=None)

    stock = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()
    unit_conversions = ProductUnitConversionSerializer(many=True, read_only=True)

    # Write-only, not model fields: consumed in `create()` to record an
    # initial stock movement, never stored on the product itself (stock only
    # ever lives in `inventory.Stock` — see the class docstring above).
    opening_stock = serializers.DecimalField(
        **QTY,
        required=False,
        default=Decimal("0"),
        min_value=Decimal("0"),
        write_only=True,
        help_text="Quantity currently in stock, if any. Only used when creating a product.",
    )
    opening_stock_warehouse_id = serializers.PrimaryKeyRelatedField(
        source="opening_stock_warehouse",
        queryset=Warehouse.objects.all(),
        required=False,
        allow_null=True,
        write_only=True,
    )

    class Meta:
        model = Product
        fields = (
            "id", "sku", "name", "name_ur", "aliases", "description", "barcode",
            "category_id", "category_name", "brand_id", "brand_name",
            "supplier_id", "supplier_name",
            "base_unit", "bag_weight_kg",
            "purchase_price", "wholesale_price", "retail_price", "vip_price", "dealer_price",
            "min_stock", "max_stock", "reorder_level", "stock", "status", "image_url", "unit_conversions",
            "expiry_date", "batch_number",
            "opening_stock", "opening_stock_warehouse_id",
            "is_active", "created_at", "updated_at",
        )
        read_only_fields = (
            "id", "stock", "status", "category_name", "brand_name", "supplier_name",
            "unit_conversions", "created_at", "updated_at",
        )

    def validate_sku(self, value: str) -> str:
        if not value:
            return value
        existing = Product.objects.filter(sku__iexact=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError("A product with this SKU already exists.")
        return value

    def create(self, validated_data: dict) -> Product:
        """
        Create the product, then — if an opening quantity was given — record
        it as a real, auditable stock movement rather than a denormalised
        number. Reuses the same `record_adjustment` path Inventory → Stock
        Adjustment already uses, so opening stock shows up in Stock History
        exactly like any other correction.

        Also auto-fills `name_ur`/`aliases` from the shared search lexicon
        when the shopkeeper only typed an English name and left both blank —
        e.g. entering "rice" pre-fills "چاول" and "chawal"/"chaval" as
        aliases, editable before save, never overriding an explicit value.
        """
        if not validated_data.get("name_ur") and not validated_data.get("aliases"):
            from apps.core.search import SEARCH_LEXICON

            typed = validated_data.get("name", "").strip().lower()
            for group in SEARCH_LEXICON:
                lowered = [g.lower() for g in group]
                if typed in lowered:
                    urdu = next((g for g in group if any("؀" <= ch <= "ۿ" for ch in g)), None)
                    if urdu:
                        validated_data["name_ur"] = urdu
                    validated_data["aliases"] = [g for g in group if g.lower() != typed and g != urdu]
                    break

        opening_stock = validated_data.pop("opening_stock", Decimal("0"))
        warehouse = validated_data.pop("opening_stock_warehouse", None)
        product = super().create(validated_data)

        if opening_stock:
            from apps.inventory import services as inventory_services

            request = self.context.get("request")
            inventory_services.record_adjustment(
                product=product,
                warehouse=warehouse or inventory_services.get_default_warehouse(),
                quantity=opening_stock,
                unit=product.base_unit,
                reason=AdjustmentReason.OPENING_STOCK,
                note="Initial stock entry",
                reference=f"OPENING-{product.sku}",
                performed_by=getattr(request, "user", None) if request else None,
            )
        return product

    def update(self, instance: Product, validated_data: dict) -> Product:
        """
        Opening stock is a create-time-only concept — once a product exists,
        its quantity may only change through a real movement (a purchase, a
        sale, or Inventory → Stock Adjustment), never by editing the product
        itself. Drop these fields silently rather than let DRF's default
        `setattr()`/`save()` treat them as a no-op the caller can't see.
        """
        validated_data.pop("opening_stock", None)
        validated_data.pop("opening_stock_warehouse", None)
        return super().update(instance, validated_data)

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

        Wholesale/VIP pricing are opt-in (Settings → Pricing Configuration) —
        a business that hasn't enabled a tier never sees, and is never
        validated against, that tier's price.
        """
        base_unit = attrs.get("base_unit", getattr(self.instance, "base_unit", None))
        bag_weight = attrs.get("bag_weight_kg", getattr(self.instance, "bag_weight_kg", None))
        purchase = attrs.get("purchase_price", getattr(self.instance, "purchase_price", Decimal("0")))
        retail = attrs.get("retail_price", getattr(self.instance, "retail_price", Decimal("0")))
        wholesale = attrs.get("wholesale_price", getattr(self.instance, "wholesale_price", Decimal("0")))
        vip = attrs.get("vip_price", getattr(self.instance, "vip_price", Decimal("0")))

        errors: dict[str, list[str]] = {}

        if base_unit == UnitType.BAG and not bag_weight:
            errors["bag_weight_kg"] = ["Bag weight is required for products sold by bag."]

        if retail < purchase:
            errors["retail_price"] = ["Retail price is below the purchase price."]

        pricing = Company.get_instance()
        if pricing.enable_wholesale_pricing and wholesale < purchase:
            errors["wholesale_price"] = ["Wholesale price is below the purchase price."]
        if pricing.enable_vip_pricing and vip < purchase:
            errors["vip_price"] = ["VIP price is below the purchase price."]

        if errors:
            raise serializers.ValidationError(errors)
        return attrs
