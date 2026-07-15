"""
Reusable query expressions for stock.

The canonical-unit conversion has to exist in SQL as well as in Python: a Python
property cannot be used in a `.filter()`, and duplicating the rule inline in each
ViewSet is exactly how the two drift apart. Defined once here, used everywhere.
"""

from __future__ import annotations

from decimal import Decimal

from django.db.models import Case, DecimalField, F, Q, Value, When

from apps.catalog.models import UnitType

_DECIMAL = DecimalField(max_digits=14, decimal_places=3)


def min_stock_canonical(prefix: str = "") -> Case:
    """
    SQL expression converting `min_stock` into the canonical stock unit.

    Mirrors `Product.min_stock_canonical`. `min_stock` is entered the way the
    shopkeeper thinks ("reorder at 20 bags") while stock is stored canonically
    (kg), so the two cannot be compared without this.

    :param prefix: relation path to the product, e.g. "product__" from Stock.
    """
    base_unit = f"{prefix}base_unit"
    min_stock = f"{prefix}min_stock"
    bag_weight = f"{prefix}bag_weight_kg"

    return Case(
        # Bags -> kilograms. A null bag weight would make the product invalid
        # anyway (the DB CheckConstraint forbids it), but COALESCE keeps the
        # expression total rather than yielding NULL and silently dropping rows.
        When(
            Q(**{base_unit: UnitType.BAG}),
            then=F(min_stock) * F(bag_weight),
        ),
        # Grams -> kilograms.
        When(
            Q(**{base_unit: UnitType.GRAM}),
            then=F(min_stock) / Value(Decimal("1000")),
        ),
        # Kilograms and counted units are already canonical.
        default=F(min_stock),
        output_field=_DECIMAL,
    )
