"""First-run setup URL configuration."""

from django.urls import path

from apps.setup import views

urlpatterns = [
    path("setup/status/", views.SetupStatusView.as_view(), name="setup-status"),
    path("setup/request-otp/", views.SetupRequestOtpView.as_view(), name="setup-request-otp"),
    path("setup/initialize/", views.SetupInitializeView.as_view(), name="setup-initialize"),
]
