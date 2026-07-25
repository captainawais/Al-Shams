"""Reports app tests — period resolution and aggregation correctness."""

from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.accounting.models import Expense, ExpenseCategory, Income, IncomeCategory
from apps.parties.models import CustomerSegment
from apps.reports import services
from apps.reports.period import resolve_period
from apps.sales.models import Sale, SaleLine


class TestResolvePeriod:
    def test_today(self):
        today = date(2026, 7, 18)
        assert resolve_period("today", today) == (today, today)

    def test_week_starts_on_monday(self):
        # 2026-07-18 is a Saturday.
        today = date(2026, 7, 18)
        start, end = resolve_period("week", today)
        assert start == date(2026, 7, 13)  # Monday
        assert end == today

    def test_month_starts_on_the_1st(self):
        today = date(2026, 7, 18)
        assert resolve_period("month", today) == (date(2026, 7, 1), today)

    def test_quarter_starts_on_quarter_boundary(self):
        # July is in Q3 (Jul-Sep) -> quarter start is July 1st.
        today = date(2026, 8, 15)
        assert resolve_period("quarter", today) == (date(2026, 7, 1), today)

    def test_year_starts_on_jan_1st(self):
        today = date(2026, 7, 18)
        assert resolve_period("year", today) == (date(2026, 1, 1), today)

    def test_unknown_period_raises(self):
        with pytest.raises(ValueError):
            resolve_period("decade")


@pytest.mark.django_db
class TestReportServices:
    def _make_sale(self, *, customer, product, quantity, unit_price, grand_total):
        sale = Sale.objects.create(
            customer=customer,
            payment_mode="cash",
            payment_status="paid",
            status="completed",
            subtotal=grand_total,
            discount_total=Decimal("0"),
            tax_rate=Decimal("0"),
            tax_amount=Decimal("0"),
            grand_total=grand_total,
            paid_amount=grand_total,
            balance_due=Decimal("0"),
        )
        SaleLine.objects.create(
            sale=sale, product=product, unit="kg", quantity=quantity,
            unit_price=unit_price, discount=Decimal("0"), line_total=grand_total,
        )
        return sale

    def test_summary_computes_cogs_based_gross_profit(self, customer, product):
        product.purchase_price = Decimal("100.00")
        product.save(update_fields=["purchase_price"])

        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("2"), unit_price=Decimal("250.00"), grand_total=Decimal("500.00"),
        )

        result = services.summary(today, today)

        assert result["total_sales"] == Decimal("500.00")
        # COGS = 2 * 100 = 200; gross profit = 500 - 200 = 300.
        assert result["gross_profit"] == Decimal("300.00")
        assert result["invoice_count"] == 1
        assert result["average_sale"] == Decimal("500.00")

    def test_trend_buckets_by_calendar_day(self, customer, product):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("1"), unit_price=Decimal("200.00"), grand_total=Decimal("200.00"),
        )

        rows = services.trend(today, today)

        assert len(rows) == 1
        assert rows[0]["sales"] == Decimal("200.00")

    def test_categories_breakdown_groups_by_product_category(self, customer, product, category):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("1"), unit_price=Decimal("150.00"), grand_total=Decimal("150.00"),
        )

        rows = services.categories_breakdown(today, today)

        assert len(rows) == 1
        assert rows[0]["category"] == category.name
        assert rows[0]["revenue"] == Decimal("150.00")

    def test_top_products_ranks_by_revenue(self, customer, product):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("3"), unit_price=Decimal("100.00"), grand_total=Decimal("300.00"),
        )

        rows = services.top_products(today, today)

        assert rows[0]["id"] == product.id
        assert rows[0]["revenue"] == Decimal("300.00")
        assert rows[0]["units_sold"] == Decimal("3.000")

    def test_slow_products_includes_products_with_zero_sales(self, customer, product):
        """A product with NO sales in the period must still appear (LEFT JOIN,
        not an inner join that would silently drop it)."""
        today = timezone.localdate()
        yesterday = today - timedelta(days=1)
        # Sale is outside the queried period.
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("1"), unit_price=Decimal("100.00"), grand_total=Decimal("100.00"),
        )

        rows = services.slow_products(yesterday, yesterday)

        matching = [r for r in rows if r["id"] == product.id]
        assert len(matching) == 1
        assert matching[0]["units_sold"] == Decimal("0")
        assert matching[0]["revenue"] == Decimal("0")

    def test_profit_loss_itemizes_expenses_by_category(self, customer, product):
        today = timezone.localdate()
        product.purchase_price = Decimal("50.00")
        product.save(update_fields=["purchase_price"])
        self._make_sale(
            customer=customer, product=product,
            quantity=Decimal("2"), unit_price=Decimal("100.00"), grand_total=Decimal("200.00"),
        )
        Expense.objects.create(
            category=ExpenseCategory.RENT, amount=Decimal("50.00"), date=today, description="Rent"
        )
        Income.objects.create(
            category=IncomeCategory.INTEREST, amount=Decimal("10.00"), date=today, description="Interest"
        )

        result = services.profit_loss(today, today)

        assert result["revenue"] == Decimal("200.00")
        assert result["cost_of_goods_sold"] == Decimal("100.00")
        assert result["gross_profit"] == Decimal("100.00")
        assert result["expenses"] == [{"category": "Rent", "amount": Decimal("50.00")}]
        assert result["total_expenses"] == Decimal("50.00")
        assert result["other_income"] == Decimal("10.00")
        assert result["net_profit"] == Decimal("60.00")


