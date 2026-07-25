"""Purchase endpoints."""

from __future__ import annotations

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasReadWritePermission
from apps.purchases import services
from apps.purchases.models import Purchase, PurchaseReturn
from apps.purchases.serializers import (
    PurchaseDetailSerializer,
    PurchaseDraftCreateSerializer,
    PurchaseReceiptCreateSerializer,
    PurchaseReceiveSerializer,
    PurchaseReturnCreateSerializer,
    PurchaseReturnSerializer,
    PurchaseSerializer,
)
from apps.purchases.services import ReceiptLine, ReturnLine


class PurchaseViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """
    /purchases/orders/ — purchase orders. GET lists and retrieves; POST records
    a receipt (stock-in and ledger posting) in one atomic transaction.
    """

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PURCHASE_VIEW
    write_permission = Permission.PURCHASE_MANAGE

    filterset_fields = ["payment_status", "status", "supplier"]
    search_fields = ["purchase_no", "supplier__name"]
    ordering_fields = ["date", "grand_total"]
    ordering = ["-date"]
    queryset = Purchase.objects.select_related("supplier", "warehouse", "created_by")

    def get_serializer_class(self):
        if self.action == "create":
            return PurchaseReceiptCreateSerializer
        elif self.action == "retrieve":
            return PurchaseDetailSerializer
        else:
            return PurchaseSerializer

    def create(self, request: Request) -> Response:
        serializer = PurchaseReceiptCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        purchase = services.receipt(
            supplier=data["supplier"],
            warehouse=data["warehouse"],
            lines=[
                ReceiptLine(
                    product=line["product"],
                    unit=line["unit"],
                    quantity=line["quantity"],
                    unit_price=line["unit_price"],
                    discount=line.get("discount", 0),
                )
                for line in data["lines"]
            ],
            order_discount=data["order_discount"],
            tax_rate=data["tax_rate"],
            paid_amount=data["paid_amount"],
            payment_mode=data["payment_mode"],
            supplier_invoice_no=data.get("supplier_invoice_no"),
            note=data.get("note"),
            performed_by=request.user,
        )
        return Response(PurchaseSerializer(purchase).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="draft")
    def draft(self, request: Request) -> Response:
        """Create a Purchase Order in draft — priced, but posts nothing yet."""
        serializer = PurchaseDraftCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        purchase = services.create_draft(
            supplier=data["supplier"],
            warehouse=data["warehouse"],
            lines=[
                ReceiptLine(
                    product=line["product"],
                    unit=line["unit"],
                    quantity=line["quantity"],
                    unit_price=line["unit_price"],
                    discount=line.get("discount", 0),
                )
                for line in data["lines"]
            ],
            order_discount=data["order_discount"],
            tax_rate=data["tax_rate"],
            date=data.get("date"),
            supplier_invoice_no=data.get("supplier_invoice_no"),
            note=data.get("note"),
            performed_by=request.user,
        )
        return Response(PurchaseSerializer(purchase).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="receive")
    def receive(self, request: Request, pk=None) -> Response:
        """Receive a draft PO — posts stock and the supplier ledger, marks completed."""
        purchase = self.get_object()
        serializer = PurchaseReceiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        purchase = services.receive_purchase(
            purchase=purchase,
            paid_amount=data["paid_amount"],
            payment_mode=data["payment_mode"],
            performed_by=request.user,
        )
        return Response(PurchaseDetailSerializer(purchase).data, status=status.HTTP_200_OK)


class PurchaseReturnViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet
):
    """/purchases/returns/ — debit notes raised against a completed purchase."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.PURCHASE_VIEW
    write_permission = Permission.PURCHASE_MANAGE

    filterset_fields = ["status"]
    search_fields = ["return_no", "purchase__purchase_no", "purchase__supplier__name"]
    ordering = ["-date"]
    queryset = PurchaseReturn.objects.select_related("purchase", "purchase__supplier", "created_by")

    def get_serializer_class(self):
        return PurchaseReturnCreateSerializer if self.action == "create" else PurchaseReturnSerializer

    def create(self, request: Request, *args, **kwargs) -> Response:
        serializer = PurchaseReturnCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        purchase_return = services.create_return(
            purchase=data["purchase"],
            lines=[
                ReturnLine(
                    product=line["product"],
                    unit=line["unit"],
                    quantity=line["quantity"],
                    unit_price=line["unit_price"],
                )
                for line in data["lines"]
            ],
            reason=data["reason"],
            performed_by=request.user,
        )
        return Response(PurchaseReturnSerializer(purchase_return).data, status=status.HTTP_201_CREATED)
