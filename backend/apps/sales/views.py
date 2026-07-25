"""Sales endpoints."""

from __future__ import annotations

from decimal import Decimal

from rest_framework import mixins, status, viewsets
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission, HasReadWritePermission
from apps.sales import services
from apps.sales.models import Sale, SalesReturn
from apps.sales.serializers import (
    PosSaleRequestSerializer,
    PosSaleResponseSerializer,
    SaleDetailSerializer,
    SaleSerializer,
    SalesReturnCreateSerializer,
    SalesReturnSerializer,
)
from apps.sales.services import CheckoutLine, PaymentTender, ReturnLine


class SaleViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """
    /sales/orders/ — invoices are read-only here; they are produced exclusively
    by the POS checkout endpoint, never edited after the fact.
    """

    permission_classes = [HasPermission]
    required_permission = Permission.SALES_VIEW

    filterset_fields = ["payment_status", "status", "customer"]
    search_fields = ["invoice_no", "customer__name"]
    ordering_fields = ["date", "grand_total"]
    ordering = ["-date"]
    queryset = Sale.objects.select_related("customer", "created_by")

    def get_serializer_class(self):
        return SaleDetailSerializer if self.action == "retrieve" else SaleSerializer


class SalesReturnViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet
):
    """/sales/returns/ — credit notes raised against a completed sale."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.SALES_VIEW
    write_permission = Permission.SALES_CREATE

    filterset_fields = ["status"]
    search_fields = ["return_no", "sale__invoice_no", "sale__customer__name"]
    ordering = ["-date"]
    queryset = SalesReturn.objects.select_related("sale", "sale__customer", "created_by")

    def get_serializer_class(self):
        return SalesReturnCreateSerializer if self.action == "create" else SalesReturnSerializer

    def create(self, request: Request, *args, **kwargs) -> Response:
        serializer = SalesReturnCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        sales_return = services.create_return(
            sale=data["sale"],
            lines=[
                ReturnLine(
                    product=line["product"], unit=line["unit"],
                    quantity=line["quantity"], unit_price=line["unit_price"],
                )
                for line in data["lines"]
            ],
            reason=data["reason"],
            performed_by=request.user,
        )
        return Response(SalesReturnSerializer(sales_return).data, status=status.HTTP_201_CREATED)


class PosCheckoutView(viewsets.ViewSet):
    """/sales/pos/ — completes a POS sale in one atomic transaction."""

    permission_classes = [HasPermission]
    required_permission = Permission.POS_OPERATE

    def create(self, request: Request) -> Response:
        serializer = PosSaleRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        payments = data["payments"]

        sale = services.checkout(
            customer=data.get("customer"),
            lines=[
                CheckoutLine(
                    product=line["product"], unit=line["unit"], quantity=line["quantity"],
                    unit_price=line["unit_price"], discount=line.get("discount", Decimal("0")),
                )
                for line in data["lines"]
            ],
            order_discount=data["order_discount"],
            tax_rate=data["tax_rate"],
            payments=[
                PaymentTender(method=p["method"], amount=p["amount"], reference=p.get("reference"))
                for p in payments
            ],
            note=data.get("note"),
            performed_by=request.user,
        )

        # A credit tender means the sale is being deliberately booked to the
        # customer's account, not settled with change — no change is owed even
        # if the split arithmetically overshoots the total.
        is_credit_tender = any(p["method"] == "credit" for p in payments)
        change_due = (
            Decimal("0") if is_credit_tender
            else max(Decimal("0"), sale.paid_amount - sale.grand_total)
        )

        response_data = PosSaleResponseSerializer({
            "id": sale.id,
            "invoice_no": sale.invoice_no,
            "customer_name": sale.customer.name if sale.customer else "Walk-in",
            "lines": sale.lines.all(),
            "subtotal": sale.subtotal,
            "discount_total": sale.discount_total,
            "tax_amount": sale.tax_amount,
            "grand_total": sale.grand_total,
            "paid_amount": sale.paid_amount,
            "change_due": change_due,
            "balance_due": sale.balance_due,
            "created_at": sale.created_at,
        }).data
        return Response(response_data, status=status.HTTP_201_CREATED)
