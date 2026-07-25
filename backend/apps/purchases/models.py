"""Purchase models — POs, GRNs, and supplier returns."""

from django.db import models

from apps.catalog.models import Product
from apps.company.models import Company
from apps.core.models import BaseModel, TimeStampedModel
from apps.inventory.models import Warehouse
from apps.parties.models import Supplier
from apps.sales.models import DocumentStatus, PaymentMode, PaymentStatus


class Purchase(BaseModel):
    """A purchase order or supplier bill — stock inbound."""

    purchase_no = models.CharField(max_length=50, unique=True)
    date = models.DateField()
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT)
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT)
    supplier_invoice_no = models.CharField(
        max_length=50, null=True, blank=True, help_text="Supplier's own bill number for reconciliation"
    )
    payment_mode = models.CharField(max_length=20, default=PaymentMode.CREDIT)
    payment_status = models.CharField(max_length=20, default=PaymentStatus.UNPAID)
    status = models.CharField(max_length=20, default=DocumentStatus.COMPLETED)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2)
    discount_total = models.DecimalField(max_digits=14, decimal_places=2)
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=14, decimal_places=2)
    grand_total = models.DecimalField(max_digits=14, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=14, decimal_places=2)
    balance_due = models.DecimalField(max_digits=14, decimal_places=2)
    note = models.TextField(null=True, blank=True)

    class Meta:
        ordering = ["-date"]

    def save(self, *args, **kwargs):
        is_new = not self.pk
        if is_new:
            super().save(*args, **kwargs)
            prefix = Company.get_instance().purchase_prefix
            self.purchase_no = f"{prefix}-{30000 + self.id}"
            self.save(update_fields=["purchase_no"])
        else:
            super().save(*args, **kwargs)

    def __str__(self):
        return f"PO {self.purchase_no}"


class PurchaseLine(TimeStampedModel):
    """A line item in a purchase."""

    purchase = models.ForeignKey(Purchase, on_delete=models.CASCADE, related_name="lines")
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    unit = models.CharField(max_length=20)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    discount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.product.sku} x {self.quantity} {self.unit}"


class PurchaseReturn(BaseModel):
    """A debit note against a purchase — goods returned to supplier."""

    return_no = models.CharField(max_length=50, unique=True)
    date = models.DateField()
    purchase = models.ForeignKey(Purchase, on_delete=models.PROTECT)
    reason = models.CharField(max_length=200)
    item_count = models.IntegerField()
    total_amount = models.DecimalField(max_digits=14, decimal_places=2)
    status = models.CharField(max_length=20, default=DocumentStatus.COMPLETED)

    class Meta:
        ordering = ["-date"]

    def save(self, *args, **kwargs):
        is_new = not self.pk
        if is_new:
            super().save(*args, **kwargs)
            self.return_no = f"PR-{1000 + self.id}"
            self.save(update_fields=["return_no"])
        else:
            super().save(*args, **kwargs)

    def __str__(self):
        return f"PR {self.return_no}"


class PurchaseReturnLine(TimeStampedModel):
    """A line item in a purchase return."""

    purchase_return = models.ForeignKey(
        PurchaseReturn, on_delete=models.CASCADE, related_name="lines"
    )
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    unit = models.CharField(max_length=20)
    quantity = models.DecimalField(max_digits=14, decimal_places=3)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return f"{self.product.sku} x {self.quantity} {self.unit}"
