"""
Account services.

Business logic lives here rather than in views, so it can be reused by Celery
tasks, management commands, and tests without an HTTP request.
"""

from __future__ import annotations

import logging

from django.conf import settings
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

from apps.accounts.models import User
from apps.core.exceptions import BusinessRuleError

logger = logging.getLogger(__name__)

# Django's generator invalidates a token automatically once the password changes
# or the user logs in, so tokens are naturally single-use without extra storage.
token_generator = PasswordResetTokenGenerator()


def build_reset_token(user: User) -> str:
    """
    Pack the user id and a signed token into one opaque string.

    The frontend receives this as `?token=` and returns it verbatim, so it must
    be self-contained and URL-safe.
    """
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    return f"{uid}.{token_generator.make_token(user)}"


def parse_reset_token(token: str) -> User:
    """
    Resolve a reset token back to its user.

    Raises BusinessRuleError for anything malformed, unknown, or expired — all
    reported identically so the token cannot be probed for valid user ids.
    """
    invalid = BusinessRuleError(
        "This reset link is invalid or has expired. Please request a new one.",
        code="invalid_token",
    )

    try:
        uid_b64, raw_token = token.split(".", 1)
        user_id = force_str(urlsafe_base64_decode(uid_b64))
        user = User.objects.get(pk=user_id)
    except (ValueError, TypeError, User.DoesNotExist) as exc:
        raise invalid from exc

    if not token_generator.check_token(user, raw_token):
        raise invalid

    return user


def request_password_reset(email: str, reset_url_base: str) -> None:
    """
    Email a reset link, if the address belongs to an active account.

    Returns None either way. The caller must respond identically whether or not
    the address exists — otherwise this endpoint becomes an account enumeration
    oracle.
    """
    user = User.objects.filter(email__iexact=email.strip(), is_active=True).first()
    if user is None:
        logger.info("Password reset requested for unknown/inactive email; ignoring.")
        return

    from apps.company.models import Company

    token = build_reset_token(user)
    reset_link = f"{reset_url_base}?token={token}"
    business_name = Company.get_instance().name or "your account"

    send_mail(
        subject=f"Reset your {business_name} password",
        message=(
            f"Hello {user.full_name},\n\n"
            f"We received a request to reset your password. Open the link below to choose a new one:\n\n"
            f"{reset_link}\n\n"
            f"This link expires shortly and can only be used once. "
            f"If you did not request this, you can safely ignore this email.\n\n"
            f"— {business_name}"
        ),
        from_email=getattr(settings, "DEFAULT_FROM_EMAIL", None) or "no-reply@localhost",
        recipient_list=[user.email],
        fail_silently=False,
    )


def reset_password(token: str, new_password: str) -> User:
    """Complete a password reset. Invalidates the token by changing the hash."""
    user = parse_reset_token(token)
    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])
    logger.info("Password reset completed for user %s", user.pk)
    return user
