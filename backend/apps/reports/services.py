"""
Report aggregations — pure functions over a `(start, end)` inclusive date
range, reused by both the period-driven `ReportsViewSet.sales()` action and
the report registry (`registry.py`).

COGS is computed with a DB-side expression (`Sum(F("quantity") * F("product__purchase_price"))`)
rather than iterating rows in Python, so this stays correct and fast
regardless of how wide the period is (a year of sale lines is a single
aggregate query, not a Python loop).
"""

from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, DecimalField, F, Q, Sum
from django.db.models.functions import Coalesce, ExtractHour, TruncDate
from django.utils import timezone

from apps.accounting.models import Expense, ExpenseCategory, Income
from apps.catalog.models import Product
from apps.purchases.models import Purchase
from apps.sales.models import PaymentMode, Sale, SaleLine

ZERO = Decimal("0")


def _sale_lines(start: date, end: date):
    return SaleLine.objects.filter(
        sale__date__date__gte=start, sale__date__date__lte=end, sale__status="completed"
    )


def _sales(start: date, end: date):
    return Sale.objects.filter(date__date__gte=start, date__date__lte=end, status="completed")


def _purchases(start: date, end: date):
    return Purchase.objects.filter(date__gte=start, date__lte=end, status="completed")


def _cost_of_goods_sold(start: date, end: date) -> Decimal:
    """Sum of `quantity * purchase_price` across every completed sale line in range."""
    result = _sale_lines(start, end).aggregate(
        cost=Coalesce(
            Sum(F("quantity") * F("product__purchase_price"), output_field=DecimalField()),
            Decimal("0"),
        )
    )
    return result["cost"] or ZERO


def summary(start: date, end: date) -> dict:
    sales = _sales(start, end)
    total_sales = sales.aggregate(total=Coalesce(Sum("grand_total"), ZERO))["total"] or ZERO
    invoice_count = sales.count()
    total_purchases = _purchases(start, end).aggregate(
        total=Coalesce(Sum("grand_total"), ZERO)
    )["total"] or ZERO
    total_expenses = Expense.objects.filter(date__gte=start, date__lte=end).aggregate(
        total=Coalesce(Sum("amount"), ZERO)
    )["total"] or ZERO
    other_income = Income.objects.filter(date__gte=start, date__lte=end).aggregate(
        total=Coalesce(Sum("amount"), ZERO)
    )["total"] or ZERO

    cogs = _cost_of_goods_sold(start, end)
    gross_profit = total_sales - cogs
    net_profit = gross_profit - total_expenses + other_income
    margin_percent = (gross_profit / total_sales * 100) if total_sales else ZERO
    average_sale = (total_sales / invoice_count) if invoice_count else ZERO

    return {
        "total_sales": total_sales,
        "total_purchases": total_purchases,
        "gross_profit": gross_profit,
        "total_expenses": total_expenses,
        "net_profit": net_profit,
        "margin_percent": margin_percent,
        "invoice_count": invoice_count,
        "average_sale": average_sale,
    }


def trend(start: date, end: date) -> list[dict]:
    """Day-bucketed sales/purchases/profit across the period."""
    sales_by_day = dict(
        _sales(start, end)
        .annotate(day=TruncDate("date"))
        .values("day")
        .annotate(total=Sum("grand_total"))
        .values_list("day", "total")
    )
    purchases_by_day = dict(
        _purchases(start, end).values("date").annotate(total=Sum("grand_total")).values_list("date", "total")
    )
    cost_by_day = dict(
        _sale_lines(start, end)
        .annotate(day=TruncDate("sale__date"))
        .values("day")
        .annotate(cost=Sum(F("quantity") * F("product__purchase_price"), output_field=DecimalField()))
        .values_list("day", "cost")
    )

    results = []
    day = start
    while day <= end:
        sales_total = sales_by_day.get(day) or ZERO
        cost_total = cost_by_day.get(day) or ZERO
        results.append({
            "label": day.strftime("%b %d"),
            "sales": sales_total,
            "purchases": purchases_by_day.get(day) or ZERO,
            "profit": sales_total - cost_total,
        })
        day += timedelta(days=1)
    return results


def categories_breakdown(start: date, end: date) -> list[dict]:
    rows = (
        _sale_lines(start, end)
        .values("product__category__name")
        .annotate(revenue=Sum("line_total"), units=Sum("quantity"))
        .order_by("-revenue")
    )
    return [
        {
            "category": row["product__category__name"] or "Uncategorized",
            "revenue": row["revenue"] or ZERO,
            "units": row["units"] or ZERO,
        }
        for row in rows
    ]


