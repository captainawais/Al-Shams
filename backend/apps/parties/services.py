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
