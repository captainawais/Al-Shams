"""
Fixed action-verb vocabulary for `ActivityLog.action`.

The model itself doesn't constrain `action`/`resource` to a choices list (new
resources shouldn't need a migration), so every call site importing from here
instead of typing a raw string is what keeps the vocabulary from drifting.
"""

from __future__ import annotations

ACTION_CREATE = "create"
ACTION_UPDATE = "update"
ACTION_DELETE = "delete"
ACTION_LOGIN = "login"
ACTION_LOGOUT = "logout"
ACTION_CHECKOUT = "checkout"
ACTION_RECEIPT = "receipt"
ACTION_ADJUSTMENT = "adjustment"