@pytest.mark.django_db
class TestExpiryAlerts:
    def test_lists_products_expiring_within_the_default_horizon(self, category):
        from apps.catalog.models import Product

        soon = Product.objects.create(
            sku="EXP-SOON", name="Yogurt", category=category, base_unit="piece",
            expiry_date=date.today() + timedelta(days=5), batch_number="B-100",
        )
        far = Product.objects.create(
            sku="EXP-FAR", name="Canned Beans", category=category, base_unit="piece",
            expiry_date=date.today() + timedelta(days=200),
        )
        Product.objects.create(sku="EXP-NONE", name="Hardware Bolt", category=category, base_unit="piece")

        rows = services.expiry_alerts(date.today(), date.today())
        ids = {r["id"] for r in rows}

        assert soon.id in ids
        assert far.id not in ids
        matching = next(r for r in rows if r["id"] == soon.id)
        assert matching["batch_number"] == "B-100"
        assert matching["days_remaining"] == 5

    def test_already_expired_products_still_surface(self, category):
        from apps.catalog.models import Product

        expired = Product.objects.create(
            sku="EXP-PAST", name="Old Milk", category=category, base_unit="piece",
            expiry_date=date.today() - timedelta(days=2),
        )

        rows = services.expiry_alerts(date.today(), date.today())

        matching = next(r for r in rows if r["id"] == expired.id)
        assert matching["days_remaining"] == -2


