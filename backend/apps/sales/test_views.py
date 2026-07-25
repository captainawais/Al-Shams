"""Sales endpoint tests — POS checkout."""

from decimal import Decimal

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.inventory.models import MovementType
from apps.inventory.services import apply_movement
from apps.sales.views import PosCheckoutView


@pytest.fixture
def owner_user(db):
    from apps.accounts.models import User

    # get_or_create — this suite's sqlite ":memory:" setup does not roll back
    # between tests in the same session (see apps/dashboard/test_views.py),
    # so a fixed username must be idempotent.
    user, created = User.objects.get_or_create(
        username="owner", defaults={"email": "owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("x")
        user.save()
    return user


@pytest.mark.django_db
class TestPosCheckout:
    def test_checkout_accepts_vip_price_tier(self, owner_user, product, warehouse):
        """`price_tier` must accept "vip" — Configurable Pricing added a third
        tier that POS sends on checkout, and the choice field must allow it."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("100"), unit="kg",
            movement_type=MovementType.PURCHASE, reference="PO-VIP",
        )
        payload = {
            "price_tier": "vip",
            "lines": [{"product_id": product.id, "unit": "kg", "quantity": "5", "unit_price": "110.00"}],
            "payments": [{"method": "cash", "amount": "550.00"}],
        }
        request = APIRequestFactory().post("/api/v1/sales/pos/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = PosCheckoutView.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data

    def test_checkout_response_includes_line_items(self, owner_user, product, warehouse):
        """The checkout response must carry line items so the printed receipt
        can show a real product table, not just totals."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("100"), unit="kg",
            movement_type=MovementType.PURCHASE, reference="PO-LINES",
        )
        payload = {
            "lines": [{"product_id": product.id, "unit": "kg", "quantity": "3", "unit_price": "150.00"}],
            "payments": [{"method": "cash", "amount": "450.00"}],
        }
        request = APIRequestFactory().post("/api/v1/sales/pos/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = PosCheckoutView.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert len(response.data["lines"]) == 1
        assert response.data["lines"][0]["product_name"] == product.name
        assert response.data["lines"][0]["quantity"] == Decimal("3.000")
