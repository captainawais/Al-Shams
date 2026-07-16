"""Pytest configuration and shared fixtures."""

import os
from datetime import date
from decimal import Decimal

import django
import factory
import pytest
from django.conf import settings
from django.test import Client
from factory.django import DjangoModelFactory

# Configure Django settings before any imports that use Django ORM
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
django.setup()

from apps.accounts.models import User  # noqa: E402
from apps.catalog.models import Category, Product  # noqa: E402
from apps.inventory.models import Warehouse  # noqa: E402
from apps.parties.models import Customer, Supplier  # noqa: E402
from apps.sales.models import Sale  # noqa: E402


@pytest.fixture(scope="session")
def django_db_setup():
    """Override Django test database setup."""
    settings.DATABASES["default"] = {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": ":memory:",
    }


class UserFactory(DjangoModelFactory):
    """Test user factory."""

    class Meta:
        model = User

    username = factory.Sequence(lambda n: f"user{n}")
    email = factory.Sequence(lambda n: f"user{n}@test.com")
    password = "test_password"
    is_staff = False
    is_active = True

    @classmethod
    def create(cls, **kwargs):
        obj = super().create(**kwargs)
        if "password" in kwargs:
            obj.set_password(kwargs["password"])
            obj.save()
        else:
            obj.set_password("test_password")
            obj.save()
        return obj


class WarehouseFactory(DjangoModelFactory):
    """Test warehouse factory."""

    class Meta:
        model = Warehouse

    name = factory.Sequence(lambda n: f"Warehouse {n}")
    code = factory.Sequence(lambda n: f"WH{n}")
    is_default = False


class CategoryFactory(DjangoModelFactory):
    """Test category factory."""

    class Meta:
        model = Category

    name = factory.Sequence(lambda n: f"Category {n}")


class ProductFactory(DjangoModelFactory):
    """Test product factory."""

    class Meta:
        model = Product

    sku = factory.Sequence(lambda n: f"SKU-{n:04d}")
    name = factory.Sequence(lambda n: f"Product {n}")
    category = factory.SubFactory(CategoryFactory)
    base_unit = "kg"
    purchase_price = Decimal("100.00")
    wholesale_price = Decimal("150.00")
    retail_price = Decimal("200.00")
    min_stock = Decimal("10")


class CustomerFactory(DjangoModelFactory):
    """Test customer factory."""

    class Meta:
        model = Customer

    name = factory.Sequence(lambda n: f"Customer {n}")
    customer_type = "regular"
    segment = "retail"
    credit_limit = Decimal("50000.00")


class SupplierFactory(DjangoModelFactory):
    """Test supplier factory."""

    class Meta:
        model = Supplier

    name = factory.Sequence(lambda n: f"Supplier {n}")


class SaleFactory(DjangoModelFactory):
    """Test sale factory."""

    class Meta:
        model = Sale

    customer = factory.SubFactory(CustomerFactory)
    date = date.today()
    payment_mode = "cash"
    payment_status = "paid"
    status = "completed"
    subtotal = Decimal("1000.00")
    discount_total = Decimal("0.00")
    tax_rate = Decimal("0.00")
    tax_amount = Decimal("0.00")
    grand_total = Decimal("1000.00")
    paid_amount = Decimal("1000.00")
    balance_due = Decimal("0.00")


@pytest.fixture
def api_client():
    """Authenticated API client."""
    return Client()


@pytest.fixture
def user(db):
    """Create a test user."""
    return UserFactory()


@pytest.fixture
def admin_user(db):
    """Create an admin test user."""
    user = UserFactory(is_staff=True, is_superuser=True)
    return user


@pytest.fixture
def warehouse(db):
    """Create a test warehouse."""
    return WarehouseFactory(is_default=True)


@pytest.fixture
def category(db):
    """Create a test category."""
    return CategoryFactory()


@pytest.fixture
def product(db, category):
    """Create a test product."""
    return ProductFactory(category=category)


@pytest.fixture
def customer(db):
    """Create a test customer."""
    return CustomerFactory()


@pytest.fixture
def supplier(db):
    """Create a test supplier."""
    return SupplierFactory()
