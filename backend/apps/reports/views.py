"""Reports endpoints — read-only aggregations."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission
from apps.sales.models import Sale


class ReportsViewSet(viewsets.ViewSet):
    """Read-only reports endpoints."""

    permission_classes = [HasPermission]
    required_permission = Permission.REPORT_VIEW

    @action(detail=False, methods=["get"])
    def sales(self, request):
        """Sales report — summary by date."""
        sales = (
            Sale.objects.filter(status="completed")
            .annotate(day=TruncDate("date"))
            .values("day")
            .annotate(
                total_amount=Sum("grand_total"),
                count=Count("id"),
                paid=Sum("paid_amount"),
                balance=Sum("balance_due"),
            )
            .order_by("day")
        )
        return Response({"results": list(sales)})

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

    @action(detail=False, methods=["get"])
    def profit_loss(self, request):
        """Profit & loss statement."""
        from apps.accounting.models import Expense, Income

        sales_total = Sale.objects.filter(status="completed").aggregate(
            total=Sum("grand_total")
        )["total"] or Decimal("0")

        expenses = Expense.objects.aggregate(total=Sum("amount"))["total"] or Decimal("0")
        income = Income.objects.aggregate(total=Sum("amount"))["total"] or Decimal("0")

        return Response({
            "revenue": sales_total,
            "expenses": expenses,
            "other_income": income,
            "gross_profit": sales_total - expenses,
            "net_profit": sales_total - expenses + income,
        })