@pytest.mark.django_db
class TestReportRegistryExpansion:
    """P3.4 — the ~11 additional registry report functions."""

    def _make_sale(self, *, customer, product, grand_total, payment_mode="cash", tax_amount=None,
                    discount_total=None, when=None):
        sale = Sale.objects.create(
            customer=customer,
            date=when or timezone.now(),
            payment_mode=payment_mode,
            payment_status="paid",
            status="completed",
            subtotal=grand_total,
            discount_total=discount_total or Decimal("0"),
            tax_rate=Decimal("0"),
            tax_amount=tax_amount or Decimal("0"),
            grand_total=grand_total,
            paid_amount=grand_total,
            balance_due=Decimal("0"),
        )
        SaleLine.objects.create(
            sale=sale, product=product, unit="kg", quantity=Decimal("1"),
            unit_price=grand_total, discount=Decimal("0"), line_total=grand_total,
        )
        return sale

    def test_top_customers_ranks_by_revenue(self, customer, product):
        today = timezone.localdate()
        self._make_sale(customer=customer, product=product, grand_total=Decimal("400.00"))

        rows = services.top_customers(today, today)

        assert rows[0]["id"] == customer.id
        assert rows[0]["revenue"] == Decimal("400.00")
        assert rows[0]["invoice_count"] == 1

    def test_cash_credit_split_groups_by_payment_mode(self, customer, product):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product, grand_total=Decimal("100.00"), payment_mode="cash"
        )
        self._make_sale(
            customer=customer, product=product, grand_total=Decimal("50.00"), payment_mode="credit"
        )

        rows = services.cash_credit_split(today, today)
        by_mode = {r["payment_mode"]: r for r in rows}

        assert by_mode["Cash"]["total"] == Decimal("100.00")
        assert by_mode["Credit"]["total"] == Decimal("50.00")

    def test_tax_summary_buckets_by_day(self, customer, product):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product, grand_total=Decimal("110.00"), tax_amount=Decimal("10.00")
        )

        rows = services.tax_summary(today, today)

        assert len(rows) == 1
        assert rows[0]["sales_tax"] == Decimal("10.00")
        assert rows[0]["purchase_tax"] == Decimal("0")

    def test_discount_summary_buckets_by_day(self, customer, product):
        today = timezone.localdate()
        self._make_sale(
            customer=customer, product=product, grand_total=Decimal("90.00"), discount_total=Decimal("10.00")
        )

        rows = services.discount_summary(today, today)

        assert len(rows) == 1
        assert rows[0]["discount_total"] == Decimal("10.00")

    def test_hourly_sales_buckets_by_hour(self, customer, product):
        today = timezone.localdate()
        nine_am = timezone.make_aware(datetime.combine(today, datetime.min.time()) + timedelta(hours=9))
        self._make_sale(customer=customer, product=product, grand_total=Decimal("75.00"), when=nine_am)

        rows = services.hourly_sales(today, today)

        assert len(rows) == 24
        hour_row = next(r for r in rows if r["hour"] == 9)
        assert hour_row["total"] == Decimal("75.00")
        assert hour_row["invoice_count"] == 1
        other_row = next(r for r in rows if r["hour"] == 10)
        assert other_row["total"] == Decimal("0")

    def test_stock_aging_reports_days_since_last_movement(self, product, warehouse):
        from apps.inventory.models import Stock

        old_movement = timezone.now() - timedelta(days=10)
        Stock.objects.create(
            product=product, warehouse=warehouse, quantity=Decimal("5"), last_movement_at=old_movement
        )

        rows = services.stock_aging(date.today(), date.today())

        matching = next(r for r in rows if r["sku"] == product.sku)
        assert matching["days_since_movement"] == 10
        assert matching["quantity"] == Decimal("5")

    def test_outstanding_customers_lists_only_positive_balances(self, customer):
        customer.outstanding_balance = Decimal("500.00")
        customer.save(update_fields=["outstanding_balance"])

        rows = services.outstanding_customers(date.today(), date.today())

        assert any(r["id"] == customer.id for r in rows)

    def test_outstanding_customers_excludes_zero_balance(self, customer):
        rows = services.outstanding_customers(date.today(), date.today())
        assert not any(r["id"] == customer.id for r in rows)

    def test_outstanding_suppliers_lists_only_positive_balances(self, supplier):
        supplier.outstanding_payable = Decimal("1200.00")
        supplier.save(update_fields=["outstanding_payable"])

        rows = services.outstanding_suppliers(date.today(), date.today())

        assert any(r["id"] == supplier.id for r in rows)

    def test_inactive_customers_excludes_customers_with_sales_in_period(self, customer, product):
        today = timezone.localdate()
        self._make_sale(customer=customer, product=product, grand_total=Decimal("50.00"))

        rows = services.inactive_customers(today, today)

        assert not any(r["id"] == customer.id for r in rows)

    def test_inactive_customers_includes_customers_without_sales(self, customer):
        today = timezone.localdate()
        rows = services.inactive_customers(today, today)
        assert any(r["id"] == customer.id for r in rows)

    def test_vip_customers_filters_by_segment(self, customer):
        customer.segment = CustomerSegment.VIP
        customer.save(update_fields=["segment"])

        rows = services.vip_customers(date.today(), date.today())

        assert any(r["id"] == customer.id for r in rows)

    def test_vip_customers_excludes_non_vip(self, customer):
        rows = services.vip_customers(date.today(), date.today())
        assert not any(r["id"] == customer.id for r in rows)

    def test_purchase_summary_by_supplier_groups_by_supplier(self, supplier, warehouse, product):
        from apps.purchases.services import ReceiptLine, receipt

        today = timezone.localdate()
        receipt(
            supplier=supplier, warehouse=warehouse,
            lines=[
                ReceiptLine(
                    product=product, unit="kg", quantity=Decimal("10"), unit_price=Decimal("100.00")
                )
            ],
            order_discount=Decimal("0"), tax_rate=Decimal("0"),
            paid_amount=Decimal("0"), payment_mode="credit", date=today,
        )

        rows = services.purchase_summary_by_supplier(today, today)

        matching = next(r for r in rows if r["id"] == supplier.id)
        assert matching["total"] == Decimal("1000.00")
        assert matching["purchase_count"] == 1
