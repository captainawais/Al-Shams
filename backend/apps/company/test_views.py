"""Company settings tests — P3.6 numbering prefixes, currency formatting, notifications."""

from decimal import Decimal
from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.accounts.models import User
from apps.company.models import Company
from apps.company.views import CompanyViewSet
from apps.parties.models import Customer, Supplier


def _fake_image(width: int, height: int) -> SimpleUploadedFile:
    buffer = BytesIO()
    Image.new("RGBA", (width, height), (10, 20, 30, 255)).save(buffer, format="PNG")
    buffer.seek(0)
    return SimpleUploadedFile("logo.png", buffer.read(), content_type="image/png")


@pytest.fixture
def owner_user(db):
    user, created = User.objects.get_or_create(
        username="company-owner", defaults={"email": "company-owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.fixture
def reset_company_prefixes(db):
    """Numbering prefixes are read by other apps' `save()` — reset them so one
    test's custom prefix can't leak into another via the shared, non-rolled-back
    sqlite ':memory:' session (see apps/catalog/test_views.py's owner_user note)."""
    company = Company.get_instance()
    company.invoice_prefix = "INV"
    company.purchase_prefix = "PO"
    company.customer_prefix = "CUST"
    company.supplier_prefix = "SUP"
    company.currency_symbol = ""
    company.notification_toggles = {}
    company.save()
    yield company
    company.refresh_from_db()
    company.invoice_prefix = "INV"
    company.purchase_prefix = "PO"
    company.customer_prefix = "CUST"
    company.supplier_prefix = "SUP"
    company.save()


@pytest.mark.django_db
class TestNumberingPrefixes:
    def test_custom_purchase_prefix_applies_to_new_purchases_only(
        self, reset_company_prefixes, supplier, warehouse
    ):
        from apps.purchases.services import ReceiptLine, receipt

        reset_company_prefixes.purchase_prefix = "BILL"
        reset_company_prefixes.save()

        product = _make_product("PFX-001")
        purchase = receipt(
            supplier=supplier, warehouse=warehouse,
            lines=[ReceiptLine(product=product, unit="kg", quantity=Decimal("1"), unit_price=Decimal("10"))],
            order_discount=Decimal("0"), tax_rate=Decimal("0"),
            paid_amount=Decimal("0"), payment_mode="credit",
        )

        assert purchase.purchase_no.startswith("BILL-")

    def test_custom_customer_prefix_applies_to_new_customers(self, reset_company_prefixes):
        reset_company_prefixes.customer_prefix = "CL"
        reset_company_prefixes.save()

        customer = Customer.objects.create(name="Prefix Test Customer")

        assert customer.customer_code.startswith("CL-")

    def test_custom_supplier_prefix_applies_to_new_suppliers(self, reset_company_prefixes):
        reset_company_prefixes.supplier_prefix = "VEND"
        reset_company_prefixes.save()

        supplier = Supplier.objects.create(name="Prefix Test Supplier")

        assert supplier.supplier_code.startswith("VEND-")

    def test_existing_numbers_are_never_renumbered(self, reset_company_prefixes):
        customer = Customer.objects.create(name="Before Prefix Change")
        original_code = customer.customer_code

        reset_company_prefixes.customer_prefix = "CHANGED"
        reset_company_prefixes.save()
        customer.refresh_from_db()

        assert customer.customer_code == original_code


def _make_product(sku: str):
    from apps.catalog.models import Category, Product

    category, _ = Category.objects.get_or_create(name="Prefix Test Category")
    return Product.objects.create(sku=sku, name="Prefix Test Product", category=category, base_unit="kg")


@pytest.mark.django_db
class TestCompanySettingsEndpoint:
    def test_get_includes_numbering_and_notifications_sections(self, owner_user):
        request = APIRequestFactory().get("/api/v1/settings/company/")
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"get": "retrieve"})(request, pk=1)

        assert response.status_code == 200, response.data
        assert "invoice_prefix" in response.data["numbering"]
        assert "toggles" in response.data["notifications"]
        assert "currency_symbol" in response.data["company"]

    def test_patch_updates_numbering_section(self, owner_user, reset_company_prefixes):
        request = APIRequestFactory().patch(
            "/api/v1/settings/company/",
            {"numbering": {"invoice_prefix": "BILL"}},
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"patch": "update"})(request, pk=1)

        assert response.status_code == 200, response.data
        assert response.data["numbering"]["invoice_prefix"] == "BILL"
        assert Company.get_instance().invoice_prefix == "BILL"

    def test_patch_updates_notification_toggles(self, owner_user, reset_company_prefixes):
        request = APIRequestFactory().patch(
            "/api/v1/settings/company/",
            {"notifications": {"toggles": {"low_stock": False}}},
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"patch": "update"})(request, pk=1)

        assert response.status_code == 200, response.data
        assert response.data["notifications"]["toggles"] == {"low_stock": False}

    def test_patch_updates_email_settings_and_never_echoes_password(self, owner_user):
        request = APIRequestFactory().patch(
            "/api/v1/settings/company/",
            {"email": {"smtp_host": "smtp.example.com", "smtp_port": 465, "smtp_password": "s3cret"}},
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"patch": "update"})(request, pk=1)

        assert response.status_code == 200, response.data
        assert response.data["email"]["smtp_host"] == "smtp.example.com"
        assert response.data["email"]["smtp_port"] == 465
        assert response.data["email"]["smtp_password_set"] is True
        assert "smtp_password" not in response.data["email"]
        assert Company.get_instance().smtp_password == "s3cret"

    def test_blank_password_does_not_overwrite_saved_password(self, owner_user):
        company = Company.get_instance()
        company.smtp_password = "existing-secret"
        company.save()

        request = APIRequestFactory().patch(
            "/api/v1/settings/company/",
            {"email": {"smtp_host": "smtp.example.com", "smtp_password": ""}},
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"patch": "update"})(request, pk=1)

        assert response.status_code == 200, response.data
        assert Company.get_instance().smtp_password == "existing-secret"


