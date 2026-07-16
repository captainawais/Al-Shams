"""Dashboard endpoints — read-only aggregations for the main dashboard."""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Count, F, Sum
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission
from apps.sales.models import Sale


class DashboardViewSet(viewsets.ViewSet):
    """Dashboard summary endpoints."""

    permission_classes = [HasPermission]
    required_permission = Permission.DASHBOARD_VIEW

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Overall dashboard summary."""
        from apps.catalog.models import Product
        from apps.parties.models import Customer, Supplier
        from apps.purchases.models import Purchase

        today = timezone.now().date()

        sales_today = Sale.objects.filter(date=today, status="completed").aggregate(
            total=Sum("grand_total"), count=Count("id")
        )
        purchases_today = Purchase.objects.filter(date=today, status="completed").aggregate(
            total=Sum("grand_total"), count=Count("id")
        )

        return Response({
            "sales_today": {
                "total": sales_today["total"] or Decimal("0"),
                "count": sales_today["count"] or 0,
            },
            "purchases_today": {
                "total": purchases_today["total"] or Decimal("0"),
                "count": purchases_today["count"] or 0,
            },
            "customers": Customer.objects.filter(is_active=True).count(),
            "suppliers": Supplier.objects.filter(is_active=True).count(),
            "products": Product.objects.filter(is_active=True).count(),
        })

    @action(detail=False, methods=["get"])
    def sales_trend(self, request):
        """Sales trend over last 30 days."""
        from datetime import timedelta

        today = timezone.now().date()
        start_date = today - timedelta(days=30)

        sales = Sale.objects.filter(
            date__gte=start_date, date__lte=today, status="completed"
        ).values("date").annotate(
            total=Sum("grand_total"), count=Count("id")
        ).order_by("date")

        return Response({"results": list(sales)})

    @action(detail=False, methods=["get"])
    def top_products(self, request):
        """Top 10 products by sales quantity."""
        from apps.sales.models import SaleLine

        top = SaleLine.objects.values("product__id", "product__name", "product__sku").annotate(
            total_qty=Sum("quantity")
        ).order_by("-total_qty")[:10]

        return Response({"results": list(top)})

    @action(detail=False, methods=["get"])
    def recent_sales(self, request):
        """Recent 10 sales."""
        sales = Sale.objects.filter(status="completed").select_related(
            "customer", "created_by"
        ).order_by("-date")[:10].values(
            "id", "invoice_no", "date", "customer__name", "grand_total", "payment_status"
        )
        return Response({"results": list(sales)})

    @action(detail=False, methods=["get"])
    def recent_purchases(self, request):
        """Recent 10 purchases."""
        from apps.purchases.models import Purchase

        purchases = Purchase.objects.filter(status="completed").select_related(
            "supplier", "created_by"
        ).order_by("-date")[:10].values(
            "id", "purchase_no", "date", "supplier__name", "grand_total", "payment_status"
        )
        return Response({"results": list(purchases)})

    @action(detail=False, methods=["get"])
    def low_stock(self, request):
        """Products with low stock."""
        from apps.catalog.models import Product

        low_stock = Product.objects.filter(
            is_active=True,
        ).annotate(
            total_stock_kg=Sum("stock_entries__quantity_in_kg")
        ).filter(
            total_stock_kg__lt=F("min_stock")
        ).values("id", "sku", "name", "total_stock_kg", "min_stock").order_by("total_stock_kg")

        return Response({"results": list(low_stock)})
