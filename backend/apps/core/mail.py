"""
Outbound transactional email — password resets, OTP codes, username recovery.

An Owner's desktop install has no SMTP server of its own, so `Company` carries
optional SMTP credentials the Owner can enter in Settings. When they're set,
mail is sent through that connection; when blank, we fall through to
Django's process-configured backend (console in dev/unconfigured desktop,
real SMTP in a server deployment via `.env`). Either way, callers never see
the difference — this is the one place that decision is made.
"""

from __future__ import annotations

import logging

from django.core.mail import EmailMessage, get_connection

logger = logging.getLogger(__name__)


def send_transactional_mail(*, subject: str, message: str, recipient_list: list[str]) -> None:
    """Send a plain-text transactional email via the Owner's configured SMTP,
    or the process default if they haven't configured one."""
    from apps.company.models import Company

    company = Company.get_instance()
    connection = None
    from_email = None

    if company.smtp_host:
        connection = get_connection(
            backend="django.core.mail.backends.smtp.EmailBackend",
            host=company.smtp_host,
            port=company.smtp_port,
            username=company.smtp_username or None,
            password=company.smtp_password or None,
            use_tls=company.smtp_use_tls,
        )
        from_email = company.smtp_from_email or company.smtp_username or None

    EmailMessage(
        subject=subject,
        body=message,
        from_email=from_email,
        to=recipient_list,
        connection=connection,
    ).send(fail_silently=False)


def send_test_email(recipient: str) -> None:
    """Settings → 'Send test email' — proves the configured SMTP actually works."""
    from apps.company.models import Company

    business_name = Company.get_instance().name or "Smart POS Software"
    send_transactional_mail(
        subject=f"Test email from {business_name}",
        message=(
            f"This is a test email from {business_name}.\n\n"
            "If you received this, your email settings are working correctly."
        ),
        recipient_list=[recipient],
    )
