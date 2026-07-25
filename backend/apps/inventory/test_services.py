"""Inventory app tests."""

from decimal import Decimal

import pytest

from apps.core.exceptions import BusinessRuleError
from apps.inventory.models import MovementType, StockMovement
from apps.inventory.services import apply_movement


@pytest.mark.django_db
class TestInventoryMovements:
    """Test inventory stock movements."""

    def test_purchase_creates_stock(self, product, warehouse):
        """Test that purchase movements increase stock."""
        initial_qty = Decimal("50.00")
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=initial_qty,
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == initial_qty

    def test_sale_reduces_stock(self, product, warehouse):
        """Test that sales deduct stock."""
        # Stock in first
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # Sell some
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=-Decimal("30.00"),
            unit="kg",
            movement_type=MovementType.SALE,
            reference="INV-1",
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("70.00")

    def test_negative_stock_prevention_on_sale(self, product, warehouse):
        """Test that SALE movements cannot go negative."""
        # Stock in
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("20.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # Try to sell more than available
        with pytest.raises(BusinessRuleError) as exc_info:
            apply_movement(
                product=product,
                warehouse=warehouse,
                quantity=-Decimal("50.00"),
                unit="kg",
                movement_type=MovementType.SALE,
                reference="INV-1",
            )
        assert exc_info.value.code == "insufficient_stock"

    def test_sale_return_increases_stock(self, product, warehouse):
        """Test that returns restock inventory."""
        # Stock and sell
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=-Decimal("40.00"),
            unit="kg",
            movement_type=MovementType.SALE,
            reference="INV-1",
        )

        # Return some
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("10.00"),
            unit="kg",
            movement_type=MovementType.SALE_RETURN,
            reference="SR-1",
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("70.00")  # 100 - 40 + 10

    def test_purchase_return_reduces_stock(self, product, warehouse):
        """Test that purchase returns deduct stock."""
        # Stock in
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("100.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        # Return some to supplier
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=-Decimal("20.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE_RETURN,
            reference="PR-1",
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("80.00")

    def test_bag_to_kg_conversion_tracks_correctly(self, product, warehouse):
        """Test that bag-to-kg conversions track stock correctly."""
        # Product with 40kg per bag
        product.bag_weight_kg = Decimal("40.00")
        product.save()

        # Stock in 2 bags (80kg total)
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("2.00"),
            unit="bag",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        # Quantity stored in kg
        assert stock.quantity == Decimal("80.00")

        # Sell 1 bag in kg (40kg)
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=-Decimal("40.00"),
            unit="kg",
            movement_type=MovementType.SALE,
            reference="INV-1",
        )

        stock.refresh_from_db()
        assert stock.quantity == Decimal("40.00")

    def test_enforce_negative_guard_false_allows_oversell(self, product, warehouse):
        """`enforce_negative_guard=False` is the wiring `Company.warn_negative_stock`
        threads through — off means the Owner has chosen to allow negative stock."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("10.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )

        apply_movement(
            product=product, warehouse=warehouse, quantity=-Decimal("30.00"),
            unit="kg", movement_type=MovementType.SALE, reference="INV-1",
            enforce_negative_guard=False,
        )

        stock = product.stock_entries.get(warehouse=warehouse)
        assert stock.quantity == Decimal("-20.00")

    def test_enforce_negative_guard_true_still_blocks(self, product, warehouse):
        """The default (`True`) preserves today's behavior — nothing regresses
        for a caller that doesn't opt in to allowing negative stock."""
        apply_movement(
            product=product, warehouse=warehouse, quantity=Decimal("10.00"),
            unit="kg", movement_type=MovementType.PURCHASE, reference="PO-1",
        )

        with pytest.raises(BusinessRuleError) as exc_info:
            apply_movement(
                product=product, warehouse=warehouse, quantity=-Decimal("30.00"),
                unit="kg", movement_type=MovementType.SALE, reference="INV-1",
                enforce_negative_guard=True,
            )
        assert exc_info.value.code == "insufficient_stock"

    def test_movement_creates_history(self, product, warehouse):
        """Test that movements are recorded in history."""
        apply_movement(
            product=product,
            warehouse=warehouse,
            quantity=Decimal("50.00"),
            unit="kg",
            movement_type=MovementType.PURCHASE,
            reference="PO-1",
            performed_by=None,
        )

        movements = StockMovement.objects.filter(product=product, warehouse=warehouse)
        assert movements.count() == 1
        assert movements.first().movement_type == MovementType.PURCHASE
        assert movements.first().quantity == Decimal("50.00")
