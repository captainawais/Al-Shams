"""Pagination shared by every list endpoint."""

from rest_framework.pagination import PageNumberPagination


class StandardPagination(PageNumberPagination):
    """
    Page-number pagination matching the frontend's `PaginatedResponse` contract
    ({count, next, previous, results}) and its `?page=&page_size=` params.

    `max_page_size` is capped so a client cannot ask for the entire products
    table in one request and stall the database.
    """

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 200
