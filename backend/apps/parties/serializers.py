"""Parties serializers."""

from __future__ import annotations

from rest_framework import serializers

from apps.core.mixins import AuditableModelMixin
from apps.parties.models import Customer, CustomerLedgerEntry, Supplier, SupplierLedgerEntry


class CustomerSerializer(AuditableModelMixin, serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = Customer
        fields = (
            "id", "customer_code", "customer_type", "segment",
            "name", "business_name", "phone", "whatsapp", "email", "cnic",
            "address", "city", "notes", "credit_limit", "outstanding_balance",
            "status", "tags", "blocked_reason", "avatar_url", "registration_date",
            "is_active", "created_at", "updated_at", "created_by", "updated_by",
        )
        read_only_fields = (
            "id", "customer_code", "outstanding_balance", "avatar_url",
            "is_active", "created_at", "updated_at", "created_by", "updated_by",
        )

    def get_avatar_url(self, obj: Customer) -> str | None:
        if not obj.avatar:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.avatar.url) if request else obj.avatar.url


class SupplierSerializer(AuditableModelMixin, serializers.ModelSerializer):
    class Meta:
        model = Supplier
        fields = (
            "id", "supplier_code", "name", "business_name", "contact_person",
            "phone", "whatsapp", "email", "tax_number", "address", "city", "notes",
            "outstanding_payable", "payment_terms_days", "status", "registration_date",
            "is_active", "created_at", "updated_at", "created_by", "updated_by",
        )
        read_only_fields = (
            "id", "supplier_code", "outstanding_payable",
            "is_active", "created_at", "updated_at", "created_by", "updated_by",
        )


class CustomerMergeSerializer(serializers.Serializer):
    """Write-only payload for /customers/{id}/merge/ — `source_id` merges into the URL's customer."""

    source_id = serializers.PrimaryKeyRelatedField(queryset=Customer.objects.all())


class CustomerSummarySerializer(serializers.Serializer):
    """Aggregate figures for the customer profile/analytics panel."""

    total_purchases = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_paid = serializers.DecimalField(max_digits=14, decimal_places=2)
    invoice_count = serializers.IntegerField()
    average_sale = serializers.DecimalField(max_digits=14, decimal_places=2)
    last_purchase_date = serializers.DateField(allow_null=True)
    last_payment_date = serializers.DateTimeField(allow_null=True)
    outstanding_balance = serializers.DecimalField(max_digits=14, decimal_places=2)


class LedgerEntrySerializer(serializers.Serializer):
    """Shared shape for both customer and supplier ledger lines (`types/ledger.ts`)."""

    id = serializers.IntegerField()
    date = serializers.DateTimeField()
    reference = serializers.CharField()
    description = serializers.CharField()
    debit = serializers.DecimalField(max_digits=14, decimal_places=2)
    credit = serializers.DecimalField(max_digits=14, decimal_places=2)
    balance = serializers.DecimalField(max_digits=14, decimal_places=2)
    kind = serializers.CharField()


class PartyLedgerSerializer(serializers.Serializer):
    """Matches the frontend's `PartyLedger` contract exactly."""

    party_id = serializers.IntegerField()
    opening_balance = serializers.DecimalField(max_digits=14, decimal_places=2)
    closing_balance = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_debit = serializers.DecimalField(max_digits=14, decimal_places=2)
    total_credit = serializers.DecimalField(max_digits=14, decimal_places=2)
    entries = LedgerEntrySerializer(many=True)


# Kept for potential direct model-backed ledger listing (e.g. admin, reports).
class CustomerLedgerEntryModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerLedgerEntry
        fields = ("id", "date", "reference", "description", "debit", "credit", "balance", "kind")


class SupplierLedgerEntryModelSerializer(serializers.ModelSerializer):
    class Meta:
        model = SupplierLedgerEntry
        fields = ("id", "date", "reference", "description", "debit", "credit", "balance", "kind")
