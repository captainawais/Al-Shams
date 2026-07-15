"""
Inventory: warehouses, per-warehouse stock, and the movement ledger.

Design note — stock is derived, not authoritative:
`StockMovement` is the append-only truth. `Stock.quantity` is a running cache so
lists and the POS do not have to SUM the whole movement table on every read.
Every write goes through `inventory.services`, which updates both inside one
transaction with a row lock.
"""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.db import models

from apps.catalog.models import Product, StockStatus, UnitType
from apps.core.models import BaseModel, TimeStampedModel

QTY = {"max_digits": settings.QUANTITY_MAX_DIGITS, "decimal_places": settings.QUANTITY_DECIMAL_PLACES}
MONEY = {"max_digits": settings.MONEY_MAX_DIGITS, "decimal_places": settings.MONEY_DECIMAL_PLACES}


class MovementType(models.TextChoices):
    """Why stock moved. Mirrors the frontend's movement taxonomy."""

    PURCHASE = "purchase", "Purchase"
    SALE = "sale", "Sale"
    PURCHASE_RETURN = "purchase_return", "Purchase Return"
    SALE_RETURN = "sale_return", "Sale Return"
    ADJUSTMENT_IN = "adjustment_in", "Adjustment In"
    ADJUSTMENT_OUT = "adjustment_out", "Adjustment Out"
    DAMAGE = "damage", "Damage"
    TRANSFER_IN = "transfer_in", "Transfer In"
    TRANSFER_OUT = "transfer_out", "Transfer Out"


class AdjustmentReason(models.TextChoices):
    STOCK_COUNT = "stock_count", "Physical stock count"
    DAMAGE = "damage", "Damaged goods"
    EXPIRY = "expiry", "Expired goods"
    THEFT = "theft", "Theft / loss"
    OPENING_STOCK = "opening_stock", "Opening stock"
    CORRECTION = "correction", "Data correction"


