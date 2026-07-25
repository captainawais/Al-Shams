"""
Sales: invoices, their lines, and customer returns.

Nothing outside `apps.sales.services` may create a Sale/SalesReturn — the
checkout and return flows must deduct stock (via `inventory.services`) and post
the customer ledger (via `parties.services`) in the same transaction the
invoice row is written in, or the three would drift out of sync.
"""

from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.catalog.models import Product, UnitType
from apps.company.models import Company
from apps.core.models import BaseModel, TimeStampedModel
from apps.parties.models import Customer

MONEY = {"max_digits": settings.MONEY_MAX_DIGITS, "decimal_places": settings.MONEY_DECIMAL_PLACES}
QTY = {"max_digits": settings.QUANTITY_MAX_DIGITS, "decimal_places": settings.QUANTITY_DECIMAL_PLACES}
_NON_NEGATIVE = [MinValueValidator(Decimal("0"))]


class DocumentStatus(models.TextChoices):
    """Mirrors the frontend's shared `DocumentStatus` (`types/trade.ts`)."""

    DRAFT = "draft", "Draft"
    CONFIRMED = "confirmed", "Confirmed"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"
    RETURNED = "returned", "Returned"


class PaymentMode(models.TextChoices):
    CASH = "cash", "Cash"
    CREDIT = "credit", "Credit"
    CARD = "card", "Card"
    BANK_TRANSFER = "bank_transfer", "Bank Transfer"
    MIXED = "mixed", "Mixed"


class PaymentStatus(models.TextChoices):
    PAID = "paid", "Paid"
    PARTIAL = "partial", "Partial"
    UNPAID = "unpaid", "Unpaid"


class Sale(BaseModel):
    """A sales invoice, produced exclusively by `sales.services.checkout`."""

    invoice_no = models.CharField(max_length=20, unique=True, db_index=True, blank=True)
    date = models.DateTimeField(default=timezone.now, db_index=True)
    customer = models.ForeignKey(
        Customer, on_delete=models.PROTECT, related_name="sales", null=True, blank=True,
        help_text="Null for an anonymous walk-in sale.",
    )

    payment_mode = models.CharField(max_length=16, choices=PaymentMode.choices)
    payment_status = models.CharField(max_length=16, choices=PaymentStatus.choices)
    status = models.CharField(max_length=16, choices=DocumentStatus.choices, default=DocumentStatus.COMPLETED)

    subtotal = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)
    discount_total = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0, validators=_NON_NEGATIVE)
    tax_amount = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)
    grand_total = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)
    paid_amount = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)
    balance_due = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)

    note = models.TextField(blank=True, null=True)

    class Meta:
        db_table = "sales_sale"
        ordering = ["-date"]
        indexes = [
            models.Index(fields=["customer", "-date"]),
            models.Index(fields=["payment_status"]),
        ]

    def __str__(self) -> str:
        return self.invoice_no

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and not self.invoice_no:
            # Starts past the mock's demo range so seeded and real invoices
            # never collide once the frontend points at the real backend.
            prefix = Company.get_instance().invoice_prefix
            self.invoice_no = f"{prefix}-{30000 + self.id}"
            super().save(update_fields=["invoice_no"])


class SaleLine(TimeStampedModel):
    """One product line on an invoice."""

    sale = models.ForeignKey(Sale, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="sale_lines")

    unit = models.CharField(max_length=16, choices=UnitType.choices)
    quantity = models.DecimalField(**QTY, validators=[MinValueValidator(Decimal("0.001"))])
    unit_price = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)
    discount = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)
    line_total = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)

    class Meta:
        db_table = "sales_sale_line"
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.sale.invoice_no}: {self.product.sku} x{self.quantity}"


class SalesReturn(BaseModel):
    """A credit note against a completed sale."""

    return_no = models.CharField(max_length=20, unique=True, db_index=True, blank=True)
    date = models.DateTimeField(default=timezone.now, db_index=True)
    sale = models.ForeignKey(Sale, on_delete=models.PROTECT, related_name="returns")

    reason = models.CharField(max_length=200)
    item_count = models.PositiveIntegerField(default=0)
    total_amount = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)
    status = models.CharField(max_length=16, choices=DocumentStatus.choices, default=DocumentStatus.COMPLETED)

    class Meta:
        db_table = "sales_return"
        ordering = ["-date"]

    def __str__(self) -> str:
        return self.return_no

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and not self.return_no:
            self.return_no = f"SR-{1000 + self.id}"
            super().save(update_fields=["return_no"])


class SalesReturnLine(TimeStampedModel):
    """One product line on a return, driving the stock reversal."""

    sales_return = models.ForeignKey(SalesReturn, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="sales_return_lines")

    unit = models.CharField(max_length=16, choices=UnitType.choices)
    quantity = models.DecimalField(**QTY, validators=[MinValueValidator(Decimal("0.001"))])
    unit_price = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)
    line_total = models.DecimalField(**MONEY, validators=_NON_NEGATIVE)

    class Meta:
        db_table = "sales_return_line"
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.sales_return.return_no}: {self.product.sku} x{self.quantity}"
