"""Parties endpoints."""

from __future__ import annotations

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasReadWritePermission
from apps.parties import services
from apps.parties.models import Customer, Supplier
from apps.parties.serializers import CustomerSerializer, PartyLedgerSerializer, SupplierSerializer


class CustomerViewSet(viewsets.ModelViewSet):
    """/customers/ — buyers, with a `ledger` action for their receivable history."""

    serializer_class = CustomerSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.CUSTOMER_VIEW
    write_permission = Permission.CUSTOMER_MANAGE

    filterset_fields = ["customer_type", "segment", "status"]
    search_fields = ["name", "business_name", "phone", "customer_code"]
    ordering_fields = ["name", "created_at", "outstanding_balance"]
    ordering = ["name"]
    queryset = Customer.objects.all()

    @action(detail=True, methods=["get"], url_path="ledger")
    def ledger(self, request: Request, pk: str | None = None) -> Response:
        customer = self.get_object()
        data = services.get_customer_ledger(customer)
        serializer = PartyLedgerSerializer(data)
        return Response(serializer.data)


class SupplierViewSet(viewsets.ModelViewSet):
    """/suppliers/ — vendors, with a `ledger` action for their payable history."""

    serializer_class = SupplierSerializer
    permission_classes = [HasReadWritePermission]
    read_permission = Permission.SUPPLIER_VIEW
    write_permission = Permission.SUPPLIER_MANAGE

    filterset_fields = ["status"]
    search_fields = ["name", "business_name", "contact_person", "supplier_code"]
    ordering_fields = ["name", "created_at", "outstanding_payable"]
    ordering = ["name"]
    queryset = Supplier.objects.all()

    @action(detail=True, methods=["get"], url_path="ledger")
    def ledger(self, request: Request, pk: str | None = None) -> Response:
        supplier = self.get_object()
        data = services.get_supplier_ledger(supplier)
        serializer = PartyLedgerSerializer(data)
        return Response(serializer.data)
