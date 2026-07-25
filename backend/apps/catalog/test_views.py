"""Catalog endpoint tests — opening stock."""

from decimal import Decimal
from uuid import uuid4

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.catalog.models import Category, Product, ProductUnitConversion
from apps.catalog.views import CategoryViewSet, ProductUnitConversionViewSet, ProductViewSet
from apps.inventory.models import AdjustmentReason, MovementType, Stock, StockMovement


@pytest.fixture
def owner_user(db):
    from apps.accounts.models import User

    # get_or_create rather than create_user: this suite's sqlite ":memory:"
    # setup does not roll back between tests in the same session (see
    # apps/dashboard/test_views.py), so a fixture that unconditionally
    # creates a fixed username fails on the second test that requests it.
    user, created = User.objects.get_or_create(
        username="owner", defaults={"email": "owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("x")
        user.save()
    return user


@pytest.mark.django_db
class TestOpeningStock:
    def test_creating_a_product_with_opening_stock_records_a_movement(
        self, owner_user, category, warehouse
    ):
        payload = {
            "sku": "OPEN-001",
            "name": "Opening Stock Test Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "120.00",
            "retail_price": "150.00",
            "opening_stock": "25",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        product_id = response.data["id"]

        stock = Stock.objects.get(product_id=product_id, warehouse=warehouse)
        assert stock.quantity == Decimal("25")

        movement = StockMovement.objects.get(product_id=product_id)
        assert movement.reason == AdjustmentReason.OPENING_STOCK
        assert movement.movement_type == MovementType.ADJUSTMENT_IN
        assert movement.balance_after == Decimal("25")
        assert movement.reference == "OPENING-OPEN-001"
        assert movement.performed_by_id == owner_user.id

    def test_creating_a_product_without_opening_stock_records_nothing(
        self, owner_user, category, warehouse
    ):
        payload = {
            "sku": "OPEN-002",
            "name": "No Opening Stock Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "120.00",
            "retail_price": "150.00",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert not StockMovement.objects.filter(product_id=response.data["id"]).exists()
        assert not Stock.objects.filter(product_id=response.data["id"]).exists()

    def test_editing_a_product_ignores_opening_stock_silently(self, owner_user, product, category):
        """Opening stock is create-time only — sending it on a PATCH must not
        create a second movement or otherwise change stock."""
        request = APIRequestFactory().patch(
            f"/api/v1/products/{product.id}/",
            {"opening_stock": "999"},
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"patch": "partial_update"})(request, pk=product.id)

        assert response.status_code == 200, response.data
        assert not StockMovement.objects.filter(product_id=product.id).exists()


@pytest.mark.django_db
class TestSkuAutoGenerationAndLexicon:
    def _base_payload(self, category, **overrides):
        payload = {
            "name": "Test Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "120.00",
            "retail_price": "150.00",
        }
        payload.update(overrides)
        return payload

    def test_blank_sku_is_auto_generated(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, sku=""), format="json"
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["sku"].startswith("SKU-")
        assert response.data["sku"] == f"SKU-{response.data['id']:05d}"

    def test_omitted_sku_is_auto_generated(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category), format="json"
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["sku"].startswith("SKU-")

    def test_explicit_sku_is_kept(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, sku="CUSTOM-001"), format="json"
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["sku"] == "CUSTOM-001"

    def test_duplicate_explicit_sku_rejected(self, owner_user, category):
        request1 = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, sku="DUP-001"), format="json"
        )
        force_authenticate(request1, user=owner_user)
        ProductViewSet.as_view({"post": "create"})(request1)

        request2 = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, sku="DUP-001", name="Other"), format="json"
        )
        force_authenticate(request2, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request2)

        assert response.status_code == 400
        assert "sku" in response.data

    def test_lexicon_autofills_urdu_name_and_aliases(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, name="rice"), format="json"
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["name_ur"] == "چاول"
        assert "chawal" in response.data["aliases"]

    def test_lexicon_does_not_override_explicit_name_ur(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/",
            self._base_payload(category, name="rice", name_ur="میرا چاول"),
            format="json",
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["name_ur"] == "میرا چاول"

    def test_unmatched_name_leaves_lexicon_fields_blank(self, owner_user, category):
        request = APIRequestFactory().post(
            "/api/v1/products/", self._base_payload(category, name="Widget XYZ"), format="json"
        )
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["name_ur"] == ""
        assert response.data["aliases"] == []


@pytest.mark.django_db
class TestConfigurablePricing:
    """
    Wholesale/VIP pricing are opt-in (Settings → Pricing Configuration) —
    disabled tiers must never be validated, and `Product.price_for()` must
    resolve every tier correctly.

    `Company` is a singleton (`pk=1`); this suite's sqlite ":memory:" setup
    does not roll back between tests in the same session (see
    apps/dashboard/test_views.py for the same caveat), so each test resets it
    explicitly rather than assuming a clean default.
    """

    def _set_pricing(self, *, wholesale: bool, vip: bool):
        from apps.company.models import Company

        company = Company.get_instance()
        company.enable_wholesale_pricing = wholesale
        company.enable_vip_pricing = vip
        company.save()

    def test_wholesale_validation_skipped_when_disabled(self, owner_user, category):
        self._set_pricing(wholesale=False, vip=False)
        payload = {
            "sku": "PRICE-001",
            "name": "Wholesale Disabled Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "0.00",  # below purchase — must not be flagged
            "retail_price": "150.00",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data

    def test_wholesale_validation_enforced_when_enabled(self, owner_user, category):
        self._set_pricing(wholesale=True, vip=False)
        payload = {
            "sku": "PRICE-002",
            "name": "Wholesale Enabled Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "0.00",  # below purchase — must be flagged
            "retail_price": "150.00",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 400
        assert "wholesale_price" in response.data

    def test_vip_validation_enforced_when_enabled(self, owner_user, category):
        self._set_pricing(wholesale=False, vip=True)
        payload = {
            "sku": "PRICE-003",
            "name": "VIP Enabled Product",
            "category_id": category.id,
            "base_unit": "piece",
            "purchase_price": "100.00",
            "wholesale_price": "0.00",
            "vip_price": "0.00",  # below purchase — must be flagged
            "retail_price": "150.00",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 400
        assert "vip_price" in response.data

    def test_price_for_resolves_all_three_tiers(self, category):
        product = Product.objects.create(
            sku="PRICE-004", name="Tiered Product", category=category, base_unit="piece",
            purchase_price=Decimal("100"), wholesale_price=Decimal("120"),
            retail_price=Decimal("150"), vip_price=Decimal("110"),
        )
        assert product.price_for("retail") == Decimal("150")
        assert product.price_for("wholesale") == Decimal("120")
        assert product.price_for("vip") == Decimal("110")


@pytest.mark.django_db
class TestProductUnitConversion:
    """
    Additive per-product alternate-unit convenience (e.g. "1 Carton = 24
    Piece") — deliberately NOT a new `UnitType`; only for counted products.
    """

    def _counted_product(self, category) -> Product:
        return Product.objects.create(
            sku="CARTON-001", name="Boxed Juice", category=category, base_unit="piece",
            purchase_price=Decimal("10"), retail_price=Decimal("15"),
        )

    def test_create_conversion_on_counted_product(self, owner_user, category):
        product = self._counted_product(category)
        payload = {"product_id": product.id, "alternate_unit_label": "Carton", "conversion_ratio": "24"}
        request = APIRequestFactory().post("/api/v1/product-unit-conversions/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductUnitConversionViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert ProductUnitConversion.objects.filter(product=product, alternate_unit_label="Carton").exists()

    def test_rejects_conversion_on_weight_based_product(self, owner_user, product):
        """`product` fixture defaults to base_unit="kg" — weight-based products
        already have bag_weight_kg conversion and don't need this."""
        payload = {"product_id": product.id, "alternate_unit_label": "Pallet", "conversion_ratio": "50"}
        request = APIRequestFactory().post("/api/v1/product-unit-conversions/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductUnitConversionViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 400
        assert "product_id" in response.data

    def test_product_detail_includes_nested_conversions(self, owner_user, category):
        product = self._counted_product(category)
        ProductUnitConversion.objects.create(
            product=product, alternate_unit_label="Dozen", conversion_ratio=Decimal("12")
        )

        request = APIRequestFactory().get(f"/api/v1/products/{product.id}/")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"get": "retrieve"})(request, pk=product.id)

        assert response.status_code == 200, response.data
        assert response.data["unit_conversions"][0]["alternate_unit_label"] == "Dozen"
        assert response.data["unit_conversions"][0]["conversion_ratio"] == Decimal("12.000")


@pytest.mark.django_db
class TestCategoryHierarchy:
    """P3.5 — a simple two-level category grouping, additive on top of the flat model."""

    def test_create_child_category(self, owner_user, category):
        # Name derived from the (uniquely-sequenced) parent fixture rather than
        # a fixed literal — this suite's sqlite ":memory:" setup does not roll
        # back between tests in the same session (see the `owner_user` fixture
        # docstring above), so a hardcoded name could collide on a repeat run.
        payload = {"name": f"{category.name} — Basmati", "parent_id": category.id}
        request = APIRequestFactory().post("/api/v1/categories/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["parent_id"] == category.id
        assert response.data["parent_name"] == category.name

    def test_category_without_parent_has_null_parent_name(self, owner_user, category):
        request = APIRequestFactory().get(f"/api/v1/categories/{category.id}/")
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"get": "retrieve"})(request, pk=category.id)

        assert response.status_code == 200, response.data
        assert response.data["parent_id"] is None
        assert response.data["parent_name"] is None

    def test_rejects_self_as_parent(self, owner_user, category):
        request = APIRequestFactory().patch(
            f"/api/v1/categories/{category.id}/", {"parent_id": category.id}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"patch": "partial_update"})(request, pk=category.id)

        assert response.status_code == 400
        assert "parent_id" in response.data

    def test_rejects_circular_hierarchy(self, owner_user, category):
        child = Category.objects.create(name="Child Category", parent=category)

        request = APIRequestFactory().patch(
            f"/api/v1/categories/{category.id}/", {"parent_id": child.id}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"patch": "partial_update"})(request, pk=category.id)

        assert response.status_code == 400
        assert "parent_id" in response.data

    def test_sort_order_determines_list_ordering(self, owner_user):
        # Unique per-run names (see the collision note above).
        zebra = Category.objects.create(name=f"Zebra {uuid4().hex[:8]}", sort_order=0)
        alpha = Category.objects.create(name=f"Alpha {uuid4().hex[:8]}", sort_order=1)

        request = APIRequestFactory().get("/api/v1/categories/", {"page_size": 200})
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"get": "list"})(request)

        assert response.status_code == 200, response.data
        names = [row["name"] for row in response.data["results"]]
        assert names.index(zebra.name) < names.index(alpha.name)