def _product_performance(start: date, end: date, *, ascending: bool, n: int) -> list[dict]:
    """
    Top/slow products by revenue. Uses a LEFT OUTER JOIN (via a `filter=`
    conditional aggregate on `Product`, not an INNER join on `SaleLine`) so
    products with zero sales in the period still appear for the "slow" side.
    """
    period_filter = Q(
        sale_lines__sale__date__date__gte=start,
        sale_lines__sale__date__date__lte=end,
        sale_lines__sale__status="completed",
    )
    rows = (
        Product.objects.filter(is_active=True)
        .annotate(
            units_sold=Coalesce(Sum("sale_lines__quantity", filter=period_filter), ZERO),
            revenue=Coalesce(Sum("sale_lines__line_total", filter=period_filter), ZERO),
            cost=Coalesce(
                Sum(
                    F("sale_lines__quantity") * F("purchase_price"),
                    filter=period_filter,
                    output_field=DecimalField(),
                ),
                ZERO,
            ),
        )
        .order_by("revenue" if ascending else "-revenue")[:n]
    )
    return [
        {
            "id": p.id,
            "name": p.name,
            "sku": p.sku,
            "units_sold": p.units_sold,
            "revenue": p.revenue,
            "profit": p.revenue - p.cost,
        }
        for p in rows
    ]


def top_products(start: date, end: date, n: int = 10) -> list[dict]:
    return _product_performance(start, end, ascending=False, n=n)


def slow_products(start: date, end: date, n: int = 10) -> list[dict]:
    return _product_performance(start, end, ascending=True, n=n)


def expiry_alerts(start: date, end: date, horizon_days: int = 30) -> list[dict]:
    """
    Products expiring within `horizon_days` of today.

    Unlike every other report function here, this one deliberately ignores
    `(start, end)` — "expiring soon" is a forward-looking alert anchored on
    today, not a historical window — but keeps the same signature so it slots
    into the generic `GET /reports/{key}/?period=...` registry dispatch
    without a special case in `views.py`.
    """
    today = timezone.localdate()
    horizon = today + timedelta(days=horizon_days)
    products = (
        Product.objects.filter(is_active=True, expiry_date__isnull=False, expiry_date__lte=horizon)
        .order_by("expiry_date")
        .values("id", "sku", "name", "expiry_date", "batch_number")
    )
    return [
        {
            **p,
            "days_remaining": (p["expiry_date"] - today).days,
        }
        for p in products
    ]


def profit_loss(start: date, end: date) -> dict:
    total_sales = _sales(start, end).aggregate(total=Coalesce(Sum("grand_total"), ZERO))["total"] or ZERO
    cogs = _cost_of_goods_sold(start, end)
    gross_profit = total_sales - cogs

    expense_rows = (
        Expense.objects.filter(date__gte=start, date__lte=end)
        .values("category")
        .annotate(amount=Sum("amount"))
        .order_by("-amount")
    )
    expense_labels = dict(ExpenseCategory.choices)
    expenses = [
        {"category": expense_labels.get(row["category"], row["category"]), "amount": row["amount"] or ZERO}
        for row in expense_rows
    ]
    total_expenses = sum((row["amount"] for row in expenses), ZERO)

    other_income = Income.objects.filter(date__gte=start, date__lte=end).aggregate(
        total=Coalesce(Sum("amount"), ZERO)
    )["total"] or ZERO
    net_profit = gross_profit - total_expenses + other_income

    return {
        "revenue": total_sales,
        "cost_of_goods_sold": cogs,
        "gross_profit": gross_profit,
        "expenses": expenses,
        "total_expenses": total_expenses,
        "other_income": other_income,
        "net_profit": net_profit,
    }


def top_customers(start: date, end: date, n: int = 10) -> list[dict]:
    """Highest-revenue customers in the period (walk-ins, with no customer, excluded)."""
    rows = (
        _sales(start, end)
        .exclude(customer__isnull=True)
        .values("customer__id", "customer__customer_code", "customer__name")
        .annotate(revenue=Sum("grand_total"), invoice_count=Count("id"))
        .order_by("-revenue")[:n]
    )
    return [
        {
            "id": row["customer__id"],
            "customer_code": row["customer__customer_code"],
            "name": row["customer__name"],
            "revenue": row["revenue"] or ZERO,
            "invoice_count": row["invoice_count"],
        }
        for row in rows
    ]


def cash_credit_split(start: date, end: date) -> list[dict]:
    """Sales revenue broken down by payment mode."""
    rows = (
        _sales(start, end)
        .values("payment_mode")
        .annotate(total=Sum("grand_total"), invoice_count=Count("id"))
        .order_by("-total")
    )
    labels = dict(PaymentMode.choices)
    return [
        {
            "payment_mode": labels.get(row["payment_mode"], row["payment_mode"]),
            "total": row["total"] or ZERO,
            "invoice_count": row["invoice_count"],
        }
        for row in rows
    ]


def tax_summary(start: date, end: date) -> list[dict]:
    """Day-bucketed tax collected on sales vs. tax paid on purchases."""
    sales_tax_by_day = dict(
        _sales(start, end)
        .annotate(day=TruncDate("date"))
        .values("day")
        .annotate(tax=Sum("tax_amount"))
        .values_list("day", "tax")
    )
    purchase_tax_by_day = dict(
        _purchases(start, end).values("date").annotate(tax=Sum("tax_amount")).values_list("date", "tax")
    )
    results = []
    day = start
    while day <= end:
        results.append({
            "label": day.strftime("%b %d"),
            "sales_tax": sales_tax_by_day.get(day) or ZERO,
            "purchase_tax": purchase_tax_by_day.get(day) or ZERO,
        })
        day += timedelta(days=1)
    return results


