"""Accounting endpoints."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Sum
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounting.models import Expense, Income
from apps.accounting.serializers import ExpenseSerializer, IncomeSerializer
from apps.accounts.constants import Permission
from apps.core.permissions import HasReadWritePermission
from apps.parties import services as party_services


class ExpenseViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """/accounting/expenses/ — record and track business expenses."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.ACCOUNTING_VIEW
    write_permission = Permission.ACCOUNTING_MANAGE

    filterset_fields = ["category", "date"]
    search_fields = ["description", "reference"]
    ordering_fields = ["date", "amount"]
    ordering = ["-date"]
    queryset = Expense.objects.select_related("created_by")
    serializer_class = ExpenseSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, updated_by=self.request.user)

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)


class IncomeViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """/accounting/income/ — record non-sales income."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.ACCOUNTING_VIEW
    write_permission = Permission.ACCOUNTING_MANAGE

    filterset_fields = ["category", "date"]
    search_fields = ["description", "reference"]
    ordering_fields = ["date", "amount"]
    ordering = ["-date"]
    queryset = Income.objects.select_related("created_by")
    serializer_class = IncomeSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, updated_by=self.request.user)

    def perform_update(self, serializer):
        serializer.save(updated_by=self.request.user)


class PaymentReceiptViewSet(viewsets.ViewSet):
    """/accounting/payments/ — view customer and supplier payments via ledger."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.ACCOUNTING_VIEW

    @action(detail=False, methods=["get"])
    def customer_payments(self, request):
        """List all customer payment transactions (receivable reductions)."""
        from apps.parties.models import Customer

        payments = []
        for customer in Customer.objects.filter(is_active=True):
            ledger = party_services.get_customer_ledger(customer)
            for entry in ledger["entries"]:
                if entry["kind"] == "payment":
                    payments.append({
                        "id": entry["id"],
                        "date": entry["date"],
                        "customer_id": customer.id,
                        "customer_name": customer.name,
                        "amount": entry["credit"],
                        "reference": entry["reference"],
                        "description": entry["description"],
                    })
        return Response({"results": payments})

    @action(detail=False, methods=["get"])
    def supplier_payments(self, request):
        """List all supplier payment transactions (payable reductions)."""
        from apps.parties.models import Supplier

        payments = []
        for supplier in Supplier.objects.filter(is_active=True):
            ledger = party_services.get_supplier_ledger(supplier)
            for entry in ledger["entries"]:
                if entry["kind"] == "payment":
                    payments.append({
                        "id": entry["id"],
                        "date": entry["date"],
                        "supplier_id": supplier.id,
                        "supplier_name": supplier.name,
                        "amount": entry["debit"],
                        "reference": entry["reference"],
                        "description": entry["description"],
                    })
        return Response({"results": payments})


class CashBookViewSet(viewsets.ViewSet):
    """/accounting/cashbook/ — aggregate cash flow view."""

    permission_classes = [HasReadWritePermission]
    read_permission = Permission.ACCOUNTING_VIEW

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Summary of all cash in/out."""
        expenses_total = Expense.objects.aggregate(total=Sum("amount"))["total"] or Decimal("0")
        income_total = Income.objects.aggregate(total=Sum("amount"))["total"] or Decimal("0")

        return Response({
            "cash_in": {
                "income": income_total,
                "total": income_total,
            },
            "cash_out": {
                "expenses": expenses_total,
                "total": expenses_total,
            },
            "net": income_total - expenses_total,
        })
