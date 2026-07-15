"""
Request-scoped current user.

Audit logging needs to know *who* changed a row, but Django signals fire deep in
the ORM where the request is not available. This middleware stashes the acting
user in a context variable for the life of the request so the audit layer can
read it without threading `request` through every service call.

A ContextVar (not a plain global) is used so concurrent requests — including
async ones — never see each other's user.
"""

from __future__ import annotations

from contextvars import ContextVar
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from apps.accounts.models import User

_current_user: ContextVar["User | None"] = ContextVar("current_user", default=None)


def get_current_user() -> "User | None":
    """The user acting in this request, or None (shell, Celery task, anonymous)."""
    return _current_user.get()


def set_current_user(user: "User | None") -> None:
    """Set the acting user — used by tests and Celery tasks that act as a user."""
    _current_user.set(user)


class CurrentUserMiddleware:
    """Binds request.user to a context variable for the duration of the request."""

    def __init__(self, get_response) -> None:
        self.get_response = get_response

    def __call__(self, request):
        user = getattr(request, "user", None)
        # AnonymousUser is not a real actor; store None instead.
        token = _current_user.set(user if user and user.is_authenticated else None)
        try:
            return self.get_response(request)
        finally:
            # Always reset, or a pooled worker thread leaks the user into the
            # next request it serves.
            _current_user.reset(token)
