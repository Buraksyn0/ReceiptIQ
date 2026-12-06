"""Türkçe tutar biçimi: binlik ayracı nokta, ondalık ayracı virgül (1.234,56)."""
from decimal import Decimal

import pytest

from app.core.formatting import tr_number


@pytest.mark.parametrize(
    "value, decimals, expected",
    [
        (1000, 2, "1.000,00"),
        (1234.5, 2, "1.234,50"),
        (0, 2, "0,00"),
        (999.999, 2, "1.000,00"),
        (1234567.891, 2, "1.234.567,89"),
        (-1234.5, 2, "-1.234,50"),
        (Decimal("5000"), 2, "5.000,00"),
        (1500, 0, "1.500"),
        (1499.6, 0, "1.500"),
        (None, 2, "0,00"),
    ],
)
def test_tr_number(value, decimals, expected):
    assert tr_number(value, decimals) == expected
