"""Dashboard endpoint tests.

These lock in real bugs found during v1.0.2 acceptance testing:
- `Sale.date` is a DateTimeField, so filtering it with a bare `date` (as
  `Purchase.date`, a plain DateField, can be) silently matched nothing —
  "Today's Sales" always showed zero regardless of real sales made that day.
- `stock_entries__quantity_in_kg` does not exist on `Stock` (the field is
  `quantity`) — `low_stock` crashed with a 500 on every call.
- The frontend's `endpoints.ts` calls hyphenated paths (`sales-trend`,
  `top-products`, ...) but DRF's `@action` default url_path is the method
  name verbatim (underscored) — every dashboard sub-panel 404'd.
- `Stock.quantity` is always canonical kilograms, but `retail_price`/
  `min_stock` are quoted per `base_unit` (e.g. per bag) — comparing/
  multiplying them directly (as the pre-existing `min_stock_canonical`
  property already exists specifically to avoid) inflated `inventoryValue`
  by the bag weight and could mis-flag low-stock products.
"""

from datetime import date
from decimal import Decimal

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.dashboard.views import DashboardViewSet


@pytest.fixture
def owner_user(db):
    from apps.accounts.models import User

    # get_or_create rather than create_user: this suite's sqlite ":memory:"
    # setup does not roll back between tests in the same session (nor across
    # test files run together), so a fixture that unconditionally creates a
    # fixed username collides with the same fixture defined elsewhere (see
    # apps/catalog/test_views.py).
    user, created = User.objects.get_or_create(
        username="owner", defaults={"email": "owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("x")
        user.save()
    return user


@pytest.mark.django_db
class TestDashboardSummary:
    def test_summary_counts_sales_made_today(self, owner_user, customer, product, warehouse):
        """A sale created with `timezone.now()` (a real timestamp, not
        midnight) must still be counted as "today" — this is exactly the
        DateTimeField-vs-date comparison bug."""
        from apps.sales.models import Sale, SaleLine

        sale = Sale.objects.create(
            customer=customer,
            payment_mode="cash",
            payment_status="paid",
            status="completed",
            subtotal=Decimal("500.00"),
            discount_total=Decimal("0"),
            tax_rate=Decimal("0"),
            tax_amount=Decimal("0"),
            grand_total=Decimal("500.00"),
            paid_amount=Decimal("500.00"),
            balance_due=Decimal("0"),
        )
        SaleLine.objects.create(
            sale=sale, product=product, unit="kg", quantity=Decimal("2"),
            unit_price=Decimal("250.00"), discount=Decimal("0"), line_total=Decimal("500.00"),
        )

        request = APIRequestFactory().get("/api/v1/dashboard/summary/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "summary"})(request)

        assert response.status_code == 200
        assert response.data["todaySales"] == Decimal("500.00")
        assert response.data["cashSales"] == Decimal("500.00")

    def test_low_stock_does_not_crash_and_uses_real_field_name(self, owner_user, product, warehouse):
        """Regression test for the `quantity_in_kg` field-name typo (500 error
        on every call)."""
        product.min_stock = Decimal("999999")
        product.save(update_fields=["min_stock"])

        request = APIRequestFactory().get("/api/v1/dashboard/low_stock/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "low_stock"})(request)

        assert response.status_code == 200
        assert any(row["id"] == product.id for row in response.data)

    def test_inventory_value_accounts_for_bag_weight(self, owner_user, category, warehouse):
        """A bag-tracked product's stock is stored in kilograms, but its
        price is quoted per bag — `inventoryValue` must divide by the bag
        weight before multiplying, not use the raw kg figure directly."""
        from apps.catalog.models import Product
        from apps.inventory.models import Stock

        # This suite's sqlite ":memory:" override bypasses pytest-django's
        # usual per-test transaction rollback, so products created by tests
        # run earlier in the same session can still be `is_active=True` here.
        # Neutralize them so this test only sees the product it creates.
        Product.objects.update(is_active=False)

        product = Product.objects.create(
            sku="BAG-001", name="Flour Bag", category=category, base_unit="bag",
            bag_weight_kg=Decimal("25"), purchase_price=Decimal("2000"),
            wholesale_price=Decimal("2300"), retail_price=Decimal("2500"), min_stock=Decimal("5"),
        )
        Stock.objects.create(product=product, warehouse=warehouse, quantity=Decimal("250"))  # 10 bags

        request = APIRequestFactory().get("/api/v1/dashboard/summary/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "summary"})(request)

        assert response.status_code == 200
        # 10 bags * 2500/bag = 25,000 — NOT 250kg * 2500 = 625,000.
        assert response.data["inventoryValue"] == Decimal("25000")

    def test_low_stock_threshold_uses_canonical_min_stock(self, owner_user, category, warehouse):
        """`min_stock=5` on a bag-tracked product means "reorder at 5 bags"
        (125 kg), not "5 kg" — a product holding 100kg (4 bags) is below
        threshold and must be flagged; one holding 150kg (6 bags) must not."""
        from apps.catalog.models import Product
        from apps.inventory.models import Stock

        Product.objects.update(is_active=False)

        low = Product.objects.create(
            sku="BAG-LOW", name="Low Flour", category=category, base_unit="bag",
            bag_weight_kg=Decimal("25"), purchase_price=Decimal("2000"),
            wholesale_price=Decimal("2300"), retail_price=Decimal("2500"), min_stock=Decimal("5"),
        )
        Stock.objects.create(product=low, warehouse=warehouse, quantity=Decimal("100"))  # 4 bags < 5

        ok = Product.objects.create(
            sku="BAG-OK", name="OK Flour", category=category, base_unit="bag",
            bag_weight_kg=Decimal("25"), purchase_price=Decimal("2000"),
            wholesale_price=Decimal("2300"), retail_price=Decimal("2500"), min_stock=Decimal("5"),
        )
        Stock.objects.create(product=ok, warehouse=warehouse, quantity=Decimal("150"))  # 6 bags >= 5

        request = APIRequestFactory().get("/api/v1/dashboard/low-stock/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "low_stock"})(request)

        ids = {row["id"] for row in response.data}
        assert low.id in ids
        assert ok.id not in ids


@pytest.mark.django_db
class TestDashboardRouting:
    """Every dashboard sub-panel must resolve at the hyphenated path the
    frontend actually calls (`endpoints.ts`), not DRF's default underscored
    method-name path."""

    @pytest.mark.parametrize(
        "action_name,url_name",
        [
            ("sales_trend", "sales-trend"),
            ("top_products", "top-products"),
            ("recent_sales", "recent-sales"),
            ("recent_purchases", "recent-purchases"),
            ("low_stock", "low-stock"),
        ],
    )
    def test_action_has_hyphenated_url_path(self, action_name, url_name):
        view = getattr(DashboardViewSet, action_name)
        assert view.url_path == url_name


@pytest.mark.django_db
class TestSalesTrend:
    def test_groups_by_calendar_day_not_exact_timestamp(self, owner_user, customer, product, warehouse):
        """Two sales made on the same day at different times must collapse
        into one trend point, not two — this is the `.values("date")`
        grouping-by-full-timestamp bug on a DateTimeField."""
        from apps.sales.models import Sale, SaleLine

        for _ in range(2):
            sale = Sale.objects.create(
                customer=customer, payment_mode="cash", payment_status="paid", status="completed",
                subtotal=Decimal("100.00"), discount_total=Decimal("0"), tax_rate=Decimal("0"),
                tax_amount=Decimal("0"), grand_total=Decimal("100.00"),
                paid_amount=Decimal("100.00"), balance_due=Decimal("0"),
            )
            SaleLine.objects.create(
                sale=sale, product=product, unit="kg", quantity=Decimal("1"),
                unit_price=Decimal("100.00"), discount=Decimal("0"), line_total=Decimal("100.00"),
            )

        request = APIRequestFactory().get("/api/v1/dashboard/sales-trend/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "sales_trend"})(request)

        assert response.status_code == 200
        today_label = date.today().strftime("%b %d")
        today_points = [p for p in response.data if p["label"] == today_label]
        assert len(today_points) == 1
        assert today_points[0]["sales"] == Decimal("200.00")

    def test_returns_bare_array_not_wrapped(self, owner_user):
        """`dashboardService.getSalesTrend` calls `apiGet<SalesTrendPoint[]>`
        — a bare array, not `{results: [...]}`."""
        request = APIRequestFactory().get("/api/v1/dashboard/sales-trend/")
        force_authenticate(request, user=owner_user)
        response = DashboardViewSet.as_view({"get": "sales_trend"})(request)

        assert isinstance(response.data, list)
        assert len(response.data) == 31
