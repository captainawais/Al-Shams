"""
Inventory services — the single place stock is allowed to change.

Everything here runs inside a transaction with a row-level lock. Two cashiers
selling the last bag at the same instant is a real scenario on a shop counter,
and a read-modify-write without a lock would oversell it.

Nothing outside this module may write Stock or StockMovement.
"""

from __future__ import annotations

import logging
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.catalog.models import Product, UnitType
from apps.core.exceptions import BusinessRuleError
from apps.inventory.models import MovementType, Stock, StockMovement, Warehouse

logger = logging.getLogger(__name__)

#: Movement types that must not take stock negative. A sale cannot ship goods
#: that are not there; a correction deliberately can (to fix a bad count).
STOCK_GUARDED_TYPES = frozenset({
    MovementType.SALE,
    MovementType.TRANSFER_OUT,
    MovementType.PURCHASE_RETURN,
})


def convert_to_base_unit(product: Product, quantity: Decimal, unit: str) -> Decimal:
    """
    Express `quantity` of `unit` in the product's base unit.

    This is the bag ↔ kilogram rule the whole business depends on: selling 5 kg
    of a 40 kg bag consumes 0.125 of a bag, leaving 0.875 (= 35 kg) loose.

    Raises BusinessRuleError rather than guessing when a conversion is not
    defined — silently assuming 1:1 would corrupt stock.
    """
    if unit == product.base_unit:
        return quantity

    # kg out of a bag-tracked product -> fraction of a bag.
    if unit == UnitType.KILOGRAM and product.base_unit == UnitType.BAG:
        if not product.bag_weight_kg:
            raise BusinessRuleError(
                f"{product.name} is sold by bag but has no bag weight set, so kilograms "
                f"cannot be converted. Set its bag weight first.",
                code="missing_bag_weight",
            )
        return quantity / product.bag_weight_kg

    # bags of a kg-tracked product -> kilograms.
    if unit == UnitType.BAG and product.base_unit == UnitType.KILOGRAM:
        if not product.bag_weight_kg:
            raise BusinessRuleError(
                f"{product.name} has no bag weight set, so bags cannot be converted to kilograms.",
                code="missing_bag_weight",
            )
        return quantity * product.bag_weight_kg

    raise BusinessRuleError(
        f"Cannot convert {unit} to {product.base_unit} for {product.name}.",
        code="unsupported_unit_conversion",
    )


def get_default_warehouse() -> Warehouse:
    """The warehouse used when a caller does not specify one."""
    warehouse = Warehouse.objects.filter(is_default=True).first() or Warehouse.objects.first()
    if warehouse is None:
        raise BusinessRuleError(
            "No warehouse exists. Create one before recording stock.",
            code="no_warehouse",
        )
    return warehouse


@transaction.atomic
def apply_movement(
    *,
    product: Product,
    warehouse: Warehouse,
    quantity: Decimal,
    unit: str,
    movement_type: str,
    reference: str | None = None,
    reason: str | None = None,
    note: str | None = None,
    performed_by=None,
    allow_negative: bool = False,
) -> StockMovement:
    """
    Apply one signed stock movement and return the recorded row.

    `quantity` is signed and expressed in `unit`: negative decreases stock.
    The Stock row is locked for the duration, so concurrent callers queue rather
    than overwrite each other.
    """
    delta_base = convert_to_base_unit(product, quantity, unit)

    # Lock this product/warehouse row. select_for_update() blocks any other
    # transaction touching the same row until this one commits, which is what
    # makes the read-modify-write below safe under concurrency.
    stock, _created = Stock.objects.select_for_update().get_or_create(
        product=product,
        warehouse=warehouse,
        defaults={"quantity": Decimal("0")},
    )

    new_quantity = stock.quantity + delta_base

    if new_quantity < 0 and not allow_negative and movement_type in STOCK_GUARDED_TYPES:
        available = _format_available(stock, product)
        raise BusinessRuleError(
            f"Not enough stock for {product.name}. Available: {available}.",
            code="insufficient_stock",
        )

    stock.quantity = new_quantity
    stock.last_movement_at = timezone.now()
    stock.save(update_fields=["quantity", "last_movement_at", "updated_at"])

    movement = StockMovement.objects.create(
        product=product,
        warehouse=warehouse,
        movement_type=movement_type,
        quantity=quantity,
        unit=unit,
        quantity_in_base_unit=delta_base,
        balance_after=new_quantity,
        reference=reference,
        reason=reason,
        note=note,
        performed_by=performed_by,
    )

    logger.info(
        "Stock movement %s: %s %s of %s -> balance %s",
        movement_type, quantity, unit, product.sku, new_quantity,
    )
    return movement


def _format_available(stock: Stock, product: Product) -> str:
    """Render availability the way the shopkeeper reads it, for error messages."""
    if product.is_bag_tracked:
        return f"{stock.bags} bag + {stock.loose_kg} kg"
    return f"{stock.quantity} {product.base_unit}"


@transaction.atomic
def record_adjustment(
    *,
    product: Product,
    warehouse: Warehouse,
    quantity: Decimal,
    unit: str,
    reason: str,
    note: str | None = None,
    performed_by=None,
) -> StockMovement:
    """
    Record a manual correction.

    Corrections may take stock negative on purpose — a physical count can reveal
    the books were wrong — so the guard is off here by design.
    """
    movement_type = MovementType.ADJUSTMENT_IN if quantity >= 0 else MovementType.ADJUSTMENT_OUT
    if reason == "damage":
        movement_type = MovementType.DAMAGE

    return apply_movement(
        product=product,
        warehouse=warehouse,
        quantity=quantity,
        unit=unit,
        movement_type=movement_type,
        reason=reason,
        note=note,
        performed_by=performed_by,
        allow_negative=True,
    )


@transaction.atomic
def transfer_stock(
    *,
    product: Product,
    source: Warehouse,
    destination: Warehouse,
    quantity: Decimal,
    unit: str,
    reference: str | None = None,
    performed_by=None,
) -> tuple[StockMovement, StockMovement]:
    """
    Move stock between warehouses as one atomic pair.

    Both legs share a transaction: stock can never leave the source without
    arriving at the destination.
    """
    if source.pk == destination.pk:
        raise BusinessRuleError("Source and destination warehouses must differ.", code="same_warehouse")
    if quantity <= 0:
        raise BusinessRuleError("Transfer quantity must be greater than zero.", code="invalid_quantity")

    out_movement = apply_movement(
        product=product, warehouse=source, quantity=-quantity, unit=unit,
        movement_type=MovementType.TRANSFER_OUT, reference=reference, performed_by=performed_by,
    )
    in_movement = apply_movement(
        product=product, warehouse=destination, quantity=quantity, unit=unit,
        movement_type=MovementType.TRANSFER_IN, reference=reference, performed_by=performed_by,
    )
    return out_movement, in_movement
