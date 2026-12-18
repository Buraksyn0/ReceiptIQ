"""
Para birimleri: kur, çeviri ve yazım için tek yer.

Her kayıt tutarını GİRİLDİĞİ para biriminde saklar (`currency`) ve o günün kurunu da
yanına yazar (`fx_rate` = 1 birim kaç TL). Gösterirken:
  - kayıt ekranın para birimindeyse tutar aynen gösterilir,
  - değilse girildiği günkü TL karşılığı bulunup bugünkü kurla çevrilir.
"""
from __future__ import annotations

import logging
import time

import httpx
from sqlalchemy import Numeric, case, cast, literal, select

from app.core.formatting import tr_number
from app.models.user import User

log = logging.getLogger(__name__)

BASE = "TRY"
SYMBOLS = {
    "TRY": "₺", "USD": "$", "EUR": "€", "GBP": "£", "RUB": "₽", "JPY": "¥", "CNY": "¥", "CHF": "CHF ",
    "CAD": "C$", "AUD": "A$", "AED": "AED ", "SAR": "SAR ", "INR": "₹", "BRL": "R$", "MXN": "MX$",
}

RATES_URL = "https://open.er-api.com/v6/latest/TRY"
_CACHE_SECONDS = 6 * 60 * 60
# Servis cevap vermezse bu süre boyunca yeniden denenmez (yoksa her istek zaman aşımını bekler)
_RETRY_SECONDS = 5 * 60
# Kur servisine ulaşılamazsa kullanılır (1 birim = kaç TL, 17.12.2026)
_FALLBACK = {
    "TRY": 1.0, "USD": 51.305731, "EUR": 54.797523, "GBP": 65.462163, "RUB": 0.613772, "JPY": 0.316482,
    "CNY": 7.651109, "CHF": 58.813151, "CAD": 35.457221, "AUD": 32.784735, "AED": 13.969797,
    "SAR": 13.681013, "INR": 0.557152, "BRL": 8.888573, "MXN": 2.570258,
}
_cache: dict = {"at": 0.0, "rates": None, "failed_at": None}


async def get_rates() -> dict[str, float]:
    """1 birimin TL karşılığı. 6 saat önbellekte tutulur."""
    if _cache["rates"] and time.monotonic() - _cache["at"] < _CACHE_SECONDS:
        return _cache["rates"]
    if _cache["failed_at"] is not None and time.monotonic() - _cache["failed_at"] < _RETRY_SECONDS:
        return _cache["rates"] or _FALLBACK
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            data = (await client.get(RATES_URL)).json()
        per_try = data["rates"]  # 1 TL kaç birim
        rates = {code: (1 / per_try[code] if per_try.get(code) else _FALLBACK[code]) for code in SYMBOLS}
        rates[BASE] = 1.0
        _cache.update(at=time.monotonic(), rates=rates, failed_at=None)
    except Exception as exc:
        log.warning("Kur alınamadı: %s", exc)
        _cache["failed_at"] = time.monotonic()
        return _cache["rates"] or _FALLBACK
    return _cache["rates"]


class Money:
    """Bir ekran para birimi için çevirici."""

    def __init__(self, currency: str, rates: dict[str, float]):
        self.currency = currency if currency in SYMBOLS else BASE
        self.rates = rates
        self.rate = rates.get(self.currency, 1.0)
        self.symbol = SYMBOLS[self.currency]

    def convert(self, amount, currency: str | None, fx_rate) -> float:
        value = float(amount or 0)
        if (currency or BASE) == self.currency:
            return value
        return value * float(fx_rate or 1) / self.rate

    def of(self, record, attr: str = "total_amount") -> float:
        """Kaydın tutarı, ekranın para biriminde."""
        return round(self.convert(getattr(record, attr), record.currency, record.fx_rate), 2)

    def expr(self, column, model):
        """Aynı çevirinin SQL hali; func.sum() içinde kullanılır."""
        rate = cast(literal(float(self.rate)), Numeric(20, 8))
        return case((model.currency == self.currency, column), else_=column * model.fx_rate / rate)

    def text(self, value, decimals: int = 2) -> str:
        """Simgesiyle birlikte: €1.234,56"""
        return f"{self.symbol}{tr_number(value, decimals)}"

    def stamp(self, record, currency: str | None = None) -> None:
        """Yeni girilen tutarın para birimini ve o günkü kurunu kayda yazar."""
        code = currency if currency in SYMBOLS else self.currency
        record.currency = code
        record.fx_rate = self.rates.get(code, 1.0)

    def assign(self, record, attr: str, value) -> None:
        """
        Düzenlemede tutarı yazar. Kullanıcı ekranda gördüğü (çevrilmiş) tutarı
        değiştirmeden gönderdiyse asıl tutar ve para birimi korunur.
        """
        if value is None:
            setattr(record, attr, value)
            return
        if getattr(record, attr) is not None and abs(self.of(record, attr) - float(value)) < 0.005:
            return
        setattr(record, attr, value)
        self.stamp(record)


async def money_for(currency: str) -> Money:
    return Money(currency, await get_rates())


async def money_for_user(db, user_id) -> Money:
    """İstek dışı işler (bildirim, asistan) için kullanıcının kendi para birimi."""
    code = (await db.execute(select(User.currency_preference).where(User.id == user_id))).scalar()
    return await money_for(code or BASE)
