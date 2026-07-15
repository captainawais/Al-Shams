"""
Uniform API error handling.

The frontend's `ApiError.fromAxios` expects DRF's shape: `detail` for a
form-level message and `{field: [messages]}` for validation errors. This handler
guarantees that shape for *every* failure, including ones DRF would otherwise
let escape as a bare 500.
"""

from __future__ import annotations

import logging
from typing import Any

from django.core.exceptions import PermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError
from django.http import Http404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


class BusinessRuleError(Exception):
    """
    Raised by service-layer code when an operation is refused for a business
    reason (insufficient stock, over credit limit, closed period).

    Distinct from ValidationError: the input was well-formed, but the action is
    not allowed in the current state. Surfaces as a 400 with a `code` the
    frontend can branch on.
    """

    def __init__(self, message: str, code: str = "business_rule_violation") -> None:
        super().__init__(message)
        self.message = message
        self.code = code


def api_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """DRF exception handler producing consistent, frontend-friendly errors."""

    # Translate framework/db exceptions DRF does not handle natively.
    if isinstance(exc, BusinessRuleError):
        return Response(
            {"detail": exc.message, "code": exc.code},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if isinstance(exc, DjangoValidationError):
        # Django's ValidationError carries either a list or a field dict.
        detail = exc.message_dict if hasattr(exc, "message_dict") else {"non_field_errors": exc.messages}
        return Response(detail, status=status.HTTP_400_BAD_REQUEST)

    if isinstance(exc, Http404):
        return Response(
            {"detail": "The requested resource was not found.", "code": "not_found"},
            status=status.HTTP_404_NOT_FOUND,
        )

    if isinstance(exc, PermissionDenied):
        return Response(
            {"detail": "You do not have permission to perform this action.", "code": "permission_denied"},
            status=status.HTTP_403_FORBIDDEN,
        )

    if isinstance(exc, IntegrityError):
        # A race or a duplicate that slipped past validation. Log the real cause
        # but never echo raw database text back to the client.
        logger.warning("IntegrityError surfaced to API: %s", exc)
        return Response(
            {
                "detail": "This conflicts with existing data. It may already exist.",
                "code": "integrity_error",
            },
            status=status.HTTP_409_CONFLICT,
        )

    response = drf_exception_handler(exc, context)

    if response is None:
        # Genuinely unexpected: log with a stack trace and return an opaque 500.
        logger.exception("Unhandled exception in API", exc_info=exc)
        return Response(
            {"detail": "An unexpected server error occurred.", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    # Normalise a bare string/list body into the object shape the client parses.
    if isinstance(response.data, list):
        response.data = {"non_field_errors": response.data}
    elif isinstance(response.data, str):
        response.data = {"detail": response.data}

    # Attach a stable machine-readable code where DRF supplied one.
    if isinstance(response.data, dict) and "code" not in response.data:
        code = getattr(exc, "default_code", None)
        if code:
            response.data["code"] = code

    return response
