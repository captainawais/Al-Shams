"""Reports endpoints — read-only aggregations."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Count, Sum
from django.http import HttpResponse
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission
from apps.reports import services
from apps.reports.export import build_csv, build_xlsx
from apps.reports.period import PERIODS, resolve_period
from apps.reports.registry import REPORTS


class ReportsViewSet(viewsets.ViewSet):
    """Read-only reports endpoints."""

    permission_classes = [HasPermission]
    required_permission = Permission.REPORT_VIEW

    @action(detail=False, methods=["get"])
    def sales(self, request):
        """
        The unified report payload the frontend's `ReportData` type expects —
        `?period=today|week|month|quarter|year` (default `month`).
        """
        period = request.query_params.get("period", "month")
        if period not in PERIODS:
            period = "month"
        start, end = resolve_period(period)

        return Response({
            "summary": services.summary(start, end),
            "trend": services.trend(start, end),
            "categories": services.categories_breakdown(start, end),
            "top_products": services.top_products(start, end),
            "slow_products": services.slow_products(start, end),
            "profit_loss": services.profit_loss(start, end),
        })

    @action(detail=False, methods=["get"])
    def purchases(self, request):
        """Purchases report — summary by date."""
        from apps.purchases.models import Purchase

        purchases = Purchase.objects.filter(status="completed").values("date").annotate(
            total_amount=Sum("grand_total"),
            count=Count("id"),
            paid=Sum("paid_amount"),
            balance=Sum("balance_due"),
        ).order_by("date")
        return Response({"results": list(purchases)})

    @action(detail=False, methods=["get"])
    def inventory(self, request):
        """Inventory valuation report."""
        from apps.catalog.models import Product

        products = Product.objects.filter(is_active=True).annotate(
            total_stock_kg=Sum("stock_entries__quantity")
        ).values("id", "sku", "name", "total_stock_kg", "retail_price").order_by("sku")

        results = []
        for p in products:
            valuation = (p["total_stock_kg"] or Decimal("0")) * (p["retail_price"] or Decimal("0"))
            results.append({**p, "valuation": valuation})

        return Response({"results": results})

    @action(detail=False, methods=["get"], url_path="profit_loss")
    def profit_loss(self, request):
        """Profit & loss statement — accepts the same `?period=` as `sales/`."""
        period = request.query_params.get("period", "month")
        if period not in PERIODS:
            period = "month"
        start, end = resolve_period(period)
        return Response(services.profit_loss(start, end))

    def retrieve(self, request, pk: str | None = None):
        """
        Generic dispatch for any registered tabular report —
        `GET /reports/{key}/?period=...` — see `registry.py`.
        """
        spec = REPORTS.get(pk)
        if not spec:
            return Response({"detail": f"Unknown report: {pk}", "code": "not_found"}, status=404)

        period = request.query_params.get("period", "month")
        if period not in PERIODS:
            period = "month"
        start, end = resolve_period(period)
        return Response({"results": spec.service_fn(start, end)})

    @action(detail=True, methods=["get"], url_path="export")
    def export(self, request, pk: str | None = None):
        """
        `GET /reports/{key}/export/?period=...&file_format=csv|xlsx` — a file download.

        Deliberately `file_format`, not `format`: DRF reserves the `?format=`
        query param for its own content-negotiation override
        (`URL_FORMAT_OVERRIDE`), and since no `csv`/`xlsx` renderer is
        registered, using `format` here would make DRF 404 before this method
        ever runs.
        """
        spec = REPORTS.get(pk)
        if not spec:
            return Response({"detail": f"Unknown report: {pk}", "code": "not_found"}, status=404)

        period = request.query_params.get("period", "month")
        if period not in PERIODS:
            period = "month"
        start, end = resolve_period(period)
        rows = spec.service_fn(start, end)

        file_format = request.query_params.get("file_format", "csv")
        filename = f"{spec.key}-{period}"
        if file_format == "xlsx":
            content = build_xlsx(spec, rows)
            content_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename += ".xlsx"
        else:
            content = build_csv(spec, rows)
            content_type = "text/csv"
            filename += ".csv"

        response = HttpResponse(content, content_type=content_type)
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response
