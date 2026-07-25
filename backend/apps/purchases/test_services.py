"""Purchases app tests."""

from decimal import Decimal

import pytest

from apps.core.exceptions import BusinessRuleError
from apps.purchases.models import DocumentStatus
from apps.purchases.services import (
    ReceiptLine,
    ReturnLine,
    create_draft,
    create_return,
    receipt,
    receive_purchase,
)


@pytest.mark.django_db
class TestPurchaseReceipt:
    """Test purchase receipt flows."""

    def test_receipt_stocks_inventory(self, product, warehouse, supplier):
        """Test that a purchase receipt stocks the product."""
        from django.utils import timezone

        purchase = receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
            payment_mode="credit",
            date=timezone.localdate(),
        )

        assert purchase.purchase_no.startswith("PO-")
        assert purchase.grand_total == Decimal("15000.00")

        # Verify stock was created
        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("100.00")

    def test_receipt_posts_supplier_ledger(self, product, warehouse, supplier):
        """Test that unpaid purchases post to supplier ledger."""
        from django.utils import timezone

        receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
            payment_mode="credit",
            date=timezone.localdate(),
        )

        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("15000.00")

    def test_partial_payment_receipt(self, product, warehouse, supplier):
        """Test receipt with partial payment."""
        from django.utils import timezone

        purchase = receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            paid_amount=Decimal("10000.00"),
            payment_mode="cash",
            date=timezone.localdate(),
        )

        assert purchase.balance_due == Decimal("5000.00")
        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("5000.00")

    def test_return_restocks_and_credits_supplier(self, product, warehouse, supplier):
        """Test purchase return flow."""
        from django.utils import timezone

        # Create a purchase first
        purchase = receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
            payment_mode="credit",
            date=timezone.localdate(),
        )

        # Return 20kg
        pr = create_return(
            purchase=purchase,
            lines=[ReturnLine(
                product=product,
                unit="kg",
                quantity=Decimal("20.00"),
                unit_price=Decimal("150.00"),
            )],
            reason="Damaged",
            date=timezone.localdate(),
        )

        assert pr.return_no.startswith("PR-")
        assert pr.total_amount == Decimal("3000.00")

        # Verify stock decreased
        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("80.00")  # 100 - 20

        # Verify supplier was credited
        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("12000.00")  # 15000 - 3000

    def test_return_cannot_exceed_purchased_quantity(self, product, warehouse, supplier):
        """A return, or the sum of several returns, can never exceed what was purchased."""
        from django.utils import timezone

        purchase = receipt(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("20.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            paid_amount=Decimal("0.00"),
            payment_mode="credit",
            date=timezone.localdate(),
        )

        # First return of 15kg is within bounds.
        create_return(
            purchase=purchase,
            lines=[ReturnLine(
                product=product, unit="kg", quantity=Decimal("15.00"), unit_price=Decimal("150.00")
            )],
            reason="Damaged",
            date=timezone.localdate(),
        )

        # A second return for the remaining 5kg is exactly at the limit — allowed.
        create_return(
            purchase=purchase,
            lines=[ReturnLine(
                product=product, unit="kg", quantity=Decimal("5.00"), unit_price=Decimal("150.00")
            )],
            reason="Damaged",
            date=timezone.localdate(),
        )

        # A third return of even 0.001kg now exceeds what's left (0).
        with pytest.raises(BusinessRuleError) as exc_info:
            create_return(
                purchase=purchase,
                lines=[ReturnLine(
                    product=product, unit="kg", quantity=Decimal("0.01"), unit_price=Decimal("150.00")
                )],
                reason="Damaged",
                date=timezone.localdate(),
            )
        assert exc_info.value.code == "exceeds_purchased_quantity"

    def test_empty_receipt_rejected(self, supplier, warehouse):
        """Test that empty receipts are rejected."""
        from django.utils import timezone

        with pytest.raises(BusinessRuleError) as exc_info:
            receipt(
                supplier=supplier,
                warehouse=warehouse,
                lines=[],  # No lines
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                paid_amount=Decimal("0.00"),
                payment_mode="credit",
                date=timezone.localdate(),
            )
        assert exc_info.value.code == "empty_purchase"


@pytest.mark.django_db
class TestPurchaseDraftReceiveWorkflow:
    """Test the draft-PO -> receive flow (P3.3)."""

    def test_draft_posts_nothing(self, product, warehouse, supplier):
        """A draft PO is priced and line-itemized but posts zero stock/ledger."""
        from django.utils import timezone

        purchase = create_draft(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            date=timezone.localdate(),
        )

        assert purchase.purchase_no.startswith("PO-")
        assert purchase.status == DocumentStatus.DRAFT
        assert purchase.grand_total == Decimal("15000.00")
        assert purchase.balance_due == Decimal("15000.00")
        assert purchase.lines.count() == 1

        assert not product.stock_entries.filter(warehouse=warehouse).exists()
        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("0.00")

    def test_receive_posts_exactly_what_receipt_would(self, product, warehouse, supplier):
        """Receiving a draft posts the same stock/ledger effects as an immediate receipt."""
        from django.utils import timezone

        purchase = create_draft(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            date=timezone.localdate(),
        )

        received = receive_purchase(
            purchase=purchase, paid_amount=Decimal("10000.00"), payment_mode="cash"
        )

        assert received.status == DocumentStatus.COMPLETED
        assert received.balance_due == Decimal("5000.00")

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("100.00")
        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("5000.00")

    def test_double_receive_rejected(self, product, warehouse, supplier):
        """A purchase that has already been received cannot be received again."""
        from django.utils import timezone

        purchase = create_draft(
            supplier=supplier,
            warehouse=warehouse,
            lines=[ReceiptLine(
                product=product,
                unit="kg",
                quantity=Decimal("100.00"),
                unit_price=Decimal("150.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            date=timezone.localdate(),
        )
        receive_purchase(purchase=purchase)

        with pytest.raises(BusinessRuleError) as exc_info:
            receive_purchase(purchase=purchase)
        assert exc_info.value.code == "already_received"

    def test_draft_empty_lines_rejected(self, supplier, warehouse):
        """Drafts follow the same empty-lines guard as immediate receipts."""
        from django.utils import timezone

        with pytest.raises(BusinessRuleError) as exc_info:
            create_draft(
                supplier=supplier,
                warehouse=warehouse,
                lines=[],
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                date=timezone.localdate(),
            )
        assert exc_info.value.code == "empty_purchase"
