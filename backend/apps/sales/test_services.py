"""Sales app tests."""

from decimal import Decimal

import pytest

from apps.core.exceptions import BusinessRuleError
from apps.inventory.models import MovementType
from apps.inventory.services import apply_movement
from apps.sales.services import CheckoutLine, PaymentTender, checkout


@pytest.mark.django_db
class TestCheckout:
    """Test POS checkout flows."""

    def test_simple_cash_sale(self, product, warehouse, customer):
        """Test a simple cash-paid sale."""
        # Stock product
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # Checkout with cash
        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product,
                unit="kg",
                quantity=Decimal("10.00"),
                unit_price=Decimal("200.00"),
                discount=Decimal("0.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("2000.00"))],
        )

        assert sale.invoice_no.startswith("INV-")
        assert sale.grand_total == Decimal("2000.00")
        assert sale.paid_amount == Decimal("2000.00")
        assert sale.balance_due == Decimal("0.00")
        assert sale.payment_status == "paid"

    def test_partial_payment_sale_requires_customer(self, product, warehouse):
        """Test that a walk-in customer cannot carry a balance."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        with pytest.raises(BusinessRuleError) as exc_info:
            checkout(
                customer=None,  # Walk-in
                lines=[CheckoutLine(
                    product=product,
                    unit="kg",
                    quantity=Decimal("10.00"),
                    unit_price=Decimal("200.00"),
                )],
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                payments=[PaymentTender(method="cash", amount=Decimal("1000.00"))],  # Only 50% paid
            )
        assert exc_info.value.code == "walk_in_requires_full_payment"

    def test_blocked_customer_cannot_buy_on_credit(self, product, warehouse, customer):
        """A blocked customer cannot carry a balance due — the same guard as a walk-in."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("100.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )
        customer.status = "blocked"
        customer.save(update_fields=["status"])

        with pytest.raises(BusinessRuleError) as exc_info:
            checkout(
                customer=customer,
                lines=[CheckoutLine(
                    product=product, unit="kg", quantity=Decimal("10.00"), unit_price=Decimal("200.00"),
                )],
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                payments=[PaymentTender(method="cash", amount=Decimal("1000.00"))],  # Only 50% paid
            )
        assert exc_info.value.code == "customer_blocked"

    def test_blocked_customer_can_still_pay_in_full(self, product, warehouse, customer):
        """Blocking only stops new credit — a fully-paid sale is unaffected."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("100.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )
        customer.status = "blocked"
        customer.save(update_fields=["status"])

        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product, unit="kg", quantity=Decimal("10.00"), unit_price=Decimal("200.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("2000.00"))],
        )
        assert sale.balance_due == Decimal("0.00")

    def test_credit_sale_with_customer(self, product, warehouse, customer):
        """Test a full credit sale (customer ledger posting)."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product,
                unit="kg",
                quantity=Decimal("10.00"),
                unit_price=Decimal("200.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[],  # No payment
        )

        assert sale.balance_due == Decimal("2000.00")
        assert sale.payment_status == "unpaid"

        # Verify customer balance was incremented
        customer.refresh_from_db()
        assert customer.outstanding_balance == Decimal("2000.00")

    def test_line_discount_caps_at_line_gross(self, product, warehouse, customer):
        """Test that line discounts cannot exceed line totals."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # Discount of 5000 on a 2000 line should cap at 2000
        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product,
                unit="kg",
                quantity=Decimal("10.00"),
                unit_price=Decimal("200.00"),
                discount=Decimal("5000.00"),  # More than line gross
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("1.00"))],
        )

        # Line should be: (10 * 200) - min(5000, 2000) = 0
        assert sale.subtotal == Decimal("2000.00")
        assert sale.discount_total == Decimal("2000.00")
        assert sale.grand_total == Decimal("0.00")

    def test_tax_calculated_correctly(self, product, warehouse, customer):
        """Test tax calculation."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # 10kg @ 200 = 2000, 15% tax = 300, total = 2300
        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product,
                unit="kg",
                quantity=Decimal("10.00"),
                unit_price=Decimal("200.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("15.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("2300.00"))],
        )

        assert sale.tax_amount == Decimal("300.00")
        assert sale.grand_total == Decimal("2300.00")

    def test_stock_deducted_on_checkout(self, product, warehouse, customer):
        """Test that stock is deducted when sale is recorded."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product,
                unit="kg",
                quantity=Decimal("30.00"),
                unit_price=Decimal("200.00"),
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("6000.00"))],
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("70.00")  # 100 - 30

    def test_empty_sale_rejected(self, customer):
        """Test that empty sales are rejected."""
        with pytest.raises(BusinessRuleError) as exc_info:
            checkout(
                customer=customer,
                lines=[],  # No lines
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                payments=[PaymentTender(method="cash", amount=Decimal("100.00"))],
            )
        assert exc_info.value.code == "empty_sale"


@pytest.mark.django_db
class TestWarnNegativeStockWiring:
    """
    `Company.warn_negative_stock` previously sat in the database unread by
    checkout — the guard was unconditional regardless of the toggle. Confirms
    the fix: off allows an oversell, on (today's only real behavior) still
    blocks it.
    """

    def _set_flag(self, value: bool):
        from apps.company.models import Company

        company = Company.get_instance()
        company.warn_negative_stock = value
        company.save()

    def test_disabling_the_flag_allows_an_oversell(self, product, warehouse, customer):
        self._set_flag(False)
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("5.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )

        sale = checkout(
            customer=customer,
            lines=[CheckoutLine(
                product=product, unit="kg", quantity=Decimal("20.00"), unit_price=Decimal("100.00")
            )],
            order_discount=Decimal("0.00"),
            tax_rate=Decimal("0.00"),
            payments=[PaymentTender(method="cash", amount=Decimal("2000.00"))],
        )

        assert sale.grand_total == Decimal("2000.00")
        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("-15.00")

    def test_enabling_the_flag_still_blocks_an_oversell(self, product, warehouse, customer):
        self._set_flag(True)
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("5.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )

        with pytest.raises(BusinessRuleError) as exc_info:
            checkout(
                customer=customer,
                lines=[CheckoutLine(
                    product=product, unit="kg", quantity=Decimal("20.00"), unit_price=Decimal("100.00")
                )],
                order_discount=Decimal("0.00"),
                tax_rate=Decimal("0.00"),
                payments=[PaymentTender(method="cash", amount=Decimal("2000.00"))],
            )
        assert exc_info.value.code == "insufficient_stock"
