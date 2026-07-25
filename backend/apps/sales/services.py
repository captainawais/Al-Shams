"""
Sales services — checkout and returns.

Both flows are one atomic transaction spanning three apps: the invoice/return
row here, the stock movement in `inventory.services`, and (for credit) the
customer ledger entry in `parties.services`. If any leg fails the whole sale
is rolled back — a Sale row must never exist without matching stock and
ledger effects.

Money math mirrors `frontend/src/features/pos/utils/cart-math.ts` exactly
(line discounts first, then the order discount, then tax on what's left) so
the backend's authoritative total always matches what the cashier previewed.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction

from apps.activity.constants import ACTION_CHECKOUT
from apps.activity.services import record_activity
from apps.catalog.models import Product
from apps.company.models import Company
from apps.core.exceptions import BusinessRuleError
from apps.inventory import services as inventory_services
from apps.inventory.models import MovementType
from apps.parties import services as party_services
from apps.parties.models import Customer, PartyStatus
from apps.sales.models import (
    DocumentStatus,
    PaymentMode,
    PaymentStatus,
    Sale,
    SaleLine,
    SalesReturn,
    SalesReturnLine,
)

CENTS = Decimal("0.01")


def _round2(value: Decimal) -> Decimal:
    return value.quantize(CENTS, rounding=ROUND_HALF_UP)


@dataclass
class CheckoutLine:
    product: Product
    unit: str
    quantity: Decimal
    unit_price: Decimal
    discount: Decimal = Decimal("0")


@dataclass
class PaymentTender:
    method: str
    amount: Decimal
    reference: str | None = None


@transaction.atomic
def checkout(
    *,
    customer: Customer | None,
    lines: Sequence[CheckoutLine],
    order_discount: Decimal,
    tax_rate: Decimal,
    payments: Sequence[PaymentTender],
    note: str | None = None,
    performed_by=None,
) -> Sale:
    """
    Complete a POS sale: price it, deduct stock, post the customer ledger, and
    record the invoice — all inside one transaction.
    """
    if not lines:
        raise BusinessRuleError("A sale must have at least one line.", code="empty_sale")

    warehouse = inventory_services.get_default_warehouse()
    # Resolved once per checkout, not per line — a per-line singleton lookup
    # inside this loop would be a needless query multiplied by cart size.
    enforce_negative_guard = Company.get_instance().warn_negative_stock

    line_gross_totals = [_round2(line.quantity * line.unit_price) for line in lines]
    subtotal = _round2(sum(line_gross_totals, Decimal("0")))
    line_discounts = _round2(
        sum(
            (min(d.discount, g) for d, g in zip(lines, line_gross_totals, strict=True)),
            Decimal("0"),
        )
    )

    after_line_discounts = max(Decimal("0"), _round2(subtotal - line_discounts))
    applied_order_discount = min(max(Decimal("0"), order_discount), after_line_discounts)
    taxable_base = _round2(after_line_discounts - applied_order_discount)
    tax_amount = _round2(taxable_base * max(Decimal("0"), tax_rate) / Decimal("100"))
    grand_total = _round2(taxable_base + tax_amount)
    discount_total = _round2(line_discounts + applied_order_discount)

    paid_amount = _round2(sum((p.amount for p in payments), Decimal("0")))
    balance_due = max(Decimal("0"), _round2(grand_total - paid_amount))

    if balance_due > 0 and customer is None:
        raise BusinessRuleError(
            "A walk-in sale cannot carry a balance due — select a customer for credit.",
            code="walk_in_requires_full_payment",
        )

    if balance_due > 0 and customer is not None and customer.status == PartyStatus.BLOCKED:
        raise BusinessRuleError(
            f"{customer.name} is blocked and cannot be sold to on credit.",
            code="customer_blocked",
        )

    if len(payments) > 1:
        payment_mode = PaymentMode.MIXED
    elif len(payments) == 1:
        payment_mode = payments[0].method
    else:
        payment_mode = PaymentMode.CREDIT

    if balance_due <= 0:
        payment_status = PaymentStatus.PAID
    elif paid_amount > 0:
        payment_status = PaymentStatus.PARTIAL
    else:
        payment_status = PaymentStatus.UNPAID

    sale = Sale.objects.create(
        customer=customer,
        payment_mode=payment_mode,
        payment_status=payment_status,
        status=DocumentStatus.COMPLETED,
        subtotal=subtotal,
        discount_total=discount_total,
        tax_rate=tax_rate,
        tax_amount=tax_amount,
        grand_total=grand_total,
        paid_amount=paid_amount,
        balance_due=balance_due,
        note=note,
        created_by=performed_by,
        updated_by=performed_by,
    )

    for line, gross in zip(lines, line_gross_totals, strict=True):
        line_total = max(Decimal("0"), _round2(gross - line.discount))
        SaleLine.objects.create(
            sale=sale,
            product=line.product,
            unit=line.unit,
            quantity=line.quantity,
            unit_price=line.unit_price,
            discount=line.discount,
            line_total=line_total,
        )
        # Raises BusinessRuleError (insufficient_stock) if this would oversell —
        # a sale can never be recorded without the stock to back it.
        inventory_services.apply_movement(
            product=line.product,
            warehouse=warehouse,
            quantity=-line.quantity,
            unit=line.unit,
            movement_type=MovementType.SALE,
            reference=sale.invoice_no,
            performed_by=performed_by,
            enforce_negative_guard=enforce_negative_guard,
        )

    if customer is not None and balance_due > 0:
        # Only the unpaid remainder becomes a receivable — cash/card tendered
        # at the counter was already settled and never touches the ledger.
        party_services.post_customer_charge(
            customer, balance_due, reference=sale.invoice_no, description=f"Sale {sale.invoice_no}",
        )

    record_activity(
        user=performed_by, action=ACTION_CHECKOUT, resource="Sale", resource_id=sale.id,
        description=f"Checkout {sale.invoice_no} total {sale.grand_total}",
    )
    return sale


@dataclass
class ReturnLine:
    product: Product
    unit: str
    quantity: Decimal
    unit_price: Decimal


@transaction.atomic
def create_return(
    *,
    sale: Sale,
    lines: Sequence[ReturnLine],
    reason: str,
    performed_by=None,
) -> SalesReturn:
    """Record a customer return against a completed sale: restock and credit the ledger."""
    if not lines:
        raise BusinessRuleError("A return must have at least one line.", code="empty_return")

    warehouse = inventory_services.get_default_warehouse()
    total_amount = _round2(
        sum((_round2(line.quantity * line.unit_price) for line in lines), Decimal("0"))
    )

    sales_return = SalesReturn.objects.create(
        sale=sale,
        reason=reason,
        item_count=len(lines),
        total_amount=total_amount,
        status=DocumentStatus.COMPLETED,
        created_by=performed_by,
        updated_by=performed_by,
    )

    for line in lines:
        line_total = _round2(line.quantity * line.unit_price)
        SalesReturnLine.objects.create(
            sales_return=sales_return,
            product=line.product,
            unit=line.unit,
            quantity=line.quantity,
            unit_price=line.unit_price,
            line_total=line_total,
        )
        # Returns are never guarded against negative stock — goods are coming
        # back in, so the movement is always positive.
        inventory_services.apply_movement(
            product=line.product,
            warehouse=warehouse,
            quantity=line.quantity,
            unit=line.unit,
            movement_type=MovementType.SALE_RETURN,
            reference=sales_return.return_no,
            performed_by=performed_by,
        )

    if sale.customer is not None:
        party_services.post_customer_return(
            sale.customer, total_amount, reference=sales_return.return_no,
            description=f"Return against {sale.invoice_no}",
        )

    return sales_return
