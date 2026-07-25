"""Parties endpoints."""

from __future__ import annotations

from django.http import HttpResponse
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.activity.constants import ACTION_UPDATE
from apps.activity.services import record_activity
from apps.core.permissions import HasReadWritePermission
from apps.parties import services
from apps.parties.models import Customer, Supplier
from apps.parties.serializers import (
    CustomerMergeSerializer,
    CustomerSerializer,
    CustomerSummarySerializer,
    PartyLedgerSerializer,
    SupplierSerializer,
)
from apps.reports.export import build_csv, build_xlsx
from apps.reports.period import PERIODS, resolve_period
from apps.reports.registry import ExportColumn, ReportSpec

_STATEMENT_COLUMNS = [
    ExportColumn("Date", "date"),
    ExportColumn("Reference", "reference"),
    ExportColumn("Description", "description"),
    ExportColumn("Debit", "debit"),
    ExportColumn("Credit", "credit"),
    ExportColumn("Balance", "balance"),
]


def _statement_period(request: Request) -> tuple:
    period = request.query_params.get("period", "month")
    if period not in PERIODS:
        period = "month"
    return resolve_period(period)


def _statement_export(request: Request, *, key: str, label: str, statement: dict) -> HttpResponse:
    """Shared CSV/XLSX export for a period-filtered party statement."""
    rows = [
        {
            "date": entry.date.date().isoformat(),
            "reference": entry.reference,
            "description": entry.description,
            "debit": entry.debit,
            "credit": entry.credit,
            "balance": entry.balance,
        }
        for entry in statement["entries"]
    ]
    spec = ReportSpec(key=key, label=label, service_fn=lambda *_: [], columns=_STATEMENT_COLUMNS)

    file_format = request.query_params.get("file_format", "csv")
    if file_format == "xlsx":
        content = build_xlsx(spec, rows)
        content_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = f"{key}.xlsx"
    else:
        content = build_csv(spec, rows)
        content_type = "text/csv"
        filename = f"{key}.csv"

    response = HttpResponse(content, content_type=content_type)
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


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

    @action(detail=True, methods=["get"], url_path="statement")
    def statement(self, request: Request, pk: str | None = None):
        """`GET /customers/{id}/statement/?period=...&file_format=csv|xlsx` — JSON, or a file export."""
        customer = self.get_object()
        start, end = _statement_period(request)
        data = services.get_customer_statement(customer, start, end)

        if "file_format" in request.query_params:
            return _statement_export(
                request, key=f"customer-statement-{customer.customer_code}",
                label="Customer Statement", statement=data,
            )
        return Response(PartyLedgerSerializer({"party_id": customer.id, **data}).data)

    @action(detail=True, methods=["get"], url_path="summary")
    def summary(self, request: Request, pk: str | None = None) -> Response:
        """`GET /customers/{id}/summary/` — profile/analytics figures for the customer detail page."""
        customer = self.get_object()
        data = services.get_customer_summary(customer)
        return Response(CustomerSummarySerializer(data).data)

    @action(detail=True, methods=["post"], url_path="merge")
    def merge(self, request: Request, pk: str | None = None) -> Response:
        """`POST /customers/{id}/merge/ {source_id}` — absorb a duplicate customer into this one."""
        target = self.get_object()
        serializer = CustomerMergeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        source = serializer.validated_data["source_id"]

        merged = services.merge_customers(target=target, source=source, performed_by=request.user)
        record_activity(
            user=request.user, action=ACTION_UPDATE, resource="Customer",
            resource_id=merged.id, request=request,
            description=f"Merged {source.name} ({source.customer_code}) into {merged.name}",
        )
        return Response(CustomerSerializer(merged, context={"request": request}).data)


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

    @action(detail=True, methods=["get"], url_path="statement")
    def statement(self, request: Request, pk: str | None = None):
        """`GET /suppliers/{id}/statement/?period=...&file_format=csv|xlsx` — JSON, or a file export."""
        supplier = self.get_object()
        start, end = _statement_period(request)
        data = services.get_supplier_statement(supplier, start, end)

        if "file_format" in request.query_params:
            return _statement_export(
                request, key=f"supplier-statement-{supplier.supplier_code}",
                label="Supplier Statement", statement=data,
            )
        return Response(PartyLedgerSerializer({"party_id": supplier.id, **data}).data)
