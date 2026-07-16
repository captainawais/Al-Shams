"""Accounting URL configuration."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounting import views

router = DefaultRouter()
router.register("accounting/expenses", views.ExpenseViewSet, basename="expense")
router.register("accounting/income", views.IncomeViewSet, basename="income")
router.register("accounting/payments", views.PaymentReceiptViewSet, basename="payment-receipt")
router.register("accounting/cashbook", views.CashBookViewSet, basename="cashbook")

urlpatterns = [path("", include(router.urls))]
