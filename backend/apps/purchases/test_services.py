"""Purchases app tests."""

from decimal import Decimal

import pytest

from apps.core.exceptions import BusinessRuleError
from apps.purchases.services import ReceiptLine, ReturnLine, create_return, receipt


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
            date=timezone.now().date(),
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
            date=timezone.now().date(),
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
            date=timezone.now().date(),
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
            date=timezone.now().date(),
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
            date=timezone.now().date(),
        )

        assert pr.return_no.startswith("PR-")
        assert pr.total_amount == Decimal("3000.00")

        # Verify stock decreased
        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("80.00")  # 100 - 20

        # Verify supplier was credited
        supplier.refresh_from_db()
        assert supplier.outstanding_payable == Decimal("12000.00")  # 15000 - 3000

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
                date=timezone.now().date(),
            )
        assert exc_info.value.code == "empty_purchase"
