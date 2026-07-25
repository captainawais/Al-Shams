"""Invoice Designer endpoint tests."""

import pytest
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.constants import Role
from apps.invoice_templates.models import InvoiceTemplate
from apps.invoice_templates.views import InvoiceTemplateViewSet


@pytest.fixture
def owner_user(db):
    from apps.accounts.models import User

    # get_or_create rather than create_user — this suite's sqlite ":memory:"
    # setup does not roll back between tests in the same session (see
    # apps/dashboard/test_views.py), so a fixed username must be idempotent.
    user, created = User.objects.get_or_create(
        username="owner", defaults={"email": "owner@test.com", "role": Role.OWNER}
    )
    if created:
        user.set_password("x")
        user.save()
    return user


@pytest.mark.django_db
class TestInvoiceTemplates:
    def test_create_from_base_template_seeds_layout_and_style(self, owner_user):
        payload = {"name": "My Thermal Design", "base_template": "thermal_58mm"}
        request = APIRequestFactory().post("/api/v1/invoice-templates/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["paper_size"] == "58mm"
        assert response.data["font_family"] == "mono"
        assert response.data["layout"]["header"]["fields"]["address"]["visible"] is False
        # Sections not touched by the preset still carry the plain defaults.
        assert response.data["layout"]["totals"]["visible"] is True

    def test_create_without_base_template_uses_plain_defaults(self, owner_user):
        payload = {"name": "Blank Design"}
        request = APIRequestFactory().post("/api/v1/invoice-templates/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 201, response.data
        assert response.data["paper_size"] == "80mm"
        assert response.data["layout"]["header"]["fields"]["logo"]["visible"] is True

    def test_layout_rejects_unknown_top_level_section(self, owner_user):
        payload = {"name": "Bad Design", "layout": {"not_a_real_section": {}}}
        request = APIRequestFactory().post("/api/v1/invoice-templates/", payload, format="json")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"post": "create"})(request)

        assert response.status_code == 400
        assert "layout" in response.data

    def test_only_one_default_at_a_time(self, owner_user):
        first = InvoiceTemplate.objects.create(name="First", is_default=True)
        second = InvoiceTemplate.objects.create(name="Second", is_default=True)

        first.refresh_from_db()
        assert first.is_default is False
        assert second.is_default is True

    def test_set_default_action_demotes_the_incumbent(self, owner_user):
        first = InvoiceTemplate.objects.create(name="First", is_default=True)
        second = InvoiceTemplate.objects.create(name="Second", is_default=False)

        request = APIRequestFactory().post(f"/api/v1/invoice-templates/{second.id}/set-default/")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"post": "set_default"})(request, pk=second.id)

        assert response.status_code == 200, response.data
        first.refresh_from_db()
        second.refresh_from_db()
        assert first.is_default is False
        assert second.is_default is True

    def test_base_templates_endpoint_lists_presets(self, owner_user):
        request = APIRequestFactory().get("/api/v1/invoice-templates/base-templates/")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"get": "base_templates"})(request)

        assert response.status_code == 200, response.data
        slugs = {item["slug"] for item in response.data}
        assert {"classic_retail", "thermal_80mm", "urdu", "bilingual"} <= slugs

    def test_default_template_endpoint_returns_the_default(self, owner_user):
        InvoiceTemplate.objects.create(name="Not Default", is_default=False)
        default = InvoiceTemplate.objects.create(name="The Default", is_default=True)

        request = APIRequestFactory().get("/api/v1/invoice-templates/default/")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"get": "default_template"})(request)

        assert response.status_code == 200, response.data
        assert response.data["id"] == default.id

    def test_default_template_endpoint_returns_null_when_none_set(self, owner_user):
        InvoiceTemplate.objects.filter(is_default=True).update(is_default=False)

        request = APIRequestFactory().get("/api/v1/invoice-templates/default/")
        force_authenticate(request, user=owner_user)
        response = InvoiceTemplateViewSet.as_view({"get": "default_template"})(request)

        assert response.status_code == 200, response.data
        assert response.data is None

    def test_default_template_endpoint_only_needs_authentication(self, owner_user):
        """A cashier without settings.view must still be able to fetch the
        default template to print a receipt."""
        from apps.accounts.models import User

        cashier, created = User.objects.get_or_create(
            username="cashier_print_test", defaults={"email": "cashier@test.com", "role": Role.CASHIER}
        )
        if created:
            cashier.set_password("x")
            cashier.save()

        request = APIRequestFactory().get("/api/v1/invoice-templates/default/")
        force_authenticate(request, user=cashier)
        view = InvoiceTemplateViewSet.as_view({"get": "default_template"})
        response = view(request)

        assert response.status_code == 200, response.data
