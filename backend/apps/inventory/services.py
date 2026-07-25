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

from apps.activity.constants import ACTION_ADJUSTMENT
from apps.activity.services import record_activity
from apps.catalog.models import Product, UnitType
from apps.company.models import Company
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


GRAMS_PER_KG = Decimal("1000")

#: Weight units. A weight product may be transacted in any of these.
WEIGHT_UNITS = frozenset({UnitType.BAG, UnitType.KILOGRAM, UnitType.GRAM})


def is_weight_based(product: Product) -> bool:
    """Whether this product's stock is measured by weight rather than counted."""
    return product.base_unit in WEIGHT_UNITS


def canonical_unit(product: Product) -> str:
    """
    The unit stock is stored in.

    ONE inventory, ONE number. For a weight product that number is **kilograms**
    and a bag is only packaging; for counted goods it is the product's own unit.

    Storing bags would be wrong: 500 g of a 40 kg bag is 0.0125 bags and 59.5 kg
    is 1.4875 bags, which at 3dp rounds to 1.488 bags = 59.52 kg — a silent 20 g
    drift on a single sale. Kilograms at 3dp are exact, because 0.001 kg IS one
    gram. Bags are therefore always derived and can never disagree with weight.
    """
    return UnitType.KILOGRAM if is_weight_based(product) else product.base_unit


def convert_to_base_unit(product: Product, quantity: Decimal, unit: str) -> Decimal:
    """
    Express `quantity` of `unit` in the product's canonical stock unit.

    This is the rule the whole business rests on, and why a cashier never
    calculates anything: selling 500 g removes 0.5 from the kilogram stock;
    selling one 40 kg bag removes 40.

    Raises BusinessRuleError rather than guessing when a conversion is not
    defined — silently assuming 1:1 would corrupt stock.

    Mirrors `frontend/src/lib/inventory/stock-engine.ts`; this side is
    authoritative for what is persisted.
    """
    if not is_weight_based(product):
        if unit != product.base_unit:
            raise BusinessRuleError(
                f"{product.name} is counted in {product.base_unit} and cannot be measured in {unit}.",
                code="not_weight_based",
            )
        return quantity

    if unit == UnitType.KILOGRAM:
        return quantity

    if unit == UnitType.GRAM:
        return quantity / GRAMS_PER_KG

    if unit == UnitType.BAG:
        if not product.bag_weight_kg:
            raise BusinessRuleError(
                f"{product.name} has no bag weight set, so bags cannot be converted to weight. "
                f"Set its bag weight first.",
                code="missing_bag_weight",
            )
        return quantity * product.bag_weight_kg

    raise BusinessRuleError(
        f"Cannot convert {unit} to kilograms for {product.name}.",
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
    enforce_negative_guard: bool = True,
) -> StockMovement:
    """
    Apply one signed stock movement and return the recorded row.

    `quantity` is signed and expressed in `unit`: negative decreases stock.
    The Stock row is locked for the duration, so concurrent callers queue rather
    than overwrite each other.

    `enforce_negative_guard` lets a caller resolve `Company.warn_negative_stock`
    once (outside a per-line loop) and thread the Owner's choice through —
    turning it off allows the sale/transfer/return to take stock negative
    instead of being rejected. Defaults to `True` so any caller that doesn't
    pass it explicitly keeps today's behavior.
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

    if (
        new_quantity < 0
        and not allow_negative
        and enforce_negative_guard
        and movement_type in STOCK_GUARDED_TYPES
    ):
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
    reference: str | None = None,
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

    movement = apply_movement(
        product=product,
        warehouse=warehouse,
        quantity=quantity,
        unit=unit,
        movement_type=movement_type,
        reference=reference,
        reason=reason,
        note=note,
        performed_by=performed_by,
        allow_negative=True,
    )
    record_activity(
        user=performed_by, action=ACTION_ADJUSTMENT, resource="StockMovement", resource_id=movement.id,
        description=f"Adjusted {product.name}: {quantity} {unit} ({reason})",
    )
    return movement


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

    enforce_negative_guard = Company.get_instance().warn_negative_stock
    out_movement = apply_movement(
        product=product, warehouse=source, quantity=-quantity, unit=unit,
        movement_type=MovementType.TRANSFER_OUT, reference=reference, performed_by=performed_by,
        enforce_negative_guard=enforce_negative_guard,
    )
    in_movement = apply_movement(
        product=product, warehouse=destination, quantity=quantity, unit=unit,
        movement_type=MovementType.TRANSFER_IN, reference=reference, performed_by=performed_by,
    )
    return out_movement, in_movement