@pytest.mark.django_db
class TestTestEmailEndpoint:
    def test_invalid_recipient_rejected(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/company/email/test/", {"recipient": "not-an-email"}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"post": "test_email"})(request)

        assert response.status_code == 400

    def test_sends_via_configured_smtp(self, owner_user, mailoutbox):
        company = Company.get_instance()
        company.smtp_host = ""  # blank host -> falls through to Django's console/locmem backend
        company.save()

        request = APIRequestFactory().post(
            "/api/v1/settings/company/email/test/", {"recipient": "owner@example.com"}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"post": "test_email"})(request)

        assert response.status_code == 200, response.data
        assert len(mailoutbox) == 1
        assert mailoutbox[0].to == ["owner@example.com"]


@pytest.mark.django_db
class TestLogoUpload:
    def test_square_high_res_logo_has_no_warning(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/company/logo/", {"logo": _fake_image(1024, 1024)}, format="multipart"
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"post": "logo"})(request)

        assert response.status_code == 200, response.data
        assert response.data["warning"] is None
        assert response.data["company"]["logo_url"] is not None
        assert response.data["company"]["logo_thumbnail_url"] is not None

    def test_non_square_logo_warns_but_still_succeeds(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/company/logo/", {"logo": _fake_image(800, 400)}, format="multipart"
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"post": "logo"})(request)

        assert response.status_code == 200, response.data
        assert response.data["warning"] is not None
        assert "square" in response.data["warning"].lower()

    def test_low_resolution_square_logo_warns(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/company/logo/", {"logo": _fake_image(64, 64)}, format="multipart"
        )
        force_authenticate(request, user=owner_user)
        response = CompanyViewSet.as_view({"post": "logo"})(request)

        assert response.status_code == 200, response.data
        assert response.data["warning"] is not None

    def test_thumbnail_is_generated_and_small(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/settings/company/logo/", {"logo": _fake_image(1024, 1024)}, format="multipart"
        )
        force_authenticate(request, user=owner_user)
        CompanyViewSet.as_view({"post": "logo"})(request)

        company = Company.get_instance()
        assert company.logo_thumbnail
        from PIL import Image as PILImage

        with PILImage.open(company.logo_thumbnail) as thumb:
            assert max(thumb.size) <= 256
