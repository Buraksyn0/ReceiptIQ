"""
ReceiptIQ — Bütçe Aşımı Kontrolü

Receipt kaydedildikten sonra çağrılır.
İlgili kategoride bütçe varsa ve toplam harcama limiti aştıysa
'budget_exceeded' tipinde bir bildirim oluşturur.

Duplicate önleme: Aynı ay için aynı kategori için zaten okunmamış bir
budget_exceeded bildirimi varsa yeni bildirim oluşturulmaz.
"""

from __future__ import annotations

import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.services.money import money_for_user
from app.core.formatting import tr_number
from app.models.budget import Budget
from app.models.receipt import Receipt
from app.models.notification import Notification
from app.services.receipt_dates import current_month_bounds, effective_receipt_date
from app.core.i18n import tr

# Frontend'deki CATEGORIES sabitiyle senkronize etiket haritası
_CATEGORY_LABELS: dict[str, str] = {
    "food": "Gıda",
    "market": "Market",
    "shopping": "Alışveriş",
    "transport": "Ulaşım",
    "entertainment": "Eğlence",
    "rent": "Kira/Fatura",
    "salary": "Maaş/Gelir",
    "education": "Eğitim",
    "sports": "Spor",
    "clothing": "Giyim",
    "fuel": "Yakıt",
    "health": "Sağlık",
    "personal_care": "Kişisel Bakım",
    "subscriptions": "Abonelik",
    "other": "Diğer",
}


async def check_and_notify_budget(
    db: AsyncSession,
    user_id: uuid.UUID,
    category: str,
    receipt_id: uuid.UUID | None = None,
) -> None:
    """
    Verilen kategori için bütçe limitini kontrol eder.
    Limit aşıldıysa ve bu ay için henüz bildirim gönderilmediyse bildirim oluşturur.
    """
    if not category:
        return

    # Bu kategoride bütçe var mı?
    budget_result = await db.execute(
        select(Budget).where(
            Budget.user_id == user_id,
            Budget.category == category,
        )
    )
    budget = budget_result.scalars().first()
    if not budget:
        return

    # Bu ay bu kategoride toplam harcama
    # Bütçe sayfası ve Finansal Skor ile aynı "bu ay" kuralı (tarihsiz fişler dahil).
    month_start, month_end = current_month_bounds()
    effective_date = effective_receipt_date()

    money = await money_for_user(db, user_id)
    spent_result = await db.execute(
        select(func.coalesce(func.sum(money.expr(Receipt.total_amount, Receipt)), 0))
        .where(
            Receipt.user_id == user_id,
            Receipt.category == category,
            Receipt.receipt_type == "expense",
            effective_date >= month_start,
            effective_date < month_end,
        )
    )
    total_spent = float(spent_result.scalar() or 0)
    limit = money.of(budget, "limit_amount")

    if total_spent < limit:
        return  # Limit aşılmadı

    # Mesaj metninde geçen etiketi ÖNCEDEN hesapla — tekrar kontrolü de
    # aynı etiketle arama yapmalı (mesaj Türkçe etiketle yazılıyor, ham
    # kategori koduyla değil — aksi halde büyük/küçük harf uyuşmazlığından
    # eşleşme hiç bulunamaz ve tekrar önleme çalışmaz).
    from app.models.user import User
    lang = (await db.execute(select(User.language_preference).where(User.id == user_id))).scalar()
    cat_label = tr(lang, _CATEGORY_LABELS.get(category, category))  # ID yoksa orijinali kullan

    # Bu ay için zaten okunmamış budget_exceeded bildirimi var mı?
    existing_result = await db.execute(
        select(Notification).where(
            Notification.user_id == user_id,
            Notification.notification_type == "budget_exceeded",
            Notification.is_read == False,
            Notification.created_at >= month_start,
            Notification.message.contains(cat_label),
        )
    )
    existing = existing_result.scalars().first()
    if existing:
        return  # Zaten bildirildi

    # Bütçe aşıldı → bildirim oluştur
    overflow = total_spent - limit
    notif = Notification(
        user_id=user_id,
        notification_type="budget_exceeded",
        receipt_id=receipt_id,
        title=tr(lang, "Bütçe Limiti Aşıldı!"),
        message=tr(
            lang,
            '"{category}" kategorisinde aylık ₺{limit} limitini ₺{overflow} aştınız. Toplam harcama: ₺{total}.',
            category=cat_label, limit=money.text(limit), overflow=money.text(overflow), total=money.text(total_spent),
        ),
    )
    db.add(notif)
    # commit çağırana bırakıyoruz — zaten receipt commit'inden sonra çağrılıyor
    await db.flush()

    # E-posta + Push bildirimi gönder
    try:
        from sqlalchemy import select as sa_select
        from app.models.user import User
        from app.services.email_service import send_budget_exceeded_email
        from app.services.push_service import send_push
        import asyncio

        user_result = await db.execute(
            sa_select(User.email, User.push_token).where(User.id == user_id)
        )
        user_row = user_result.first()
        if user_row:
            user_email, push_token = user_row

            if user_email:
                asyncio.create_task(
                    send_budget_exceeded_email(user_email, cat_label, total_spent, limit, lang, money.symbol)
                )

            asyncio.create_task(
                send_push(
                    token=push_token,
                    title="⚠️ " + tr(lang, "Bütçe Limiti Aşıldı!"),
                    body=tr(
                        lang, '"{category}" kategorisinde ₺{limit} limitini ₺{overflow} aştınız.',
                        category=cat_label, limit=money.text(limit, 0), overflow=money.text(overflow, 0),
                    ),
                    data={"type": "budget_exceeded", "category": category},
                )
            )
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning("Bütçe bildirimi gönderilemedi: %s", e)
