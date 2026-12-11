"""
Bütçe hesaplarında "bu ay" kuralının tek tanımı.

Bütçe sayfası, Finansal Skor ve bütçe bildirimleri aynı ayı ve aynı fiş
tarihini kullanmalı. Her biri kendi kuralını yazınca birbirinden saptı
(biri tüm zamanları, biri tarihsiz fişleri saymıyordu); bu yüzden kural
burada tek yerde duruyor.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

from sqlalchemy import func

from app.models.receipt import Receipt


def current_month_bounds(now: Optional[datetime] = None) -> Tuple[datetime, datetime]:
    """İçinde bulunulan ayın [başlangıç, sonraki ayın başı) aralığını döner (UTC)."""
    now = now or datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    month_end = (month_start + timedelta(days=32)).replace(day=1)
    return month_start, month_end


def effective_receipt_date():
    """Fişin hangi tarihe sayılacağı: okunan fiş tarihi, yoksa oluşturulma tarihi."""
    return func.coalesce(Receipt.receipt_date, Receipt.created_at)
