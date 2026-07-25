"""
Party ledger services — the single place `outstanding_balance` /
`outstanding_payable` are allowed to change.

Mirrors `inventory.services.apply_movement`: the cached balance on the party
row and the append-only ledger entry are written together, under a row lock,
inside one transaction. `apps.sales` and `apps.purchases` call these functions
rather than touching the ledger tables directly — parties never imports them,
avoiding a circular dependency.

Sign convention (must not be "simplified" — it is intentionally asymmetric):
* Customer ledger: `debit` increases the receivable (a sale/invoice),
  `credit` decreases it (a payment received or a return).
* Supplier ledger: `credit` increases the payable (a purchase),
  `debit` decreases it (a payment made or a return).
"""

from __future__ import annotations

from decimal import Decimal

from django.db import transaction

from apps.core.exceptions import BusinessRuleError
from apps.parties.models import (
    Customer,
    CustomerLedgerEntry,
    LedgerEntryKind,
    Supplier,
    SupplierLedgerEntry,
)

ZERO = Decimal("0")


def _validate_amount(amount: Decimal) -> None:
    if amount <= 0:
        raise BusinessRuleError("Ledger amount must be greater than zero.", code="invalid_amount")


@transaction.atomic
def _apply_customer_entry(
    customer: Customer,
    *,
    debit: Decimal = ZERO,
    credit: Decimal = ZERO,
    kind: str,
    reference: str,
    description: str = "",
) -> CustomerLedgerEntry:
    locked = Customer.all_objects.select_for_update().get(pk=customer.pk)
    new_balance = locked.outstanding_balance + debit - credit

    entry = CustomerLedgerEntry.objects.create(
        customer=locked,
        reference=reference,
        description=description,
        debit=debit,
        credit=credit,
        balance=new_balance,
        kind=kind,
    )

    locked.outstanding_balance = new_balance
    locked.save(update_fields=["outstanding_balance", "updated_at"])
    customer.outstanding_balance = new_balance
    return entry


@transaction.atomic
def _apply_supplier_entry(
    supplier: Supplier,
    *,
    debit: Decimal = ZERO,
    credit: Decimal = ZERO,
    kind: str,
    reference: str,
    description: str = "",
) -> SupplierLedgerEntry:
    locked = Supplier.all_objects.select_for_update().get(pk=supplier.pk)
    new_balance = locked.outstanding_payable + credit - debit

    entry = SupplierLedgerEntry.objects.create(
        supplier=locked,
        reference=reference,
        description=description,
        debit=debit,
        credit=credit,
        balance=new_balance,
        kind=kind,
    )

    locked.outstanding_payable = new_balance
    locked.save(update_fields=["outstanding_payable", "updated_at"])
    supplier.outstanding_payable = new_balance
    return entry


def post_customer_charge(
    customer: Customer, amount: Decimal, *, reference: str, description: str = "",
    kind: str = LedgerEntryKind.INVOICE,
) -> CustomerLedgerEntry:
    """A sale/invoice: increases what the customer owes."""
    _validate_amount(amount)
    return _apply_customer_entry(
        customer, debit=amount, kind=kind, reference=reference, description=description
    )


def post_customer_payment(
    customer: Customer, amount: Decimal, *, reference: str, description: str = "",
    kind: str = LedgerEntryKind.PAYMENT,
) -> CustomerLedgerEntry:
    """A payment received: decreases what the customer owes."""
    _validate_amount(amount)
    return _apply_customer_entry(
        customer, credit=amount, kind=kind, reference=reference, description=description
    )


def post_customer_return(
    customer: Customer, amount: Decimal, *, reference: str, description: str = "",
) -> CustomerLedgerEntry:
    """A sales return: decreases what the customer owes, same side as a payment."""
    _validate_amount(amount)
    return _apply_customer_entry(
        customer, credit=amount, kind=LedgerEntryKind.RETURN, reference=reference, description=description,
    )


def post_supplier_charge(
    supplier: Supplier, amount: Decimal, *, reference: str, description: str = "",
    kind: str = LedgerEntryKind.INVOICE,
) -> SupplierLedgerEntry:
    """A purchase: increases what the business owes the supplier."""
    _validate_amount(amount)
    return _apply_supplier_entry(
        supplier, credit=amount, kind=kind, reference=reference, description=description
    )


def post_supplier_payment(
    supplier: Supplier, amount: Decimal, *, reference: str, description: str = "",
    kind: str = LedgerEntryKind.PAYMENT,
) -> SupplierLedgerEntry:
    """A payment made: decreases what the business owes the supplier."""
    _validate_amount(amount)
    return _apply_supplier_entry(
        supplier, debit=amount, kind=kind, reference=reference, description=description
    )


def post_supplier_return(
    supplier: Supplier, amount: Decimal, *, reference: str, description: str = "",
) -> SupplierLedgerEntry:
    """A purchase return: decreases what the business owes, same side as a payment."""
    _validate_amount(amount)
    return _apply_supplier_entry(
        supplier, debit=amount, kind=LedgerEntryKind.RETURN, reference=reference, description=description,
    )


