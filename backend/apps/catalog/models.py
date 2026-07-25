"""
Catalog: categories, brands, units, and products.

The unit model is the heart of the Karyana business rules — a product tracked in
bags must know its bag weight, or the bag↔kilogram conversion the POS and
inventory depend on is impossible.
"""

from __future__ import annotations

import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from apps.core.models import BaseModel
from apps.parties.models import Supplier

MONEY = {"max_digits": settings.MONEY_MAX_DIGITS, "decimal_places": settings.MONEY_DECIMAL_PLACES}
QTY = {"max_digits": settings.QUANTITY_MAX_DIGITS, "decimal_places": settings.QUANTITY_DECIMAL_PLACES}


class UnitType(models.TextChoices):
    """Units traded in Pakistani grocery/wholesale."""

    BAG = "bag", "Bag (Thaila)"
    KILOGRAM = "kg", "Kilogram"
    GRAM = "g", "Gram"
    PIECE = "piece", "Piece"
    PACKET = "packet", "Packet"
    DOZEN = "dozen", "Dozen"
    LITRE = "litre", "Litre"
    CARTON = "carton", "Carton"


class StockStatus(models.TextChoices):
    IN_STOCK = "in_stock", "In Stock"
    LOW_STOCK = "low_stock", "Low Stock"
    OUT_OF_STOCK = "out_of_stock", "Out of Stock"


class Category(BaseModel):
    """Product category (Rice, Flour, Spices…)."""

    name = models.CharField(max_length=120, unique=True, db_index=True)
    name_ur = models.CharField(max_length=120, blank=True, default="", help_text="Urdu display name.")
    aliases = models.JSONField(
        default=list,
        blank=True,
        help_text="Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script.",
    )
    description = models.TextField(blank=True, null=True)
    parent = models.ForeignKey(
        "self",
        on_delete=models.PROTECT,  # never orphan a subcategory by deleting its parent
        null=True,
        blank=True,
        related_name="children",
        help_text="Optional parent category, for a simple two-level grouping.",
    )
    image = models.ImageField(upload_to="categories/", blank=True, null=True)
    sort_order = models.PositiveIntegerField(
        default=0, help_text="Lower values display first; ties break alphabetically."
    )

    class Meta:
        db_table = "catalog_category"
        ordering = ["sort_order", "name"]
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name


class Brand(BaseModel):
    """Product brand / manufacturer (National, Dalda…)."""

    name = models.CharField(max_length=120, unique=True, db_index=True)
    name_ur = models.CharField(max_length=120, blank=True, default="", help_text="Urdu display name.")
    aliases = models.JSONField(
        default=list,
        blank=True,
        help_text="Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script.",
    )
    description = models.TextField(blank=True, null=True)
    image = models.ImageField(upload_to="brands/", blank=True, null=True)
    sort_order = models.PositiveIntegerField(
        default=0, help_text="Lower values display first; ties break alphabetically."
    )

    class Meta:
        db_table = "catalog_brand"
        ordering = ["sort_order", "name"]

    def __str__(self) -> str:
        return self.name


class Unit(BaseModel):
    """A configurable unit of measure available when defining products."""

    name = models.CharField(max_length=60, unique=True)
    short_code = models.CharField(max_length=10)
    unit_type = models.CharField(max_length=16, choices=UnitType.choices, default=UnitType.PIECE)
    is_weight = models.BooleanField(
        default=False,
        help_text="Weight-based units participate in bag ↔ kilogram conversion.",
    )

    class Meta:
        db_table = "catalog_unit"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.short_code})"