class Warehouse(BaseModel):
    """A physical location where stock is held."""

    name = models.CharField(max_length=80, unique=True)
    code = models.CharField(max_length=20, unique=True, db_index=True)
    address = models.CharField(max_length=200, blank=True, null=True)
    city = models.CharField(max_length=80, blank=True, null=True)
    is_default = models.BooleanField(
        default=False,
        help_text="New purchases and POS sales use this location.",
    )

    class Meta:
        db_table = "inventory_warehouse"
        ordering = ["name"]
        constraints = [
            # Exactly one default: a second one would make "where did this sale
            # deduct from?" ambiguous.
            models.UniqueConstraint(
                fields=["is_default"],
                condition=models.Q(is_default=True, is_active=True),
                name="only_one_default_warehouse",
            )
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"

    def save(self, *args, **kwargs):
        # Promote this warehouse to default by demoting the incumbent, rather
        # than letting the unique constraint raise at the database.
        if self.is_default:
            Warehouse.objects.filter(is_default=True).exclude(pk=self.pk).update(is_default=False)
        super().save(*args, **kwargs)


class Stock(TimeStampedModel):
    """
    A product's quantity in one warehouse — the single source of truth.

    `quantity` is held in the product's CANONICAL unit: kilograms for weight
    products, a plain count otherwise. Bags are never stored; they are derived
    (see `bags` / `loose_kg` / `loose_grams`), which is what makes it impossible
    for the bag count and the weight to disagree.

    Kilograms at 3dp are exact to the gram, so a 500 g sale is represented
    perfectly. See `services.canonical_unit` for why storing bags would drift.
    """

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="stock_entries")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="stock_entries")

    quantity = models.DecimalField(**QTY, default=Decimal("0"))
    last_movement_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "inventory_stock"
        # One row per product per warehouse — this is what makes
        # select_for_update() a correct lock against concurrent sales.
        constraints = [
            models.UniqueConstraint(fields=["product", "warehouse"], name="unique_product_per_warehouse"),
        ]
        indexes = [models.Index(fields=["warehouse", "product"])]

    def __str__(self) -> str:
        return f"{self.product.sku} @ {self.warehouse.code}: {self.quantity}"

    @property
    def status(self) -> str:
        """
        Derived stock status — always agrees with quantity by construction.

        Compared against `min_stock_canonical`, not `min_stock`: the threshold is
        entered in bags but stock is stored in kilograms, and comparing those
        raw numbers would misreport status.
        """
        if self.quantity <= 0:
            return StockStatus.OUT_OF_STOCK
        if self.quantity <= self.product.min_stock_canonical:
            return StockStatus.LOW_STOCK
        return StockStatus.IN_STOCK

    @property
    def is_weight_based(self) -> bool:
        """Whether this position is measured by weight rather than counted."""
        return self.product.base_unit in {UnitType.BAG, UnitType.KILOGRAM, UnitType.GRAM}

    @property
    def total_grams(self) -> int | None:
        """
        Total weight in whole grams, or None for counted goods.

        The bag/kg/g split below is computed from this integer rather than from
        floats, so 59.25 kg can never render as "19 kg 249 g".
        """
        if not self.is_weight_based:
            return None
        return int((self.quantity * 1000).to_integral_value(rounding=ROUND_HALF_UP))

    @property
    def _breakdown(self) -> tuple[int | None, int, int]:
        """(bags, loose_kg, loose_grams) derived from total_grams."""
        total_g = self.total_grams or 0
        bag_weight = self.product.bag_weight_kg

        if not bag_weight or bag_weight <= 0:
            # A weight product with no bag concept: kg + g only.
            whole_kg = total_g // 1000
            return None, whole_kg, total_g - whole_kg * 1000

        grams_per_bag = int((bag_weight * 1000).to_integral_value(rounding=ROUND_HALF_UP))
        bags = total_g // grams_per_bag
        remainder = total_g - bags * grams_per_bag
        loose_kg = remainder // 1000
        return bags, loose_kg, remainder - loose_kg * 1000

    @property
    def bags(self) -> int | None:
        """Whole unopened bags. None when the product has no bag weight."""
        if not self.is_weight_based:
            return None
        return self._breakdown[0]

    @property
    def loose_kg(self) -> int | None:
        """Whole kilograms remaining after the full bags."""
        if not self.is_weight_based:
            return None
        return self._breakdown[1]

    @property
    def loose_grams(self) -> int | None:
        """Grams remaining after the whole kilograms."""
        if not self.is_weight_based:
            return None
        return self._breakdown[2]

    @property
    def stock_value(self) -> Decimal:
        """
        Valuation at purchase cost.

        purchase_price is quoted per `base_unit` (per bag for rice), while
        quantity is canonical (kg), so the price is converted before multiplying
        — otherwise a 40 kg bag would be valued as if it were one kilogram.
        """
        price_per_canonical = self.product.purchase_price
        if self.product.base_unit == UnitType.BAG and self.product.bag_weight_kg:
            price_per_canonical = self.product.purchase_price / self.product.bag_weight_kg
        elif self.product.base_unit == UnitType.GRAM:
            price_per_canonical = self.product.purchase_price * 1000
        return (self.quantity * price_per_canonical).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class StockMovement(TimeStampedModel):
    """
    An append-only record of every stock change.

    Never updated or deleted: this is the audit trail that explains how a
    quantity came to be, and it is what a stock-take is reconciled against.
    """

    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="movements")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, related_name="movements")

    movement_type = models.CharField(max_length=24, choices=MovementType.choices, db_index=True)

    quantity = models.DecimalField(
        **QTY,
        help_text="Signed, in `unit`: positive increases stock, negative decreases it.",
    )
    unit = models.CharField(
        max_length=16,
        choices=UnitType.choices,
        help_text="The unit the operator entered. Converted to the base unit before applying.",
    )
    quantity_in_base_unit = models.DecimalField(
        **QTY,
        help_text="Signed quantity after unit conversion — this is what moved stock.",
    )

    balance_after = models.DecimalField(**QTY, help_text="On-hand in the base unit after this movement.")

    reference = models.CharField(
        max_length=40,
        blank=True,
        null=True,
        db_index=True,
        help_text="Source document, e.g. INV-24817 or PO-3312.",
    )
    reason = models.CharField(max_length=24, choices=AdjustmentReason.choices, blank=True, null=True)
    note = models.TextField(blank=True, null=True)

    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="stock_movements",
    )

    class Meta:
        db_table = "inventory_stock_movement"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["product", "-created_at"]),
            models.Index(fields=["movement_type", "-created_at"]),
            models.Index(fields=["reference"]),
        ]

    def __str__(self) -> str:
        return f"{self.movement_type} {self.quantity} {self.unit} of {self.product.sku}"
