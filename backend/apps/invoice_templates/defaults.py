"""
Built-in starting points for the Invoice Designer.

`BASE_TEMPLATES` is only used to seed sensible defaults when a new
`InvoiceTemplate` row is created — once created, a template is just data in
`InvoiceTemplate.layout` and is never linked back to its origin slug again.
"""

from __future__ import annotations

import copy
from typing import Any


def default_layout() -> dict[str, Any]:
    """The section/field shape every template starts from before preset overrides."""
    return {
        "header": {
            "visible": True,
            "fields": {
                "logo": {"visible": True, "align": "center"},
                "business_name": {"visible": True, "fontSize": 16, "fontWeight": "bold", "align": "center"},
                "address": {"visible": True, "align": "center"},
                "phone": {"visible": True, "align": "center"},
                "tax_number": {"visible": False, "align": "center"},
                "qr_code": {"visible": False, "content": "invoice_url"},
                "barcode": {"visible": False, "content": "invoice_no"},
            },
        },
        "customerInfo": {
            "visible": True,
            "fields": {
                "name": {"visible": True},
                "phone": {"visible": True},
                "address": {"visible": False},
                "balance": {"visible": False},
            },
        },
        "invoiceInfo": {
            "visible": True,
            "fields": {
                "invoice_number": {"visible": True},
                "date": {"visible": True},
                "cashier": {"visible": True},
                "payment_method": {"visible": True},
                "due_date": {"visible": False},
            },
        },
        "productTable": {
            "visible": True,
            "columns": [
                {"key": "name", "visible": True, "width": None},
                {"key": "qty", "visible": True, "width": None},
                {"key": "unit_price", "visible": True, "width": None},
                {"key": "discount", "visible": False, "width": None},
                {"key": "total", "visible": True, "width": None},
            ],
        },
        "totals": {
            "visible": True,
            "fields": {
                "subtotal": {"visible": True},
                "discount": {"visible": True},
                "tax": {"visible": True},
                "grand_total": {"visible": True, "fontSize": 14, "fontWeight": "bold"},
                "paid": {"visible": True},
                "balance_due": {"visible": True},
            },
        },
        "footer": {
            "visible": True,
            "thankYouMessage": "Thank you for your business!",
            "termsText": "",
            "signatureLine": False,
            "poweredBy": True,
        },
    }


def _deep_merge(base: dict[str, Any], overrides: dict[str, Any]) -> dict[str, Any]:
    merged = copy.deepcopy(base)
    for key, value in overrides.items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge(merged[key], value)
        else:
            merged[key] = copy.deepcopy(value)
    return merged


