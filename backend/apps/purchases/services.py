"""
Purchase services — receipt and returns.

Both flows are atomic transactions spanning three apps: the purchase row here,
the stock movement in `inventory.services`, and the supplier ledger entry in
`parties.services`. If any leg fails the whole purchase is rolled back.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction

from apps.catalog.models import Product
from apps.core.exceptions import BusinessRuleError
from apps.inventory import services as inventory_services
from apps.inventory.models import MovementType
from apps.parties import services as party_services
from apps.purchases.models import (
    DocumentStatus,
    PaymentStatus,
    Purchase,
    PurchaseLine,
    PurchaseReturn,
    PurchaseReturnLine,
)

CENTS = Decimal("0.01")


def _round2(value: Decimal) -> Decimal:
    return value.quantize(CENTS, rounding=ROUND_HALF_UP)


@dataclass
class ReceiptLine:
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
def receipt(
    *,
    supplier,
    warehouse,
    lines: Sequence[ReceiptLine],
    order_discount: Decimal,
    tax_rate: Decimal,
    paid_amount: Decimal,
    payment_mode: str,
    date=None,
    supplier_invoice_no: str | None = None,
    note: str | None = None,
    performed_by=None,
) -> Purchase:
    """
    Record a purchase receipt: price it, stock in, post the supplier ledger,
    and record the PO — all inside one transaction.
    """
    from django.utils import timezone

    if date is None:
        date = timezone.now().date()
    if not lines:
        raise BusinessRuleError("A purchase must have at least one line.", code="empty_purchase")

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

    paid_amount = _round2(paid_amount)
    balance_due = max(Decimal("0"), _round2(grand_total - paid_amount))

    if len(payment_mode.split(",")) > 1:
        payment_status_val = PaymentStatus.PARTIAL
    elif paid_amount >= grand_total:
        payment_status_val = PaymentStatus.PAID
    else:
        payment_status_val = PaymentStatus.UNPAID

    purchase = Purchase.objects.create(
        date=date,
        supplier=supplier,
        warehouse=warehouse,
        supplier_invoice_no=supplier_invoice_no,
        payment_mode=payment_mode,
        payment_status=payment_status_val,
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
        PurchaseLine.objects.create(
            purchase=purchase,
            product=line.product,
            unit=line.unit,
            quantity=line.quantity,
            unit_price=line.unit_price,
            discount=line.discount,
            line_total=line_total,
        )
        # Stock in — no guard, suppliers always deliver correctly (from our perspective).
        inventory_services.apply_movement(
            product=line.product,
            warehouse=warehouse,
            quantity=line.quantity,
            unit=line.unit,
            movement_type=MovementType.PURCHASE,
            reference=purchase.purchase_no,
            performed_by=performed_by,
        )

    if balance_due > 0:
        # The unpaid portion is owed to the supplier.
        party_services.post_supplier_charge(
            supplier,
            balance_due,
            reference=purchase.purchase_no,
            description=f"Purchase {purchase.purchase_no}",
        )

    return purchase


@dataclass
class ReturnLine:
    product: Product
    unit: str
    quantity: Decimal
    unit_price: Decimal


@transaction.atomic
def create_return(
    *,
    purchase: Purchase,
    lines: Sequence[ReturnLine],
    reason: str,
    date=None,
    performed_by=None,
) -> PurchaseReturn:
    """Record a goods return to supplier: restock and credit the ledger."""
    from django.utils import timezone

    if not lines:
        raise BusinessRuleError("A return must have at least one line.", code="empty_return")

    if date is None:
        date = timezone.now().date()

    warehouse = purchase.warehouse
    total_amount = _round2(
        sum((_round2(line.quantity * line.unit_price) for line in lines), Decimal("0"))
    )

    purchase_return = PurchaseReturn.objects.create(
        date=date,
        purchase=purchase,
        reason=reason,
        item_count=len(lines),
        total_amount=total_amount,
        status=DocumentStatus.COMPLETED,
        created_by=performed_by,
        updated_by=performed_by,
    )

    for line in lines:
        line_total = _round2(line.quantity * line.unit_price)
        PurchaseReturnLine.objects.create(
            purchase_return=purchase_return,
            product=line.product,
            unit=line.unit,
            quantity=line.quantity,
            unit_price=line.unit_price,
            line_total=line_total,
        )
        # Returns are unguarded — goods go out, balance should always allow it.
        inventory_services.apply_movement(
            product=line.product,
            warehouse=warehouse,
            quantity=-line.quantity,
            unit=line.unit,
            movement_type=MovementType.PURCHASE_RETURN,
            reference=purchase_return.return_no,
            performed_by=performed_by,
        )

    # Credit the supplier: post as a payment (reducing their payable).
    party_services.post_supplier_payment(
        purchase.supplier,
        total_amount,
        reference=purchase_return.return_no,
        description=f"Return against {purchase.purchase_no}",
    )

    return purchase_return