def discount_summary(start: date, end: date) -> list[dict]:
    """Day-bucketed discount given on sales."""
    rows = dict(
        _sales(start, end)
        .annotate(day=TruncDate("date"))
        .values("day")
        .annotate(discount=Sum("discount_total"))
        .values_list("day", "discount")
    )
    results = []
    day = start
    while day <= end:
        results.append({"label": day.strftime("%b %d"), "discount_total": rows.get(day) or ZERO})
        day += timedelta(days=1)
    return results


def hourly_sales(start: date, end: date) -> list[dict]:
    """Revenue by hour-of-day across the period — surfaces peak trading hours."""
    rows = {
        row["hour"]: row
        for row in (
            _sales(start, end)
            .annotate(hour=ExtractHour("date"))
            .values("hour")
            .annotate(total=Sum("grand_total"), invoice_count=Count("id"))
        )
    }
    return [
        {
            "hour": hour,
            "label": f"{hour:02d}:00",
            "total": (rows.get(hour) or {}).get("total") or ZERO,
            "invoice_count": (rows.get(hour) or {}).get("invoice_count") or 0,
        }
        for hour in range(24)
    ]


def stock_aging(start: date, end: date) -> list[dict]:
    """
    Days since each product/warehouse position last moved.

    Like `expiry_alerts`, this deliberately ignores `(start, end)` — aging is
    a point-in-time snapshot of current stock, not a historical window — but
    keeps the same signature to fit the registry's generic dispatch.
    """
    from apps.inventory.models import Stock

    today = timezone.localdate()
    rows = (
        Stock.objects.filter(quantity__gt=0, product__is_active=True)
        .select_related("product", "warehouse")
        .order_by("last_movement_at")
    )
    results = []
    for stock in rows:
        # `last_movement_at`/`created_at` are timezone-aware UTC — `.date()`
        # directly would silently drift a day off from `today` (localdate)
        # near local midnight; localize first so both sides agree.
        last_dt = timezone.localtime(stock.last_movement_at or stock.created_at).date()
        results.append({
            "product": stock.product.name,
            "sku": stock.product.sku,
            "warehouse": stock.warehouse.name,
            "quantity": stock.quantity,
            "days_since_movement": (today - last_dt).days,
        })
    return results


def outstanding_customers(start: date, end: date) -> list[dict]:
    """Regular customers currently carrying a receivable balance — a snapshot, not period-scoped."""
    from apps.parties.models import Customer

    rows = (
        Customer.objects.filter(is_active=True, outstanding_balance__gt=0)
        .order_by("-outstanding_balance")
        .values("id", "customer_code", "name", "outstanding_balance", "credit_limit")
    )
    return list(rows)


def outstanding_suppliers(start: date, end: date) -> list[dict]:
    """Suppliers currently owed money — a snapshot, not period-scoped."""
    from apps.parties.models import Supplier

    rows = (
        Supplier.objects.filter(is_active=True, outstanding_payable__gt=0)
        .order_by("-outstanding_payable")
        .values("id", "supplier_code", "name", "outstanding_payable")
    )
    return list(rows)


def inactive_customers(start: date, end: date) -> list[dict]:
    """Regular customers with no completed sale in the period."""
    from apps.parties.models import Customer, CustomerType

    active_ids = (
        _sales(start, end).exclude(customer__isnull=True).values_list("customer_id", flat=True).distinct()
    )
    rows = (
        Customer.objects.filter(is_active=True, customer_type=CustomerType.REGULAR)
        .exclude(id__in=active_ids)
        .order_by("name")
        .values("id", "customer_code", "name", "outstanding_balance")
    )
    return list(rows)


def vip_customers(start: date, end: date) -> list[dict]:
    """Customers flagged VIP — a snapshot, not period-scoped."""
    from apps.parties.models import Customer, CustomerSegment

    rows = (
        Customer.objects.filter(is_active=True, segment=CustomerSegment.VIP)
        .order_by("name")
        .values("id", "customer_code", "name", "outstanding_balance", "credit_limit")
    )
    return list(rows)


def purchase_summary_by_supplier(start: date, end: date) -> list[dict]:
    """Total purchases per supplier in the period."""
    rows = (
        _purchases(start, end)
        .values("supplier__id", "supplier__supplier_code", "supplier__name")
        .annotate(total=Sum("grand_total"), purchase_count=Count("id"))
        .order_by("-total")
    )
    return [
        {
            "id": row["supplier__id"],
            "supplier_code": row["supplier__supplier_code"],
            "name": row["supplier__name"],
            "total": row["total"] or ZERO,
            "purchase_count": row["purchase_count"],
        }
        for row in rows
    ]
