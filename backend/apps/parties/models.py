"""
Parties: customers and suppliers, each with an append-only ledger.

Design note — same "derived cache" pattern as `inventory.Stock`:
`outstanding_balance` / `outstanding_payable` are running caches maintained
exclusively by `apps.parties.services` under a row lock. The ledger entry
tables are the append-only truth the cache is derived from; nothing outside
that service module may write either.
"""

from __future__ import annotations

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.company.models import Company
from apps.core.models import BaseModel, TimeStampedModel

MONEY = {"max_digits": settings.MONEY_MAX_DIGITS, "decimal_places": settings.MONEY_DECIMAL_PLACES}
_NON_NEGATIVE = [MinValueValidator(0)]


class LedgerEntryKind(models.TextChoices):
    """Mirrors the frontend's `LedgerEntryKind` (`types/ledger.ts`)."""

    OPENING = "opening", "Opening balance"
    INVOICE = "invoice", "Invoice"
    PAYMENT = "payment", "Payment"
    RETURN = "return", "Return"
    ADJUSTMENT = "adjustment", "Adjustment"


class CustomerType(models.TextChoices):
    WALK_IN = "walk_in", "Walk-in"
    REGULAR = "regular", "Regular"


class CustomerSegment(models.TextChoices):
    RETAIL = "retail", "Retail"
    WHOLESALE = "wholesale", "Wholesale"
    VIP = "vip", "VIP"
    CREDIT = "credit", "Credit"


class PartyStatus(models.TextChoices):
    """Shared by Customer and Supplier — same three states either side."""

    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    BLOCKED = "blocked", "Blocked"


class Customer(BaseModel):
    """A buyer. Regular customers carry a receivable ledger; walk-ins are minimal."""

    customer_code = models.CharField(max_length=20, unique=True, db_index=True, blank=True)
    customer_type = models.CharField(
        max_length=16, choices=CustomerType.choices, default=CustomerType.REGULAR
    )
    segment = models.CharField(max_length=16, choices=CustomerSegment.choices, default=CustomerSegment.RETAIL)

    name = models.CharField(max_length=150, db_index=True)
    business_name = models.CharField(max_length=150, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    whatsapp = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    cnic = models.CharField(max_length=20, blank=True, null=True)
    address = models.CharField(max_length=200, blank=True, null=True)
    city = models.CharField(max_length=80, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)

    credit_limit = models.DecimalField(**MONEY, default=0, validators=_NON_NEGATIVE)
    # Positive = customer owes the business. Mutated only by parties.services.
    outstanding_balance = models.DecimalField(**MONEY, default=0)

    status = models.CharField(max_length=16, choices=PartyStatus.choices, default=PartyStatus.ACTIVE)
    # Free-form tags (VIP, Wholesale, Late Payment, ...) — additive on top of
    # `segment`, which stays the fixed pricing-tier enum other code relies on.
    tags = models.JSONField(default=list, blank=True)
    blocked_reason = models.CharField(
        max_length=200, blank=True, null=True,
        help_text="Why this customer was blocked — set alongside status=blocked.",
    )
    avatar = models.ImageField(upload_to="customers/", blank=True, null=True)
    registration_date = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "parties_customer"
        ordering = ["name"]
        indexes = [models.Index(fields=["customer_type", "is_active"])]

    def __str__(self) -> str:
        return f"{self.name} ({self.customer_code})"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and not self.customer_code:
            prefix = Company.get_instance().customer_prefix
            self.customer_code = f"{prefix}-{self.id:04d}"
            super().save(update_fields=["customer_code"])


class Supplier(BaseModel):
    """A vendor the business purchases stock from. Carries a payable ledger."""

    supplier_code = models.CharField(max_length=20, unique=True, db_index=True, blank=True)

    name = models.CharField(max_length=150, db_index=True)
    business_name = models.CharField(max_length=150, blank=True, null=True)
    contact_person = models.CharField(max_length=150, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    whatsapp = models.CharField(max_length=20, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    tax_number = models.CharField(max_length=40, blank=True, null=True, help_text="NTN / STRN.")
    address = models.CharField(max_length=200, blank=True, null=True)
    city = models.CharField(max_length=80, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)

    # Positive = business owes the supplier. Mutated only by parties.services.
    outstanding_payable = models.DecimalField(**MONEY, default=0)
    payment_terms_days = models.PositiveIntegerField(default=0)

    status = models.CharField(max_length=16, choices=PartyStatus.choices, default=PartyStatus.ACTIVE)
    registration_date = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "parties_supplier"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.supplier_code})"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)
        if is_new and not self.supplier_code:
            prefix = Company.get_instance().supplier_prefix
            self.supplier_code = f"{prefix}-{self.id:04d}"
            super().save(update_fields=["supplier_code"])


class CustomerLedgerEntry(TimeStampedModel):
    """
    One line of a customer's receivable ledger.

    `debit` increases the receivable (a sale), `credit` decreases it (a
    payment or return) — see `parties.services` for the posting rules.
    """

    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name="ledger_entries")
    date = models.DateTimeField(default=timezone.now, db_index=True)
    reference = models.CharField(max_length=40)
    description = models.CharField(max_length=200)
    debit = models.DecimalField(**MONEY, default=0)
    credit = models.DecimalField(**MONEY, default=0)
    balance = models.DecimalField(**MONEY, help_text="Running receivable balance after this entry.")
    kind = models.CharField(max_length=16, choices=LedgerEntryKind.choices)

    class Meta:
        db_table = "parties_customer_ledger_entry"
        ordering = ["date", "id"]
        indexes = [models.Index(fields=["customer", "date"])]

    def __str__(self) -> str:
        return f"{self.customer_id}: {self.kind} {self.reference}"


class SupplierLedgerEntry(TimeStampedModel):
    """
    One line of a supplier's payable ledger.

    Sign convention is inverted vs. the customer ledger: `credit` increases
    the payable (a purchase), `debit` decreases it (a payment or return).
    """

    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, related_name="ledger_entries")
    date = models.DateTimeField(default=timezone.now, db_index=True)
    reference = models.CharField(max_length=40)
    description = models.CharField(max_length=200)
    debit = models.DecimalField(**MONEY, default=0)
    credit = models.DecimalField(**MONEY, default=0)
    balance = models.DecimalField(**MONEY, help_text="Running payable balance after this entry.")
    kind = models.CharField(max_length=16, choices=LedgerEntryKind.choices)

    class Meta:
        db_table = "parties_supplier_ledger_entry"
        ordering = ["date", "id"]
        indexes = [models.Index(fields=["supplier", "date"])]

    def __str__(self) -> str:
        return f"{self.supplier_id}: {self.kind} {self.reference}"