@pytest.mark.django_db
class TestProductFieldGaps:
    """P3.5 — barcode, default supplier, dealer price, max stock, reorder level."""

    def test_barcode_round_trips_and_is_searchable(self, owner_user, category):
        payload = {
            "sku": "BAR-001", "name": "Barcoded Product", "category_id": category.id,
            "base_unit": "piece", "purchase_price": "10.00", "wholesale_price": "10.00",
            "retail_price": "15.00", "barcode": "8901234567890",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["barcode"] == "8901234567890"

        search_request = APIRequestFactory().get("/api/v1/products/", {"search": "8901234567890"})
        force_authenticate(search_request, user=owner_user)
        search_response = ProductViewSet.as_view({"get": "list"})(search_request)

        assert search_response.status_code == 200, search_response.data
        skus = [row["sku"] for row in search_response.data["results"]]
        assert "BAR-001" in skus

    def test_duplicate_barcode_rejected(self, owner_user, category):
        Product.objects.create(
            sku="BAR-100", name="First", category=category, base_unit="piece", barcode="1111111111111",
        )
        payload = {
            "sku": "BAR-101", "name": "Second", "category_id": category.id,
            "base_unit": "piece", "purchase_price": "10.00", "retail_price": "15.00",
            "barcode": "1111111111111",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 400
        assert "barcode" in response.data

    def test_supplier_and_reorder_fields_round_trip(self, owner_user, category, supplier):
        payload = {
            "sku": "SUP-FIELD-001", "name": "Reorder Test Product", "category_id": category.id,
            "base_unit": "piece", "purchase_price": "10.00", "wholesale_price": "10.00",
            "retail_price": "15.00",
            "supplier_id": supplier.id, "dealer_price": "8.50", "max_stock": "500", "reorder_level": "50",
        }
        request = APIRequestFactory().post("/api/v1/products/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = ProductViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["supplier_id"] == supplier.id
        assert response.data["supplier_name"] == supplier.name
        assert response.data["dealer_price"] == Decimal("8.50")
        assert response.data["max_stock"] == Decimal("500.000")
        assert response.data["reorder_level"] == Decimal("50.000")
