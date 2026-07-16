"""Accounting serializers."""

from __future__ import annotations

from rest_framework import serializers

from apps.accounting.models import Expense, Income


class ExpenseSerializer(serializers.ModelSerializer):
    """Expense CRUD serializer."""

    category_display = serializers.CharField(source="get_category_display", read_only=True)
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = Expense
        fields = (
            "id", "category", "category_display", "amount", "date", "description", "reference",
            "created_by",
        )


class IncomeSerializer(serializers.ModelSerializer):
    """Income CRUD serializer."""

    category_display = serializers.CharField(source="get_category_display", read_only=True)
    created_by = serializers.CharField(source="created_by.full_name", read_only=True, default="System")

    class Meta:
        model = Income
        fields = (
            "id", "category", "category_display", "amount", "date", "description", "reference",
            "created_by",
        )
