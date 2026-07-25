"""Reports endpoint tests — registry dispatch and export."""

from decimal import Decimal

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.accounts.models import User
from apps.parties.models import Customer
from apps.reports.views import ReportsViewSet
from apps.sales.models import Sale, SaleLine


@pytest.fixture
def owner_user(db):
    """A user whose role actually carries `report.view` — see accounts/constants.py."""
    user, created = User.objects.get_or_create(
        username="reports-owner", defaults={"email": "reports-owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.mark.django_db
class TestRegistryExport:
    """
    Regression: `?format=` collides with DRF's own content-negotiation
    override (`URL_FORMAT_OVERRIDE`) and 404s before the view body runs
    since no csv/xlsx renderer is registered — the export query param must
    be named something else (`file_format`).
    """

    def _get(self, path, params, user):
        request = APIRequestFactory().get(path, params)
        force_authenticate(request, user=user)
        return request

    def test_csv_export_succeeds(self, owner_user, customer, product):
        sale = Sale.objects.create(
            customer=customer, payment_mode="cash", payment_status="paid", status="completed",
            subtotal=Decimal("100.00"), discount_total=Decimal("0"), tax_rate=Decimal("0"),
            tax_amount=Decimal("0"), grand_total=Decimal("100.00"), paid_amount=Decimal("100.00"),
            balance_due=Decimal("0"),
        )
        SaleLine.objects.create(
            sale=sale, product=product, unit="kg", quantity=Decimal("1"),
            unit_price=Decimal("100.00"), discount=Decimal("0"), line_total=Decimal("100.00"),
        )

        request = self._get(
            "/api/v1/reports/top_customers/export/", {"period": "month", "file_format": "csv"}, owner_user
        )
        response = ReportsViewSet.as_view({"get": "export"})(request, pk="top_customers")

        assert response.status_code == 200
        assert response["Content-Type"] == "text/csv"
        assert "top_customers-month.csv" in response["Content-Disposition"]
        assert Customer.objects.get(id=customer.id).name.encode() in response.content

    def test_xlsx_export_succeeds(self, owner_user, product, warehouse):
        from apps.inventory.models import Stock

        Stock.objects.create(product=product, warehouse=warehouse, quantity=Decimal("5"))

        request = self._get(
            "/api/v1/reports/stock_aging/export/", {"period": "month", "file_format": "xlsx"}, owner_user
        )
        response = ReportsViewSet.as_view({"get": "export"})(request, pk="stock_aging")

        assert response.status_code == 200
        assert response["Content-Type"] == (
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
        assert "stock_aging-month.xlsx" in response["Content-Disposition"]

    def test_unknown_report_key_404s_with_registry_message(self, owner_user):
        request = self._get(
            "/api/v1/reports/not_a_real_report/export/",
            {"period": "month", "file_format": "csv"},
            owner_user,
        )
        response = ReportsViewSet.as_view({"get": "export"})(request, pk="not_a_real_report")
        response.render()

        assert response.status_code == 404
        assert response.data["detail"] == "Unknown report: not_a_real_report"
