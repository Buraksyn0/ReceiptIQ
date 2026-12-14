"""
Tasarruf hedefinde "biriktirilen" tutarın tek hesaplama yeri.

Kural: hedef oluşturulduğundan bu yana gelir - gider (eksiye düşmez).
Hedef ekranı, finansal skor ve asistanlar aynı kuralı kullanır; aksi halde
aynı hedef için farklı yüzdeler görünür.
"""
from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.receipt import Receipt


async def receipts_since_goal(db: AsyncSession, user_id: uuid.UUID, goal) -> list[Receipt]:
    result = await db.execute(
        select(Receipt).where(
            Receipt.user_id == user_id,
            Receipt.receipt_date >= goal.created_at,
        )
    )
    return list(result.scalars().all())


def net_saved(receipts: list[Receipt]) -> float:
    income = sum(float(r.total_amount or 0) for r in receipts if r.receipt_type == "income")
    expense = sum(float(r.total_amount or 0) for r in receipts if r.receipt_type == "expense")
    return max(income - expense, 0)
