"""Accounts endpoint tests — P3.8 failed-login lockout."""

from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import FAILED_LOGIN_LOCKOUT_THRESHOLD, EmailOTP, OTPPurpose, User
from apps.accounts.services import _hash_otp, issue_otp
from apps.accounts.views import (
    change_email_view,
    forgot_username_view,
    login_view,
    request_email_change_otp_view,
)


@pytest.fixture
def lockout_user(db):
    user, created = User.objects.get_or_create(
        username="lockout-target",
        defaults={"email": "lockout-target@test.com", "full_name": "Lockout Target"},
    )
    if created:
        user.set_password("correct-password")
        user.save()
    else:
        # Reset lockout state — this suite's sqlite ":memory:" session does
        # not roll back between tests (see other apps' owner_user fixtures).
        user.failed_login_attempts = 0
        user.locked_until = None
        user.set_password("correct-password")
        user.save()
    return user


def _login(username: str, password: str):
    request = APIRequestFactory().post("/api/v1/auth/login/", {"username": username, "password": password})
    return login_view(request)


@pytest.mark.django_db
class TestFailedLoginLockout:
    def test_wrong_password_increments_failed_attempts(self, lockout_user):
        response = _login(lockout_user.username, "wrong-password")

        assert response.status_code == 400
        lockout_user.refresh_from_db()
        assert lockout_user.failed_login_attempts == 1
        assert lockout_user.locked_until is None

    def test_threshold_failures_lock_the_account(self, lockout_user):
        for _ in range(FAILED_LOGIN_LOCKOUT_THRESHOLD):
            response = _login(lockout_user.username, "wrong-password")

        assert response.status_code == 400
        assert response.data["non_field_errors"][0].code == "account_locked"
        lockout_user.refresh_from_db()
        assert lockout_user.is_locked_out
        assert lockout_user.failed_login_attempts == 0  # reset when the lock engages

    def test_locked_account_rejects_even_the_correct_password(self, lockout_user):
        lockout_user.locked_until = timezone.now() + timedelta(minutes=15)
        lockout_user.save(update_fields=["locked_until"])

        response = _login(lockout_user.username, "correct-password")

        assert response.status_code == 400
        assert response.data["non_field_errors"][0].code == "account_locked"

    def test_lockout_expires_after_the_duration(self, lockout_user):
        lockout_user.locked_until = timezone.now() - timedelta(seconds=1)
        lockout_user.save(update_fields=["locked_until"])

        response = _login(lockout_user.username, "correct-password")

        assert response.status_code == 200

    def test_successful_login_resets_failed_attempts(self, lockout_user):
        _login(lockout_user.username, "wrong-password")
        _login(lockout_user.username, "wrong-password")
        lockout_user.refresh_from_db()
        assert lockout_user.failed_login_attempts == 2

        response = _login(lockout_user.username, "correct-password")

        assert response.status_code == 200
        lockout_user.refresh_from_db()
        assert lockout_user.failed_login_attempts == 0
        assert lockout_user.locked_until is None

    def test_unknown_username_does_not_error(self):
        response = _login("no-such-user", "whatever")
        assert response.status_code == 400


@pytest.mark.django_db
class TestForgotUsername:
    def test_known_email_sends_username(self, mailoutbox):
        User.objects.create_user(username="jane", email="jane@test.com", password="x", full_name="Jane")
        request = APIRequestFactory().post(
            "/api/v1/auth/username/forgot/", {"email": "jane@test.com"}, format="json"
        )
        response = forgot_username_view(request)

        assert response.status_code == 202
        assert len(mailoutbox) == 1
        assert "jane" in mailoutbox[0].body

    def test_unknown_email_still_returns_202(self, mailoutbox):
        request = APIRequestFactory().post(
            "/api/v1/auth/username/forgot/", {"email": "nobody@test.com"}, format="json"
        )
        response = forgot_username_view(request)

        assert response.status_code == 202
        assert len(mailoutbox) == 0


@pytest.mark.django_db
class TestChangeEmail:
    @pytest.fixture
    def signed_in_user(self, db):
        user = User.objects.create_user(
            username="email-change-target", email="old@test.com", password="current-pass",
            full_name="Target",
        )
        return user

    def test_request_otp_sends_to_new_address(self, signed_in_user, mailoutbox):
        request = APIRequestFactory().post(
            "/api/v1/auth/me/email/request-otp/", {"new_email": "new@test.com"}, format="json"
        )
        force_authenticate(request, user=signed_in_user)
        response = request_email_change_otp_view(request)

        assert response.status_code == 200, response.data
        assert len(mailoutbox) == 1
        assert mailoutbox[0].to == ["new@test.com"]

    def test_rejects_email_already_used_by_another_account(self, signed_in_user):
        User.objects.create_user(username="other", email="taken@test.com", password="x")
        request = APIRequestFactory().post(
            "/api/v1/auth/me/email/request-otp/", {"new_email": "taken@test.com"}, format="json"
        )
        force_authenticate(request, user=signed_in_user)
        response = request_email_change_otp_view(request)
        assert response.status_code == 400

    def test_change_requires_correct_password_and_otp(self, signed_in_user):
        issue_otp("new@test.com", OTPPurpose.EMAIL_CHANGE)
        otp = EmailOTP.objects.filter(email="new@test.com").latest("created_at")
        otp.code_hash = _hash_otp("654321")
        otp.save(update_fields=["code_hash"])

        request = APIRequestFactory().post(
            "/api/v1/auth/me/email/",
            {"current_password": "current-pass", "new_email": "new@test.com", "otp_code": "654321"},
            format="json",
        )
        force_authenticate(request, user=signed_in_user)
        response = change_email_view(request)

        assert response.status_code == 200, response.data
        signed_in_user.refresh_from_db()
        assert signed_in_user.email == "new@test.com"

    def test_wrong_password_rejected(self, signed_in_user):
        issue_otp("new@test.com", OTPPurpose.EMAIL_CHANGE)
        otp = EmailOTP.objects.filter(email="new@test.com").latest("created_at")
        otp.code_hash = _hash_otp("654321")
        otp.save(update_fields=["code_hash"])

        request = APIRequestFactory().post(
            "/api/v1/auth/me/email/",
            {"current_password": "wrong-password", "new_email": "new@test.com", "otp_code": "654321"},
            format="json",
        )
        force_authenticate(request, user=signed_in_user)
        response = change_email_view(request)

        assert response.status_code == 400
        signed_in_user.refresh_from_db()
        assert signed_in_user.email == "old@test.com"
