"""Dashboard endpoints — read-only aggregations for the main dashboard."""

from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.constants import Permission
from apps.core.permissions import HasPermission
from apps.sales.models import PaymentMode, Sale, SaleLine


def _price_per_canonical_unit(product) -> Decimal:
    """
    `retail_price` is quoted per `base_unit` (per bag, per gram, ...) but
    `Stock.quantity` is always held in the canonical unit (kilograms for
    weight-based products). Multiplying them directly — as `min_stock` vs.
    `total_stock` already warns about via `min_stock_canonical` — silently
    produces a valuation that's off by the bag weight or the gram/kg factor.
    """
    if not product.is_weight_based:
        return product.retail_price
    if product.base_unit == "bag":
        return product.retail_price / (product.bag_weight_kg or Decimal("1"))
    if product.base_unit == "g":
        return product.retail_price * Decimal("1000")
    return product.retail_price  # already kilograms


class DashboardViewSet(viewsets.ViewSet):
    """Dashboard summary endpoints."""

    permission_classes = [HasPermission]
    required_permission = Permission.DASHBOARD_VIEW

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Overall dashboard summary — matches the frontend's `DashboardSummary`."""
        from apps.accounting.models import Expense
        from apps.catalog.models import Product
        from apps.parties.models import Customer, Supplier
        from apps.purchases.models import Purchase

        today = timezone.now().date()

        sales_today = Sale.objects.filter(date__date=today, status="completed")
        today_sales_total = sales_today.aggregate(total=Sum("grand_total"))["total"] or Decimal("0")
        today_purchases_total = Purchase.objects.filter(
            date=today, status="completed"
        ).aggregate(total=Sum("grand_total"))["total"] or Decimal("0")
        cash_sales_total = sales_today.filter(payment_mode=PaymentMode.CASH).aggregate(
            total=Sum("grand_total")
        )["total"] or Decimal("0")
        credit_sales_total = sales_today.exclude(payment_mode=PaymentMode.CASH).aggregate(
            total=Sum("grand_total")
        )["total"] or Decimal("0")
        today_expenses_total = Expense.objects.filter(date=today).aggregate(
            total=Sum("amount")
        )["total"] or Decimal("0")

        today_lines = SaleLine.objects.filter(
            sale__date__date=today, sale__status="completed"
        ).select_related("product")
        today_cost = sum(
            (line.quantity * (line.product.purchase_price or Decimal("0")) for line in today_lines),
            Decimal("0"),
        )
        today_profit = today_sales_total - today_cost

        stocked_products = Product.objects.filter(is_active=True).annotate(
            total_stock=Sum("stock_entries__quantity")
        )
        inventory_value = sum(
            ((p.total_stock or Decimal("0")) * _price_per_canonical_unit(p) for p in stocked_products),
            Decimal("0"),
        )
        low_stock_count = sum(
            1 for p in stocked_products if (p.total_stock or Decimal("0")) < p.min_stock_canonical
        )
        out_of_stock_count = sum(1 for p in stocked_products if not p.total_stock)

        pending_receivables = Customer.objects.aggregate(
            total=Sum("outstanding_balance")
        )["total"] or Decimal("0")
        pending_payables = Supplier.objects.aggregate(
            total=Sum("outstanding_payable")
        )["total"] or Decimal("0")

        return Response({
            "todaySales": today_sales_total,
            "todayPurchases": today_purchases_total,
            "todayProfit": today_profit,
            "todayExpenses": today_expenses_total,
            "cashSales": cash_sales_total,
            "creditSales": credit_sales_total,
            "inventoryValue": inventory_value,
            "lowStockCount": low_stock_count,
            "outOfStockCount": out_of_stock_count,
            "pendingReceivables": pending_receivables,
            "pendingPayables": pending_payables,
        })

    @action(detail=False, methods=["get"], url_path="sales-trend")
    def sales_trend(self, request):
        """Sales vs. purchases trend over the last 30 days."""
        from apps.purchases.models import Purchase

        today = timezone.now().date()
        start_date = today - timedelta(days=30)

        sales_by_day = dict(
            Sale.objects.filter(date__date__gte=start_date, date__date__lte=today, status="completed")
            .annotate(day=TruncDate("date"))
            .values("day")
            .annotate(total=Sum("grand_total"))
            .values_list("day", "total")
        )
        purchases_by_day = dict(
            Purchase.objects.filter(date__gte=start_date, date__lte=today, status="completed")
            .values("date")
            .annotate(total=Sum("grand_total"))
            .values_list("date", "total")
        )

        results = []
        for offset in range(31):
            day = start_date + timedelta(days=offset)
            results.append({
                "label": day.strftime("%b %d"),
                "sales": sales_by_day.get(day) or Decimal("0"),
                "purchases": purchases_by_day.get(day) or Decimal("0"),
            })

        return Response(results)

    @action(detail=False, methods=["get"], url_path="top-products")
    def top_products(self, request):
        """Top 10 products by revenue over the last 30 days."""
        today = timezone.now().date()
        start_date = today - timedelta(days=30)

        top = (
            SaleLine.objects.filter(
                sale__date__date__gte=start_date, sale__date__date__lte=today, sale__status="completed"
            )
            .values("product__id", "product__name")
            .annotate(units_sold=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue")[:10]
        )

        results = [
            {
                "id": row["product__id"],
                "name": row["product__name"],
                "unitsSold": row["units_sold"] or Decimal("0"),
                "revenue": row["revenue"] or Decimal("0"),
            }
            for row in top
        ]
        return Response(results)

    @action(detail=False, methods=["get"], url_path="recent-sales")
    def recent_sales(self, request):
        """Recent 10 sales."""
        sales = Sale.objects.filter(status="completed").select_related("customer").order_by("-date")[:10]
        results = [
            {
                "id": s.id,
                "invoiceNo": s.invoice_no,
                "customer": s.customer.name if s.customer else "Walk-in",
                "amount": s.grand_total,
                "paymentType": "cash" if s.payment_mode == PaymentMode.CASH else "credit",
                "status": s.payment_status,
                "createdAt": s.date.isoformat(),
            }
            for s in sales
        ]
        return Response(results)

    @action(detail=False, methods=["get"], url_path="recent-purchases")
    def recent_purchases(self, request):
        """Recent 10 purchases."""
        from apps.purchases.models import Purchase

        purchases = (
            Purchase.objects.filter(status="completed").select_related("supplier").order_by("-date")[:10]
        )
        results = [
            {
                "id": p.id,
                "purchaseNo": p.purchase_no,
                "supplier": p.supplier.name if p.supplier else "",
                "amount": p.grand_total,
                "status": p.payment_status,
                "createdAt": p.date.isoformat(),
            }
            for p in purchases
        ]
        return Response(results)

    @action(detail=False, methods=["get"], url_path="low-stock")
    def low_stock(self, request):
        """Products at or below their minimum stock threshold."""
        from apps.catalog.models import Product

        products = Product.objects.filter(is_active=True).annotate(
            total_stock=Sum("stock_entries__quantity")
        )
        results = [
            {
                "id": p.id,
                "name": p.name,
                "stock": p.total_stock or Decimal("0"),
                "unit": p.base_unit,
                "minStock": p.min_stock_canonical,
            }
            for p in products
            if (p.total_stock or Decimal("0")) < p.min_stock_canonical
        ]
        results.sort(key=lambda row: row["stock"])
        return Response(results)