# Each entry: label + starting page/style settings + a partial layout override
# merged over `default_layout()`. This is intentionally a light touch — the
# owner is expected to fine-tune from here, not receive 21 pixel-perfect designs.
BASE_TEMPLATES: dict[str, dict[str, Any]] = {
    "classic_retail": {
        "label": "Classic Retail",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {},
    },
    "modern_retail": {
        "label": "Modern Retail",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "modern",
        "font_family": "sans",
        "layout": {"header": {"fields": {"qr_code": {"visible": True}}}},
    },
    "minimal": {
        "label": "Minimal",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "minimal",
        "font_family": "sans",
        "layout": {
            "header": {"fields": {"address": {"visible": False}, "phone": {"visible": False}}},
            "footer": {"poweredBy": False},
        },
    },
    "wholesale": {
        "label": "Wholesale",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {
            "customerInfo": {"fields": {"address": {"visible": True}, "balance": {"visible": True}}},
            "productTable": {
                "columns": [
                    {"key": "name", "visible": True, "width": None},
                    {"key": "qty", "visible": True, "width": None},
                    {"key": "unit_price", "visible": True, "width": None},
                    {"key": "discount", "visible": True, "width": None},
                    {"key": "total", "visible": True, "width": None},
                ]
            },
        },
    },
    "pharmacy": {
        "label": "Pharmacy",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {"header": {"fields": {"barcode": {"visible": True}}}},
    },
    "grocery": {
        "label": "Grocery",
        "paper_size": "58mm",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {},
    },
    "mobile_shop": {
        "label": "Mobile Shop",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "modern",
        "font_family": "sans",
        "layout": {"header": {"fields": {"qr_code": {"visible": True, "content": "warranty_url"}}}},
    },
    "hardware": {
        "label": "Hardware",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {"productTable": {"columns": [{"key": "discount", "visible": True, "width": None}]}},
    },
    "restaurant": {
        "label": "Restaurant",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "modern",
        "font_family": "sans",
        "layout": {"invoiceInfo": {"fields": {"cashier": {"visible": True}}}},
    },
    "bakery": {
        "label": "Bakery",
        "paper_size": "58mm",
        "direction": "ltr",
        "theme": "modern",
        "font_family": "sans",
        "layout": {},
    },
    "fashion_store": {
        "label": "Fashion Store",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "modern",
        "font_family": "serif",
        "layout": {"footer": {"thankYouMessage": "Thank you for shopping with us!"}},
    },
    "service_invoice": {
        "label": "Service Invoice",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {"invoiceInfo": {"fields": {"due_date": {"visible": True}}}},
    },
    "estimate_invoice": {
        "label": "Estimate Invoice",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {
            "header": {"fields": {"business_name": {"visible": True}}},
            "footer": {"termsText": "This is an estimate, not a tax invoice."},
        },
    },
    "tax_invoice": {
        "label": "Tax Invoice",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {
            "header": {"fields": {"tax_number": {"visible": True}}},
            "totals": {"fields": {"tax": {"visible": True}}},
        },
    },
    "delivery_challan": {
        "label": "Delivery Challan",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "minimal",
        "font_family": "sans",
        "layout": {
            "totals": {"visible": False},
            "footer": {"signatureLine": True},
        },
    },
    "a4_professional": {
        "label": "A4 Professional",
        "paper_size": "a4",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "serif",
        "layout": {"footer": {"signatureLine": True}},
    },
    "thermal_58mm": {
        "label": "58mm Thermal",
        "paper_size": "58mm",
        "direction": "ltr",
        "theme": "minimal",
        "font_family": "mono",
        "layout": {"header": {"fields": {"address": {"visible": False}}}},
    },
    "thermal_80mm": {
        "label": "80mm Thermal",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "minimal",
        "font_family": "mono",
        "layout": {},
    },
    "urdu": {
        "label": "Urdu",
        "paper_size": "80mm",
        "direction": "rtl",
        "theme": "classic",
        "font_family": "sans",
        "layout": {},
    },
    "english": {
        "label": "English",
        "paper_size": "80mm",
        "direction": "ltr",
        "theme": "classic",
        "font_family": "sans",
        "layout": {},
    },
    "bilingual": {
        "label": "Bilingual",
        "paper_size": "80mm",
        "direction": "rtl",
        "theme": "classic",
        "font_family": "sans",
        "layout": {"footer": {"thankYouMessage": "Thank you for your business! شکریہ"}},
    },
}


def build_layout_for_base(base_template: str) -> dict[str, Any]:
    """Layout for a base-template slug, or the plain default for an unknown one."""
    preset = BASE_TEMPLATES.get(base_template)
    if not preset:
        return default_layout()
    return _deep_merge(default_layout(), preset.get("layout", {}))


def preset_style(base_template: str) -> dict[str, Any]:
    """Non-layout page/style fields a preset seeds (paper size, direction, theme, font)."""
    preset = BASE_TEMPLATES.get(base_template)
    if not preset:
        return {}
    return {
        "paper_size": preset["paper_size"],
        "direction": preset["direction"],
        "theme": preset["theme"],
        "font_family": preset["font_family"],
    }