class Product(BaseModel):
    """
    A sellable product.

    Stock is *not* stored here — it lives in `inventory.Stock`, per warehouse.
    A single denormalised quantity on the product would be wrong the moment a
    second warehouse exists, and would race under concurrent sales.
    """

    sku = models.CharField(max_length=40, unique=True, db_index=True, blank=True, verbose_name="SKU")
    name = models.CharField(max_length=150, db_index=True)
    name_ur = models.CharField(max_length=150, blank=True, default="", help_text="Urdu display name.")
    aliases = models.JSONField(
        default=list,
        blank=True,
        help_text="Alternate spellings (Roman Urdu, Urdu) so search matches regardless of script.",
    )
    description = models.TextField(blank=True, null=True)
    barcode = models.CharField(
        max_length=64,
        unique=True,
        db_index=True,
        null=True,
        blank=True,
        help_text="Scanned barcode (EAN/UPC). Optional — many loose/local goods have none.",
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,  # never orphan a product by deleting its category
        related_name="products",
        null=True,
        blank=True,
    )
    brand = models.ForeignKey(
        Brand,
        on_delete=models.PROTECT,
        related_name="products",
        null=True,
        blank=True,
    )
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,  # losing the default supplier is not a reason to block the product
        related_name="products",
        null=True,
        blank=True,
        help_text="Default/primary supplier for reordering — informational, not enforced on purchase.",
    )

    base_unit = models.CharField(
        max_length=16,
        choices=UnitType.choices,
        default=UnitType.PIECE,
        help_text="The unit stock is tracked in.",
    )
    bag_weight_kg = models.DecimalField(
        **QTY,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.001"))],
        help_text="Weight of one bag in kg. Required when base_unit is 'bag'; "
                  "enables selling loose kilograms from an opened bag.",
    )

    # Prices are quoted per `base_unit` (per bag for rice, per kg for loose
    # sugar). Other units are derived, so a price cannot disagree with itself.
    _NON_NEGATIVE = [MinValueValidator(Decimal("0"))]

    purchase_price = models.DecimalField(**MONEY, default=Decimal("0"), validators=_NON_NEGATIVE)
    wholesale_price = models.DecimalField(**MONEY, default=Decimal("0"), validators=_NON_NEGATIVE)
    retail_price = models.DecimalField(**MONEY, default=Decimal("0"), validators=_NON_NEGATIVE)
    vip_price = models.DecimalField(**MONEY, default=Decimal("0"), validators=_NON_NEGATIVE)
    dealer_price = models.DecimalField(
        **MONEY,
        default=Decimal("0"),
        validators=_NON_NEGATIVE,
        help_text="Reference cost quoted by the dealer/distributor — informational, not used in POS pricing.",
    )

    min_stock = models.DecimalField(
        **QTY,
        default=Decimal("0"),
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Low-stock alerts trigger at or below this quantity.",
    )
    max_stock = models.DecimalField(
        **QTY,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Optional upper stocking target — informational, no guard enforces it.",
    )
    reorder_level = models.DecimalField(
        **QTY,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="Optional reorder trigger, distinct from min_stock's low-stock alert threshold.",
    )

    image = models.ImageField(upload_to="products/", blank=True, null=True)

    expiry_date = models.DateField(
        null=True, blank=True, help_text="Optional — for perishable/pharmacy-style inventory."
    )
    batch_number = models.CharField(max_length=60, blank=True, null=True)

    class Meta:
        db_table = "catalog_product"
        ordering = ["name"]
        indexes = [
            models.Index(fields=["category", "is_active"]),
            models.Index(fields=["name", "is_active"]),
        ]
        constraints = [
            # A bag-tracked product without a bag weight cannot be converted to
            # kilograms, which would silently corrupt stock on a loose sale.
            # Enforced in the database so no code path can bypass it.
            models.CheckConstraint(
                condition=~models.Q(base_unit="bag") | models.Q(bag_weight_kg__gt=0),
                name="product_bag_requires_weight",
            ),
            models.CheckConstraint(
                condition=models.Q(purchase_price__gte=0)
                & models.Q(wholesale_price__gte=0)
                & models.Q(retail_price__gte=0)
                & models.Q(vip_price__gte=0),
                name="product_prices_non_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.sku})"

    def save(self, *args, **kwargs):
        """
        Auto-generate the SKU when left blank, so a shopkeeper adding a
        product doesn't have to invent a code by hand. Uses the same
        create-then-rename pattern as the document-numbering models
        (`Sale.invoice_no`, `Purchase.purchase_no`): a unique placeholder
        satisfies the NOT NULL/unique constraint on the first insert, then the
        row is renamed to a stable `SKU-00001`-style code using its own,
        guaranteed-unique primary key.
        """
        is_new = self._state.adding
        if is_new and not self.sku:
            self.sku = f"SKU-TEMP-{uuid.uuid4().hex[:12]}"
        super().save(*args, **kwargs)
        if is_new and self.sku.startswith("SKU-TEMP-"):
            self.sku = f"SKU-{self.id:05d}"
            super().save(update_fields=["sku"])

    @property
    def is_bag_tracked(self) -> bool:
        """Whether this product supports bag ↔ kilogram selling."""
        return self.base_unit == UnitType.BAG and bool(self.bag_weight_kg)

    @property
    def is_weight_based(self) -> bool:
        """Whether stock is measured by weight (canonical unit = kilograms)."""
        return self.base_unit in {UnitType.BAG, UnitType.KILOGRAM, UnitType.GRAM}

    @property
    def min_stock_canonical(self) -> Decimal:
        """
        `min_stock` in the canonical stock unit.

        min_stock is entered the way the shopkeeper thinks ("reorder at 20
        bags") but stock is stored canonically (kg). Comparing the two directly
        would silently misreport status — 59.25 kg is 1.5 bags, which is *below*
        a 20-bag threshold even though 59.25 > 20 as bare numbers.
        """
        if not self.is_weight_based:
            return self.min_stock
        if self.base_unit == UnitType.BAG:
            return self.min_stock * (self.bag_weight_kg or Decimal("0"))
        if self.base_unit == UnitType.GRAM:
            return self.min_stock / Decimal("1000")
        return self.min_stock  # already kilograms

    def price_for(self, tier: str) -> Decimal:
        """Price of one `base_unit` for a pricing tier ('retail', 'wholesale', or 'vip')."""
        if tier == "wholesale":
            return self.wholesale_price
        if tier == "vip":
            return self.vip_price
        return self.retail_price


class ProductUnitConversion(BaseModel):
    """
    An optional, named "sell in N of these at once" convenience for a counted
    (non-weight) product — e.g. "1 Carton = 24" on a piece-tracked product.

    This is deliberately NOT another `UnitType` enum entry: `base_unit` stays
    exactly what it always was, and every existing conversion path
    (`inventory.services.convert_to_base_unit`, `StockMovement.unit`,
    `Sale`/`PurchaseLine.unit`) is completely untouched. The frontend resolves
    "2 Carton" to `48 piece` at the input boundary *before* it is submitted —
    this row only supplies the ratio and label for that client-side lookup.
    """

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="unit_conversions")
    alternate_unit_label = models.CharField(max_length=40, help_text='e.g. "Carton", "Dozen Box".')
    conversion_ratio = models.DecimalField(
        **QTY,
        validators=[MinValueValidator(Decimal("0.001"))],
        help_text="1 alternate unit = this many of the product's base_unit.",
    )

    class Meta:
        db_table = "catalog_product_unit_conversion"
        ordering = ["alternate_unit_label"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "alternate_unit_label"], name="unique_alternate_unit_per_product"
            ),
        ]

    def __str__(self) -> str:
        return f"1 {self.alternate_unit_label} = {self.conversion_ratio} {self.product.base_unit}"
