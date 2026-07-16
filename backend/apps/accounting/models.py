"""Accounting models — expenses, income, and cash transactions."""

from django.db import models

from apps.core.models import BaseModel


class ExpenseCategory(models.TextChoices):
    """Expense categories."""

    RENT = "rent", "Rent"
    UTILITIES = "utilities", "Utilities"
    SALARIES = "salaries", "Salaries"
    OFFICE_SUPPLIES = "office_supplies", "Office Supplies"
    REPAIRS = "repairs", "Repairs & Maintenance"
    TRANSPORT = "transport", "Transport & Shipping"
    OTHER = "other", "Other"


class IncomeCategory(models.TextChoices):
    """Income categories."""

    SALES = "sales", "Sales"
    REFUNDS = "refunds", "Refunds & Credits"
    INTEREST = "interest", "Interest Income"
    OTHER = "other", "Other"


class Expense(BaseModel):
    """A business expense."""

    category = models.CharField(max_length=50, choices=ExpenseCategory.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    date = models.DateField()
    description = models.CharField(max_length=200)
    reference = models.CharField(max_length=50, null=True, blank=True, help_text="Invoice/receipt number")

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return f"{self.get_category_display()} - {self.amount}"


class Income(BaseModel):
    """Business income from non-sales sources."""

    category = models.CharField(max_length=50, choices=IncomeCategory.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    date = models.DateField()
    description = models.CharField(max_length=200)
    reference = models.CharField(max_length=50, null=True, blank=True)

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return f"{self.get_category_display()} - {self.amount}"
