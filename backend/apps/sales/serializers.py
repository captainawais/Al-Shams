"""Sales serializers."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import serializers

from apps.catalog.models import Product
from apps.parties.models import Customer
from apps.sales.models import Sale, SaleLine, SalesReturn


class SaleLineSerializer(serializers.ModelSerializer):
    """Matches the frontend's shared `DocumentLine` (`types/trade.ts`)."""

    product_id = serializers.IntegerField(source="product.id", read_only=True)
    sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = SaleLine
        fields = (
            "id", "product_id", "sku", "product_name",
            "unit", "quantity", "unit_price", "discount", "line_total",
        )


class SaleSerializer(serializers.ModelSerializer):
    """/sales/orders/ list — matches the frontend's `Sale`."""

    customer_id = serializers.IntegerField(source="customer.id", read_only=True, default=None)
    customer_name = serializers.SerializerMethodField()
    item_count = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = Sale
        fields = (
            "id", "invoice_no", "date", "customer_id", "customer_name",
            "payment_mode", "payment_status", "status", "item_count", "created_by",
            "subtotal", "discount_total", "tax_amount", "grand_total", "paid_amount", "balance_due",
        )

    def get_customer_name(self, obj: Sale) -> str:
        return obj.customer.name if obj.customer else "Walk-in"

    def get_item_count(self, obj: Sale) -> int:
        return obj.lines.count()


class SaleDetailSerializer(SaleSerializer):
    """/sales/orders/{id}/ — adds line items."""

    lines = SaleLineSerializer(many=True, read_only=True)

    class Meta(SaleSerializer.Meta):
        fields = (*SaleSerializer.Meta.fields, "lines", "note", "tax_rate")


class SalesReturnSerializer(serializers.ModelSerializer):
    """Matches the frontend's `SalesReturn`."""

    invoice_no = serializers.CharField(source="sale.invoice_no", read_only=True)
    customer_name = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = SalesReturn
        fields = (
            "id", "return_no", "date", "invoice_no", "customer_name",
            "reason", "item_count", "total_amount", "status", "created_by",
        )

    def get_customer_name(self, obj: SalesReturn) -> str:
        return obj.sale.customer.name if obj.sale.customer else "Walk-in"


class SalesReturnLineInputSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), source="product")
    unit = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=14, decimal_places=3, min_value=Decimal("0.001"))
    unit_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))


class SalesReturnCreateSerializer(serializers.Serializer):
    """Write-only payload for /sales/returns/ — a command, not a row."""

    sale_id = serializers.PrimaryKeyRelatedField(queryset=Sale.objects.all(), source="sale")
    reason = serializers.CharField(max_length=200)
    lines = SalesReturnLineInputSerializer(many=True)

    def validate_lines(self, value):
        if not value:
            raise serializers.ValidationError("A return must have at least one line.")
        return value


class PosLineInputSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), source="product")
    unit = serializers.CharField()
    quantity = serializers.DecimalField(max_digits=14, decimal_places=3, min_value=Decimal("0.001"))
    unit_price = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))
    discount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )


class PosPaymentInputSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=["cash", "card", "bank_transfer", "credit"])
    amount = serializers.DecimalField(max_digits=14, decimal_places=2, min_value=Decimal("0"))
    reference = serializers.CharField(required=False, allow_blank=True, allow_null=True)


class PosSaleRequestSerializer(serializers.Serializer):
    """Matches the frontend's `PosSaleRequest` payload posted to `/sales/pos/`."""

    customer_id = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(), source="customer", required=False, allow_null=True
    )
    price_tier = serializers.ChoiceField(choices=["retail", "wholesale", "vip"], required=False)
    lines = PosLineInputSerializer(many=True)
    order_discount = serializers.DecimalField(
        max_digits=14, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    tax_rate = serializers.DecimalField(
        max_digits=5, decimal_places=2, min_value=Decimal("0"), default=Decimal("0")
    )
    payments = PosPaymentInputSerializer(many=True)
    note = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    def validate_lines(self, value):
        if not value:
            raise serializers.ValidationError("A sale must have at least one line.")
        return value


class PosSaleResponseSerializer(serializers.Serializer):
    """Matches the frontend's `PosSaleResponse`."""

    id = serializers.IntegerField()
    invoice_no = serializers.CharField()
    customer_name = serializers.CharField()
    lines = SaleLineSerializer(many=True, read_only=True)
    subtotal = serializers.DecimalField(max_digits=14, decimal_places=2)
    discount_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    tax_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    grand_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    change_due = serializers.DecimalField(max_digits=14, decimal_places=2)
    balance_due = serializers.DecimalField(max_digits=14, decimal_places=2)
    created_at = serializers.DateTimeField()
