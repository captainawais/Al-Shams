"""
Multilingual search lexicon and filter backend.

Karyana customers and staff search in whatever script/spelling they think in —
"chawal", "چاول", or "rice" for the same product. `SEARCH_LEXICON` groups those
synonyms so a query in any of them matches the others.

Mirrored on the frontend at `frontend/src/lib/search/lexicon.ts` — the two
lists must be kept in sync, since there is no shared runtime between them.
"""

from __future__ import annotations

import operator
from functools import reduce

from django.db.models import Q, QuerySet
from rest_framework.filters import BaseFilterBackend
from rest_framework.request import Request
from rest_framework.views import APIView

SEARCH_LEXICON: list[list[str]] = [
    ["rice", "chawal", "chaval", "چاول"],
    ["flour", "atta", "aata", "آٹا"],
    ["sugar", "cheeni", "chini", "چینی"],
    ["oil", "tel", "تیل"],
    ["ghee", "ghi", "گھی"],
    ["salt", "namak", "نمک"],
    ["tea", "chai", "chaye", "چائے"],
    ["milk", "doodh", "dodh", "دودھ"],
    ["daal", "dal", "daalain", "pulses", "لینٹلز", "دال"],
    ["spice", "spices", "masala", "masale", "مصالحہ"],
    ["chilli", "chili", "mirch", "مرچ"],
    ["chana", "chickpeas", "چنے"],
    ["wheat", "gandum", "گندم"],
    ["onion", "pyaz", "piyaz", "پیاز"],
    ["potato", "aloo", "alu", "آلو"],
    ["yogurt", "dahi", "دہی"],
]


def expand_search_term(term: str) -> list[str]:
    """A search term plus every synonym from any lexicon group it belongs to."""
    normalized = term.strip().lower()
    if not normalized:
        return []
    variants = {normalized}
    for group in SEARCH_LEXICON:
        lowered = [g.lower() for g in group]
        if normalized in lowered:
            variants.update(lowered)
    return list(variants)


class LexiconSearchFilter(BaseFilterBackend):
    """
    Drop-in alternative to DRF's `SearchFilter` for `?search=` that also
    matches synonyms from `SEARCH_LEXICON` across the view's `search_fields`.

    The whole query is treated as a single term (not split into AND-ed words,
    unlike `SearchFilter`) so a synonym lookup can match the query verbatim —
    Karyana searches here are short (a product name or a barcode), not
    multi-clause phrases.
    """

    search_param = "search"

    def filter_queryset(self, request: Request, queryset: QuerySet, view: APIView) -> QuerySet:
        search_fields = getattr(view, "search_fields", None)
        raw = request.query_params.get(self.search_param, "").strip()
        if not search_fields or not raw:
            return queryset

        variants = expand_search_term(raw)
        lookups = [
            Q(**{f"{field}__icontains": variant}) for field in search_fields for variant in variants
        ]
        return queryset.filter(reduce(operator.or_, lookups)).distinct()
