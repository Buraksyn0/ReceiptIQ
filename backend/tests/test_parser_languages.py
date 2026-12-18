"""Almanca, İngilizce, Fransızca ve Rusça fişlerden toplam, tarih ve mağaza adı okunmalı."""
from datetime import datetime
from decimal import Decimal

import pytest

from app.services.parser import parse_receipt

GERMAN = """REWE Markt GmbH
Hauptstr. 12
Milch 1,19
Brot 2,49
Zwischensumme 23,68
SUMME EUR 23,68
BAR EUR 50,00
Rückgeld EUR 26,32
MwSt 7% 1,55
Datum 14.12.2026
Vielen Dank für Ihren Einkauf"""

ENGLISH = """WHOLE FOODS MARKET
Bananas 2.10
Coffee 11.50
SUBTOTAL $13.60
SALES TAX $1.09
TOTAL $14.69
CASH $20.00
CHANGE $5.31
12/14/2026
Thank you!"""

FRENCH = """CARREFOUR MARKET
Baguette 1,10
Fromage 6,40
SOUS-TOTAL 7,50
TOTAL TTC 7,50 €
ESPÈCES 10,00 €
RENDU 2,50 €
TVA 5,5% 0,39
14/12/2026
Merci de votre visite"""

RUSSIAN = """ООО Пятёрочка
Кассовый чек
Молоко 89.90
Сыр 1 150.00
ИТОГ
=1 239.90
НАЛИЧНЫМИ
=2 000.00
СДАЧА
=760.10
14.12.2026
СПАСИБО ЗА ПОКУПКУ"""

ENGLISH_BLOCKS = """CORNER SHOP
TOTAL
CASH
CHANGE
8.40
10.00
1.60
2026-12-14"""


@pytest.mark.parametrize("text, total, merchant", [
    (GERMAN, "23.68", "REWE Markt GmbH"),
    (ENGLISH, "14.69", "WHOLE FOODS MARKET"),
    (FRENCH, "7.50", "CARREFOUR MARKET"),
    (RUSSIAN, "1239.90", "ООО Пятёрочка"),
])
def test_foreign_receipt(text, total, merchant):
    result = parse_receipt(text)
    assert result.total_amount == Decimal(total)
    assert result.merchant_name == merchant
    assert result.receipt_date == datetime(2026, 12, 14)


def test_iso_date_and_column_blocks():
    """Etiketler ve tutarlar ayrı bloklar halinde gelse de tarih okunmalı."""
    assert parse_receipt(ENGLISH_BLOCKS).receipt_date == datetime(2026, 12, 14)


def test_thousands_separators():
    assert parse_receipt("SHOP\nGRAND TOTAL $1,234.56").total_amount == Decimal("1234.56")
    assert parse_receipt("LADEN\nGESAMTBETRAG 1.234,56 €").total_amount == Decimal("1234.56")
    assert parse_receipt("BOUTIQUE\nNET À PAYER 1 234,56 EUR").total_amount == Decimal("1234.56")


def test_currency_is_detected():
    assert parse_receipt(GERMAN).currency == "EUR"
    assert parse_receipt(ENGLISH).currency == "USD"
    assert parse_receipt(RUSSIAN).currency == "RUB"
    assert parse_receipt("MİGROS\nTOPLAM 10,00 TL").currency == "TRY"
    # "TL" yazmayan Türk fişi: KDV'den anlaşılır; hiçbir ipucu yoksa tahmin yürütülmez
    assert parse_receipt("MİGROS\nTOPKDV 1,00\nTOPLAM 10,00").currency == "TRY"
    assert parse_receipt("SHOP\nTOTAL 10.00").currency is None
