"""Purchase serializers."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.catalog.models import Product
from apps.inventory.models import Warehouse
from apps.parties.models import Supplier
from apps.purchases.models import Purchase, PurchaseLine, PurchaseReturn


class PurchaseLineSerializer(serializers.ModelSerializer):
    """Matches the frontend's shared `DocumentLine` (`types/trade.ts`)."""

    product_id = serializers.IntegerField(source="product.id", read_only=True)
    sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    returned_quantity = serializers.SerializerMethodField()
    available_to_return = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseLine
        fields = (
            "id", "product_id", "sku", "product_name",
            "unit", "quantity", "unit_price", "discount", "line_total",
            "returned_quantity", "available_to_return",
        )

    def get_returned_quantity(self, obj: PurchaseLine) -> Decimal:
        from apps.purchases.services import available_to_return

        return obj.quantity - available_to_return(obj.purchase, obj.product)

    def get_available_to_return(self, obj: PurchaseLine) -> Decimal:
        from apps.purchases.services import available_to_return

        return available_to_return(obj.purchase, obj.product)


class PurchaseSerializer(serializers.ModelSerializer):
    """/purchases/orders/ list — matches the frontend's `Purchase`."""

    supplier_id = serializers.IntegerField(source="supplier.id", read_only=True)
    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    item_count = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = Purchase
        fields = (
            "id", "purchase_no", "date", "supplier_id", "supplier_name",
            "payment_mode", "payment_status", "status", "warehouse_name", "item_count", "created_by",
            "subtotal", "discount_total", "tax_amount", "grand_total", "paid_amount", "balance_due",
        )

    def get_item_count(self, obj: Purchase) -> int:
        return obj.lines.count()


class PurchaseDetailSerializer(PurchaseSerializer):
    """/purchases/orders/{id}/ — adds line items."""

    lines = PurchaseLineSerializer(many=True, read_only=True)

    class Meta(PurchaseSerializer.Meta):
        fields = (
            *PurchaseSerializer.Meta.fields, "lines", "note", "tax_rate", "supplier_invoice_no"
        )


class ReceiptLineInputSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), source="product")
    unit = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=14, decimal_places=3, min_value=Decimal("0.001"))
    unit_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))
    discount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )


class PurchaseReceiptCreateSerializer(serializers.Serializer):
    """Write-only payload for /purchases/orders/ — a command, not a row."""

    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Supplier.objects.all(), source="supplier"
    )
    warehouse_id = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all(), source="warehouse")
    supplier_invoice_no = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    date = serializers.DateField()
    lines = ReceiptLineInputSerializer(many=True)
    order_discount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    tax_rate = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    paid_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    payment_mode = serializers.CharField(default="credit")
    note = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_lines(self, value):
        if not value:
            raise serializers.ValidationError("A purchase must have at least one line.")
        return value


class PurchaseDraftCreateSerializer(serializers.Serializer):
    """Write-only payload for /purchases/orders/draft/ — posts nothing yet."""

    supplier_id = serializers.PrimaryKeyRelatedField(
        queryset=Supplier.objects.all(), source="supplier"
    )
    warehouse_id = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all(), source="warehouse")
    supplier_invoice_no = serializers.CharField(required=False, allow_blank=True, allow_null=True)
    date = serializers.DateField()
    lines = ReceiptLineInputSerializer(many=True)
    order_discount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    tax_rate = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    note = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_lines(self, value):
        if not value:
            raise serializers.ValidationError("A purchase must have at least one line.")
        return value


class PurchaseReceiveSerializer(serializers.Serializer):
    """Write-only payload for /purchases/orders/{id}/receive/ — payment only."""

    paid_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    payment_mode = serializers.CharField(default="cash")


class PurchaseReturnSerializer(serializers.ModelSerializer):
    """Matches the frontend's `PurchaseReturn`."""

    purchase_no = serializers.CharField(source="purchase.purchase_no", read_only=True)
    supplier_name = serializers.CharField(source="purchase.supplier.name", read_only=True)
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = PurchaseReturn
        fields = (
            "id", "return_no", "date", "purchase_no", "supplier_name",
            "reason", "item_count", "total_amount", "status", "created_by",
        )


class PurchaseReturnLineInputSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), source="product")
    unit = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=14, decimal_places=3, min_value=Decimal("0.001"))
    unit_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))


class PurchaseReturnCreateSerializer(serializers.Serializer):
    """Write-only payload for /purchases/returns/ — a command, not a row."""

    purchase_id = serializers.PrimaryKeyRelatedField(queryset=Purchase.objects.all(), source="purchase")
    reason = serializers.CharField(max_length=200)
    lines = PurchaseReturnLineInputSerializer(many=True)

    def validate_lines(self, value):
        if not value:
            raise serializers.ValidationError("A return must have at least one line.")
        return value
