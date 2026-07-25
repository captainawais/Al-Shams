"""Core infrastructure endpoint tests — database info diagnostics, data export/import."""

import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from openpyxl import load_workbook
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.accounts.models import User
from apps.core.views import DatabaseInfoView, DataExportView, DataImportView


@pytest.fixture
def owner_user(db):
    user, created = User.objects.get_or_create(
        username="core-owner", defaults={"email": "core-owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.fixture
def cashier_user(db):
    user, created = User.objects.get_or_create(
        username="core-cashier", defaults={"email": "core-cashier@test.com", "role": Role.CASHIER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.mark.django_db
class TestDatabaseInfo:
    def test_owner_can_view_database_info(self, owner_user):
        request = APIRequestFactory().get("/api/v1/settings/database-info/")
        force_authenticate(request, user=owner_user)
        response = DatabaseInfoView.as_view()(request)

        assert response.status_code == 200, response.data
        assert response.data["engine"] == "sqlite3"
        assert response.data["migrations_up_to_date"] is True
        assert response.data["pending_migrations"] == 0

    def test_role_without_settings_manage_is_forbidden(self, cashier_user):
        request = APIRequestFactory().get("/api/v1/settings/database-info/")
        force_authenticate(request, user=cashier_user)
        response = DatabaseInfoView.as_view()(request)

        assert response.status_code == 403


@pytest.mark.django_db
class TestDataExport:
    def test_export_produces_workbook_with_expected_sheets(self, owner_user, product, customer, supplier):
        request = APIRequestFactory().get("/api/v1/settings/data/export/")
        force_authenticate(request, user=owner_user)
        response = DataExportView.as_view()(request)

        assert response.status_code == 200
        workbook = load_workbook(io.BytesIO(response.content))
        assert set(workbook.sheetnames) == {
            "Products", "Categories", "Brands", "Customers", "Suppliers", "Inventory Snapshot",
        }
        products_sheet = workbook["Products"]
        header = [c.value for c in next(products_sheet.iter_rows(max_row=1))]
        assert "sku" in header
        assert "name" in header

    def test_role_without_settings_manage_is_forbidden(self, cashier_user):
        request = APIRequestFactory().get("/api/v1/settings/data/export/")
        force_authenticate(request, user=cashier_user)
        response = DataExportView.as_view()(request)

        assert response.status_code == 403


@pytest.mark.django_db
class TestDataImport:
    def _csv_upload(self, content: str, name: str = "import.csv") -> SimpleUploadedFile:
        return SimpleUploadedFile(name, content.encode("utf-8"), content_type="text/csv")

    def test_import_products_creates_valid_rows(self, owner_user, category):
        from apps.catalog.models import Product

        csv_content = (
            "name,category_id,base_unit,purchase_price,wholesale_price,retail_price,min_stock\n"
            f"Imported Rice,{category.id},piece,100,120,150,5\n"
        )
        request = APIRequestFactory().post(
            "/api/v1/settings/data/import/products/",
            {"file": self._csv_upload(csv_content)},
            format="multipart",
        )
        force_authenticate(request, user=owner_user)
        response = DataImportView.as_view()(request, entity="products")

        assert response.status_code == 200, response.data
        assert response.data["created"] == 1
        assert response.data["errors"] == []
        assert Product.objects.filter(name="Imported Rice").exists()

    def test_import_reports_errors_for_bad_rows_without_blocking_good_ones(self, owner_user, category):
        csv_content = (
            "name,category_id,base_unit,purchase_price,wholesale_price,retail_price,min_stock\n"
            f"Good Product,{category.id},piece,100,120,150,5\n"
            ",,,,,,\n"  # blank name -> invalid
        )
        request = APIRequestFactory().post(
            "/api/v1/settings/data/import/products/",
            {"file": self._csv_upload(csv_content)},
            format="multipart",
        )
        force_authenticate(request, user=owner_user)
        response = DataImportView.as_view()(request, entity="products")

        assert response.status_code == 200, response.data
        assert response.data["created"] == 1
        assert len(response.data["errors"]) == 1
        assert response.data["errors"][0]["row"] == 3

    def test_import_customers_splits_tags(self, owner_user):
        from apps.parties.models import Customer

        csv_content = (
            "customer_type,segment,name,credit_limit,tags\n"
            "regular,retail,Imported Customer,0,\"VIP, Wholesale\"\n"
        )
        request = APIRequestFactory().post(
            "/api/v1/settings/data/import/customers/",
            {"file": self._csv_upload(csv_content)},
            format="multipart",
        )
        force_authenticate(request, user=owner_user)
        response = DataImportView.as_view()(request, entity="customers")

        assert response.status_code == 200, response.data
        assert response.data["created"] == 1
        created = Customer.objects.get(name="Imported Customer")
        assert created.tags == ["VIP", "Wholesale"]

    def test_unknown_entity_404s(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/data/import/unknown/",
            {"file": self._csv_upload("a,b\n1,2\n")},
            format="multipart",
        )
        force_authenticate(request, user=owner_user)
        response = DataImportView.as_view()(request, entity="unknown")

        assert response.status_code == 404

    def test_missing_file_rejected(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/data/import/products/", {}, format="multipart"
        )
        force_authenticate(request, user=owner_user)
        response = DataImportView.as_view()(request, entity="products")

        assert response.status_code == 400
