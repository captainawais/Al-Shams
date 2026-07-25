"""ActivityLog wiring tests — the model existed but nothing ever wrote to it."""

from decimal import Decimal

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.activity.constants import (
    ACTION_ADJUSTMENT,
    ACTION_CHECKOUT,
    ACTION_CREATE,
    ACTION_LOGIN,
    ACTION_RECEIPT,
)
from apps.activity.models import ActivityLog
from apps.catalog.views import CategoryViewSet
from apps.inventory.models import AdjustmentReason, MovementType
from apps.inventory.services import apply_movement, record_adjustment
from apps.purchases.services import ReceiptLine
from apps.purchases.services import receipt as purchase_receipt
from apps.sales.services import CheckoutLine, PaymentTender
from apps.sales.services import checkout as sales_checkout


@pytest.fixture
def owner_user(db):
    from apps.accounts.models import User

    user, created = User.objects.get_or_create(
        username="owner", defaults={"email": "owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("alshams")
        user.save()
    return user


@pytest.mark.django_db
class TestActivityLogWiring:
    def test_login_records_activity(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/auth/login/", {"username": "owner", "password": "alshams"}, format="json"
        )
        from apps.accounts.views import login_view

        response = login_view(request)

        assert response.status_code == 200, response.data
        assert ActivityLog.objects.filter(action=ACTION_LOGIN, user=owner_user).exists()

    def test_checkout_records_activity(self, owner_user, product, warehouse, customer):
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("10"), unit="kg",
            movement_type=MovementType.PURCHASE, reference="PO-1",
        )

        sale = sales_checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product, unit="kg", quantity=Decimal("2"), unit_price=Decimal("100")
            )],
            order_discount=Decimal("0"),
            tax_rate=Decimal("0"),
            payments=[PaymentTender(method="cash", amount=Decimal("200"))],
            performed_by=owner_user,
        )

        entry = ActivityLog.objects.get(action=ACTION_CHECKOUT, resource="Sale", resource_id=sale.id)
        assert sale.invoice_no in entry.description

    def test_purchase_receipt_records_activity(self, owner_user, product, warehouse, supplier):
        purchase = purchase_receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(product=product, unit="kg", quantity=Decimal("5"), unit_price=Decimal("50"))],
            order_discount=Decimal("0"),
            tax_rate=Decimal("0"),
            paid_amount=Decimal("0"),
            payment_mode="credit",
            performed_by=owner_user,
        )

        assert ActivityLog.objects.filter(
            action=ACTION_RECEIPT, resource="Purchase", resource_id=purchase.id
        ).exists()

    def test_stock_adjustment_records_activity(self, owner_user, product, warehouse):
        movement = record_adjustment(
            product=product, warehouse=warehouse, quantity=Decimal("5"), unit="kg",
            reason=AdjustmentReason.STOCK_COUNT, performed_by=owner_user,
        )

        assert ActivityLog.objects.filter(
            action=ACTION_ADJUSTMENT, resource="StockMovement", resource_id=movement.id
        ).exists()

    def test_category_create_records_activity_via_mixin(self, owner_user):
        request = APIRequestFactory().post(
            "/api/v1/categories/", {"name": "Snacks"}, format="json"
        )
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert ActivityLog.objects.filter(
            action=ACTION_CREATE, resource="Category", resource_id=response.data["id"]
        ).exists()

    def test_category_delete_records_activity(self, owner_user, category):
        request = APIRequestFactory().delete(f"/api/v1/categories/{category.id}/")
        force_authenticate(request, user=owner_user)
        response = CategoryViewSet.as_view({"delete": "destroy"})(request, pk=category.id)

        assert response.status_code == 204
        assert ActivityLog.objects.filter(
            action="delete", resource="Category", resource_id=category.id
        ).exists()
