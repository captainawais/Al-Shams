"""Company URL configuration."""

from django.urls import path

from apps.company import views

urlpatterns = [
    path("branding/", views.branding, name="branding"),
    path("receipt-profile/", views.receipt_profile, name="receipt-profile"),
    path("settings/company/", views.CompanyViewSet.as_view({"get": "list", "patch": "partial_update"})),
    path("settings/company/logo/", views.CompanyViewSet.as_view({"post": "logo"})),
    path("settings/company/email/test/", views.CompanyViewSet.as_view({"post": "test_email"})),
    path("settings/backups/", views.BackupView.as_view({"get": "list", "post": "create"})),
    path(
        "settings/backups/<str:pk>/download/",
        views.BackupView.as_view({"get": "download"}),
    ),
    path(
        "settings/backups/<str:pk>/restore/",
        views.BackupView.as_view({"post": "restore"}),
    ),
]
