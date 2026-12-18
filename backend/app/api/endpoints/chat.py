"""
/api/v1/chat — RAG tabanlı LLM chat endpoint'i
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func, select

from app.api import deps
from app.models.user import User
from app.models.ai_report import AiReport
from app.services.email_service import send_ai_report_email
from app.models.receipt import Receipt
from app.models.savings_goal import SavingsGoal

router = APIRouter()


class HistoryMessage(BaseModel):
    role: str  # "user" veya "assistant"
    content: str


class ChatRequest(BaseModel):
    question: str
    history: list[HistoryMessage] = []


class ChatResponse(BaseModel):
    answer: str


class InsightResponse(BaseModel):
    message: str


@router.get("/insight", response_model=InsightResponse, dependencies=[Depends(deps.require_ai)])
async def opening_insight(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """
    Sohbet ekranı açıldığında gösterilecek, kullanıcının gerçek verisine
    dayanan kişisel açılış mesajı.
    """
    from app.services.chat import generate_opening_insight

    message = await generate_opening_insight(db=db, user_id=current_user.id)
    return InsightResponse(message=message)


@router.post("/", response_model=ChatResponse, dependencies=[Depends(deps.require_ai)])
async def chat(
    payload: ChatRequest,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """
    Kullanıcının sorusunu alır, RAG + DB analitik + GPT-4o ile yanıtlar.
    """
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="Soru boş olamaz.")

    from app.services.chat import chat_with_receipts

    history = [{"role": m.role, "content": m.content} for m in payload.history]
    answer = await chat_with_receipts(
        db=db,
        user_id=current_user.id,
        question=payload.question,
        history=history,
    )
    return ChatResponse(answer=answer)


@router.post("/financial-score", response_model=ChatResponse, dependencies=[Depends(deps.require_ai)])
async def financial_score_chat(
    payload: ChatRequest,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """
    Finansal skor bağlamlı AI asistan.
    """
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="Soru boş olamaz.")

    from app.services.chat import chat_with_financial_score

    history = [{"role": m.role, "content": m.content} for m in payload.history]
    answer = await chat_with_financial_score(
        db=db,
        user_id=current_user.id,
        question=payload.question,
        history=history,
    )
    return ChatResponse(answer=answer)


@router.post("/savings", response_model=ChatResponse, dependencies=[Depends(deps.require_ai)])
async def savings_chat(
    payload: ChatRequest,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """
    Tasarruf hedefi bağlamlı AI asistan.
    """
    if not payload.question or not payload.question.strip():
        raise HTTPException(status_code=400, detail="Soru boş olamaz.")

    from app.services.chat import chat_with_savings_goal

    history = [{"role": m.role, "content": m.content} for m in payload.history]
    answer = await chat_with_savings_goal(
        db=db,
        user_id=current_user.id,
        question=payload.question,
        history=history,
    )
    return ChatResponse(answer=answer)


MAX_REPORTS_PER_DAY = 20


class ReportRequest(BaseModel):
    answer: str = Field(min_length=1, max_length=8000)
    question: str = Field(default="", max_length=2000)
    source: Literal["chat", "savings", "score"] = "chat"


@router.post("/report", status_code=201)
async def report_answer(
    payload: ReportRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """Uygunsuz bulunan asistan cevabını kaydeder ve destek adresine iletir."""
    since = datetime.now(timezone.utc) - timedelta(days=1)
    sent_today = (await db.execute(
        select(func.count(AiReport.id)).where(
            AiReport.user_id == current_user.id, AiReport.created_at >= since
        )
    )).scalar() or 0
    if sent_today >= MAX_REPORTS_PER_DAY:
        raise HTTPException(status_code=429, detail="Çok fazla bildirim gönderildi.")

    db.add(AiReport(user_id=current_user.id, **payload.model_dump()))
    await db.commit()
    background_tasks.add_task(
        send_ai_report_email, current_user.email, payload.source, payload.question, payload.answer
    )
    return {"ok": True}
