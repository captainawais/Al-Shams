"""
Auth routes.

Paths match `frontend/src/lib/api/endpoints.ts` exactly — the two files are the
contract between the apps and must be changed together.
"""

from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts import views

urlpatterns = [
    path("login/", views.login_view, name="login"),
    path("logout/", views.logout_view, name="logout"),
    # SimpleJWT's stock view already implements exactly what the frontend's
    # silent-refresh interceptor expects: {refresh} -> {access}.
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("me/", views.me_view, name="me"),
    path("password/forgot/", views.forgot_password_view, name="password-forgot"),
    path("password/reset/", views.reset_password_view, name="password-reset"),
    path("password/change/", views.change_password_view, name="password-change"),
    path("username/forgot/", views.forgot_username_view, name="username-forgot"),
    path("me/email/request-otp/", views.request_email_change_otp_view, name="email-change-request-otp"),
    path("me/email/", views.change_email_view, name="email-change"),
]
