"""Parties endpoint tests — P3.7 period-filtered supplier/customer statements."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.accounts.models import User
from apps.parties import services
from apps.parties.views import CustomerViewSet, SupplierViewSet


@pytest.fixture
def owner_user(db):
    user, created = User.objects.get_or_create(
        username="parties-owner", defaults={"email": "parties-owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.mark.django_db
class TestSupplierStatement:
    def test_statement_scopes_entries_to_period(self, owner_user, supplier):
        today = timezone.now()
        last_month = today - timedelta(days=40)

        services.post_supplier_charge(
            supplier, Decimal("500.00"), reference="OLD-1", description="Old purchase"
        )
        supplier.ledger_entries.filter(reference="OLD-1").update(date=last_month)
        supplier.refresh_from_db()

        services.post_supplier_charge(
            supplier, Decimal("1000.00"), reference="NEW-1", description="Recent purchase"
        )

        request = APIRequestFactory().get(
            f"/api/v1/suppliers/{supplier.id}/statement/", {"period": "month"}
        )
        force_authenticate(request, user=owner_user)
        response = SupplierViewSet.as_view({"get": "statement"})(request, pk=supplier.id)

        assert response.status_code == 200, response.data
        assert response.data["opening_balance"] == Decimal("500.00")
        assert len(response.data["entries"]) == 1
        assert response.data["entries"][0]["reference"] == "NEW-1"
        assert response.data["closing_balance"] == Decimal("1500.00")

    def test_statement_csv_export(self, owner_user, supplier):
        services.post_supplier_charge(supplier, Decimal("250.00"), reference="EXP-1")

        request = APIRequestFactory().get(
            f"/api/v1/suppliers/{supplier.id}/statement/", {"period": "month", "file_format": "csv"}
        )
        force_authenticate(request, user=owner_user)
        response = SupplierViewSet.as_view({"get": "statement"})(request, pk=supplier.id)

        assert response.status_code == 200
        assert response["Content-Type"] == "text/csv"
        assert "EXP-1" in response.content.decode("utf-8-sig")

    def test_statement_xlsx_export(self, owner_user, supplier):
        services.post_supplier_charge(supplier, Decimal("250.00"), reference="EXP-2")

        request = APIRequestFactory().get(
            f"/api/v1/suppliers/{supplier.id}/statement/", {"period": "month", "file_format": "xlsx"}
        )
        force_authenticate(request, user=owner_user)
        response = SupplierViewSet.as_view({"get": "statement"})(request, pk=supplier.id)

        assert response.status_code == 200
        assert response["Content-Type"] == (
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )


@pytest.mark.django_db
class TestCustomerStatement:
    def test_statement_scopes_entries_to_period(self, owner_user, customer):
        today = timezone.now()
        last_month = today - timedelta(days=40)

        services.post_customer_charge(
            customer, Decimal("300.00"), reference="OLD-SALE", description="Old sale"
        )
        customer.ledger_entries.filter(reference="OLD-SALE").update(date=last_month)
        customer.refresh_from_db()

        services.post_customer_charge(
            customer, Decimal("400.00"), reference="NEW-SALE", description="Recent sale"
        )

        request = APIRequestFactory().get(
            f"/api/v1/customers/{customer.id}/statement/", {"period": "month"}
        )
        force_authenticate(request, user=owner_user)
        response = CustomerViewSet.as_view({"get": "statement"})(request, pk=customer.id)

        assert response.status_code == 200, response.data
        assert response.data["opening_balance"] == Decimal("300.00")
        assert len(response.data["entries"]) == 1
        assert response.data["entries"][0]["reference"] == "NEW-SALE"


@pytest.mark.django_db
class TestCustomerMerge:
    def test_merge_combines_balances_and_deactivates_source(self, owner_user, customer):
        from apps.parties.models import Customer

        source = Customer.objects.create(name="Duplicate Ahmed", segment="retail")
        services.post_customer_charge(customer, Decimal("100.00"), reference="TGT-1")
        services.post_customer_charge(source, Decimal("50.00"), reference="SRC-1")

        request = APIRequestFactory().post(
            f"/api/v1/customers/{customer.id}/merge/", {"source_id": source.id}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CustomerViewSet.as_view({"post": "merge"})(request, pk=customer.id)

        assert response.status_code == 200, response.data
        customer.refresh_from_db()
        source.refresh_from_db()
        assert customer.outstanding_balance == Decimal("150.00")
        assert source.is_active is False
        assert source.ledger_entries.count() == 0
        assert customer.ledger_entries.filter(reference="SRC-1").exists()

    def test_cannot_merge_customer_into_itself(self, owner_user, customer):
        request = APIRequestFactory().post(
            f"/api/v1/customers/{customer.id}/merge/", {"source_id": customer.id}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CustomerViewSet.as_view({"post": "merge"})(request, pk=customer.id)
        assert response.status_code == 400


@pytest.mark.django_db
class TestCustomerSummary:
    def test_summary_reflects_sales_and_payments(self, owner_user, customer):
        services.post_customer_charge(customer, Decimal("500.00"), reference="INV-1")
        services.post_customer_payment(customer, Decimal("200.00"), reference="PAY-1")

        request = APIRequestFactory().get(f"/api/v1/customers/{customer.id}/summary/")
        force_authenticate(request, user=owner_user)
        response = CustomerViewSet.as_view({"get": "summary"})(request, pk=customer.id)

        assert response.status_code == 200, response.data
        assert response.data["outstanding_balance"] == Decimal("300.00")
        assert response.data["last_payment_date"] is not None
