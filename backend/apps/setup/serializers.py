"""First-run setup wizard serializers."""

from __future__ import annotations

from rest_framework import serializers

from apps.accounts.models import OTPPurpose, User
from apps.accounts.services import issue_otp, verify_otp
from apps.company.models import Company
from apps.core.exceptions import BusinessRuleError


class SetupRequestOtpSerializer(serializers.Serializer):
    """Write-only payload for /setup/request-otp/ — sends a verification code."""

    email = serializers.EmailField()

    def save(self) -> None:
        from apps.company.models import Company

        issue_otp(
            self.validated_data["email"],
            OTPPurpose.SETUP_VERIFY,
            business_name=Company.get_instance().name or None,
        )


class SetupInitializeSerializer(serializers.Serializer):
    """
    One-shot payload for the first-run wizard: business profile + printer and
    receipt preferences + the initial administrator account.

    This is only ever accepted once — `SetupInitializeView` refuses the
    request outright if a user already exists. The Owner's email is
    mandatory — it becomes the account's real recovery address, replacing
    what would otherwise be a placeholder — but verifying it via a code from
    `/setup/request-otp/` is optional at this step: outbound mail has
    nowhere to go on a fresh desktop install until SMTP is configured in
    Settings → Email, and Settings is a *post-login* screen, so requiring a
    delivered code here would make setup impossible to complete on a brand
    new install with no mail server configured yet — a deadlock, not a
    security boundary worth enforcing. `otp_code` left blank simply skips
    verification for this address; it can still be re-verified any time
    afterward via Settings → My Account → Change Email, which does enforce
    OTP delivery to the *new* address, since SMTP is configurable by then.
    """

    # Business profile
    business_name = serializers.CharField(max_length=200)
    business_type = serializers.CharField(max_length=100, required=False, allow_blank=True)
    owner_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    whatsapp = serializers.CharField(max_length=20, required=False, allow_blank=True)
    email = serializers.EmailField()
    otp_code = serializers.CharField(max_length=6, write_only=True, required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    logo = serializers.ImageField(required=False, allow_null=True)

    # Locale / currency
    language = serializers.CharField(max_length=10, required=False, allow_blank=True)
    currency = serializers.CharField(max_length=3, required=False, allow_blank=True)

    # Printer / receipt preferences
    printer_name = serializers.CharField(max_length=200, required=False, allow_blank=True)
    printer_paper_width = serializers.IntegerField(required=False, default=80)
    printer_paper_height = serializers.IntegerField(required=False, default=200)
    receipt_header = serializers.CharField(required=False, allow_blank=True)
    receipt_footer = serializers.CharField(required=False, allow_blank=True)

    # Administrator account
    admin_username = serializers.CharField(max_length=40)
    admin_password = serializers.CharField(min_length=8, write_only=True)

    def validate_admin_username(self, value: str) -> str:
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("That username is already taken.")
        return value

    def validate(self, attrs: dict) -> dict:
        otp_code = attrs.get("otp_code")
        if otp_code:
            try:
                verify_otp(attrs["email"], OTPPurpose.SETUP_VERIFY, otp_code)
            except BusinessRuleError as exc:
                raise serializers.ValidationError({"otp_code": [exc.message]}) from exc
        return attrs

    def create(self, validated_data: dict) -> User:
        from apps.accounts.constants import Role

        company = Company.get_instance()
        company.name = validated_data["business_name"]
        company.business_name = validated_data["business_name"]
        company.business_type = validated_data.get("business_type") or None
        company.phone = validated_data.get("phone") or None
        company.whatsapp = validated_data.get("whatsapp") or None
        company.email = validated_data.get("email") or None
        company.address = validated_data.get("address") or None
        if validated_data.get("logo") is not None:
            company.logo = validated_data["logo"]
        if validated_data.get("language"):
            company.locale = validated_data["language"]
        if validated_data.get("currency"):
            company.currency = validated_data["currency"]
        if validated_data.get("printer_name"):
            company.printer_name = validated_data["printer_name"]
        company.printer_paper_width = validated_data.get("printer_paper_width", 80)
        company.printer_paper_height = validated_data.get("printer_paper_height", 200)
        company.receipt_header = validated_data.get("receipt_header") or None
        company.receipt_footer = validated_data.get("receipt_footer") or None
        company.save()

        admin = User.objects.create_user(
            username=validated_data["admin_username"],
            email=validated_data["email"],
            password=validated_data["admin_password"],
            full_name=validated_data.get("owner_name") or validated_data["admin_username"],
            role=Role.OWNER,
        )
        return admin