def get_customer_ledger(customer: Customer) -> dict:
    """Assembles the `PartyLedger` shape the frontend's ledger view expects."""
    entries = list(customer.ledger_entries.order_by("date", "id"))
    opening_entry = next((e for e in entries if e.kind == LedgerEntryKind.OPENING), None)
    return {
        "party_id": customer.id,
        "opening_balance": opening_entry.balance if opening_entry else ZERO,
        "closing_balance": customer.outstanding_balance,
        "total_debit": sum((e.debit for e in entries), ZERO),
        "total_credit": sum((e.credit for e in entries), ZERO),
        "entries": entries,
    }


def get_supplier_ledger(supplier: Supplier) -> dict:
    """Assembles the `PartyLedger` shape the frontend's ledger view expects."""
    entries = list(supplier.ledger_entries.order_by("date", "id"))
    opening_entry = next((e for e in entries if e.kind == LedgerEntryKind.OPENING), None)
    return {
        "party_id": supplier.id,
        "opening_balance": opening_entry.balance if opening_entry else ZERO,
        "closing_balance": supplier.outstanding_payable,
        "total_debit": sum((e.debit for e in entries), ZERO),
        "total_credit": sum((e.credit for e in entries), ZERO),
        "entries": entries,
    }


def _party_statement(entries_qs, *, start, end) -> dict:
    """
    Shared period-filtered statement logic for either ledger — a bank-statement
    style view: the balance carried in from before `start`, only the entries
    that fall inside `[start, end]`, and the balance carried out at `end`.

    Distinct from `get_customer_ledger`/`get_supplier_ledger`'s "opening balance"
    (which means the manually-entered OPENING-kind row) — this "opening" means
    "whatever the running balance already was the moment this window began".
    """
    prior_entry = entries_qs.filter(date__date__lt=start).order_by("-date", "-id").first()
    opening_balance = prior_entry.balance if prior_entry else ZERO

    entries = list(entries_qs.filter(date__date__gte=start, date__date__lte=end).order_by("date", "id"))
    closing_balance = entries[-1].balance if entries else opening_balance

    return {
        "opening_balance": opening_balance,
        "closing_balance": closing_balance,
        "total_debit": sum((e.debit for e in entries), ZERO),
        "total_credit": sum((e.credit for e in entries), ZERO),
        "entries": entries,
    }


@transaction.atomic
def merge_customers(*, target: Customer, source: Customer, performed_by=None) -> Customer:
    """
    Merge `source` into `target`: every sale and ledger entry moves over, the
    balances are summed, and `source` is deactivated (never hard-deleted, so
    its history stays intact under its own row for audit purposes).

    Deliberately does a local import of `apps.sales` rather than importing it
    at module scope — `parties` otherwise never depends on `sales`/`purchases`
    (see this module's docstring), and this one merge operation is the sole
    exception, so it stays contained to avoid a real circular import.
    """
    if target.pk == source.pk:
        raise BusinessRuleError("Cannot merge a customer into itself.", code="merge_same_customer")

    from apps.sales.models import Sale

    locked_target = Customer.all_objects.select_for_update().get(pk=target.pk)
    locked_source = Customer.all_objects.select_for_update().get(pk=source.pk)

    CustomerLedgerEntry.objects.filter(customer=locked_source).update(customer=locked_target)
    Sale.objects.filter(customer=locked_source).update(customer=locked_target)

    locked_target.outstanding_balance += locked_source.outstanding_balance
    locked_target.save(update_fields=["outstanding_balance", "updated_at"])

    locked_source.outstanding_balance = ZERO
    locked_source.is_active = False
    locked_source.save(update_fields=["outstanding_balance", "is_active", "updated_at"])

    return locked_target


def get_customer_summary(customer: Customer) -> dict:
    """
    Aggregate figures for the customer profile/analytics panel — computed
    from `Sale`/ledger data that already exists, not a new tracked total.

    Local import of `apps.sales` for the same reason as `merge_customers`.
    """
    from django.db.models import Avg, Count, Max, Sum

    from apps.sales.models import Sale

    sales = Sale.objects.filter(customer=customer)
    aggregates = sales.aggregate(
        total_purchases=Sum("grand_total"),
        total_paid=Sum("paid_amount"),
        invoice_count=Count("id"),
        average_sale=Avg("grand_total"),
        last_purchase_date=Max("date"),
    )
    last_payment = (
        customer.ledger_entries.filter(kind=LedgerEntryKind.PAYMENT).order_by("-date").first()
    )

    return {
        "total_purchases": aggregates["total_purchases"] or ZERO,
        "total_paid": aggregates["total_paid"] or ZERO,
        "invoice_count": aggregates["invoice_count"] or 0,
        "average_sale": aggregates["average_sale"] or ZERO,
        "last_purchase_date": aggregates["last_purchase_date"],
        "last_payment_date": last_payment.date if last_payment else None,
        "outstanding_balance": customer.outstanding_balance,
    }


def get_customer_statement(customer: Customer, start, end) -> dict:
    """Period-filtered customer ledger — for a printable/exportable statement."""
    statement = _party_statement(customer.ledger_entries.all(), start=start, end=end)
    return {"party_id": customer.id, **statement}


def get_supplier_statement(supplier: Supplier, start, end) -> dict:
    """Period-filtered supplier ledger — for a printable/exportable statement."""
    statement = _party_statement(supplier.ledger_entries.all(), start=start, end=end)
    return {"party_id": supplier.id, **statement}
