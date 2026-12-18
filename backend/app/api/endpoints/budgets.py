from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete

from app.services.money import Money
from app.api import deps
from app.models.user import User
from app.models.budget import Budget
from app.models.receipt import Receipt
from app.services.receipt_dates import current_month_bounds, effective_receipt_date
from app.schemas.budget import (
    BudgetCreate,
    BudgetUpdate,
    Budget as BudgetSchema,
    BudgetWithSpent,
)

router = APIRouter()


def _present(budget: Budget, money: Money) -> BudgetSchema:
    out = BudgetSchema.model_validate(budget)
    out.limit_amount = money.of(budget, "limit_amount")
    return out


async def _get_owned_budget(
    budget_id: int, db: AsyncSession, user: User
) -> Budget:
    result = await db.execute(
        select(Budget).where(Budget.id == budget_id, Budget.user_id == user.id)
    )
    budget = result.scalars().first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    return budget


@router.get("/", response_model=List[BudgetWithSpent])
async def get_budgets(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
    money: Money = Depends(deps.get_money),
):
    """Bütçeleri ilgili kategoride BU AY harcanan toplamla birlikte döner.

    Bütçe limitleri aylık olduğu için harcama da sadece içinde bulunulan ayı
    kapsar (Finansal Skor ve bütçe bildirimleriyle aynı kural). Daha önce tüm
    zamanların toplamı alınıyordu; bu yüzden ekran, geçmiş aylarda harcanan
    tutarı da bu aya sayıp bütçeyi olduğundan fazla dolu gösteriyordu.
    """
    month_start, month_end = current_month_bounds()
    # Tarihi okunamayan fişlerde oluşturulma tarihi kullanılır.
    effective_date = effective_receipt_date()

    query = (
        select(
            Budget,
            func.coalesce(func.sum(money.expr(Receipt.total_amount, Receipt)), 0.0).label("spent_amount"),
        )
        .outerjoin(
            Receipt,
            (Budget.category == Receipt.category)
            & (Budget.user_id == Receipt.user_id)
            & (Receipt.receipt_type == "expense")
            & (effective_date >= month_start)
            & (effective_date < month_end),
        )
        .where(Budget.user_id == current_user.id)
        .group_by(Budget.id)
    )

    result = await db.execute(query)
    rows = result.all()

    budgets_with_spent = []
    for budget_obj, spent in rows:
        budget_dict = budget_obj.__dict__.copy()
        budget_dict.pop("_sa_instance_state", None)
        budget_dict["spent_amount"] = round(float(spent or 0), 2)
        budget_dict["limit_amount"] = money.of(budget_obj, "limit_amount")
        budgets_with_spent.append(budget_dict)

    return budgets_with_spent


@router.post("/", response_model=BudgetSchema, status_code=status.HTTP_201_CREATED)
async def create_budget(
    budget_in: BudgetCreate,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
    money: Money = Depends(deps.get_money),
):
    new_budget = Budget(**budget_in.model_dump(), user_id=current_user.id)
    money.stamp(new_budget)
    db.add(new_budget)
    await db.commit()
    await db.refresh(new_budget)
    return _present(new_budget, money)


@router.put("/{budget_id}", response_model=BudgetSchema)
@router.patch("/{budget_id}", response_model=BudgetSchema)
async def update_budget(
    budget_id: int,
    budget_in: BudgetUpdate,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
    money: Money = Depends(deps.get_money),
):
    budget = await _get_owned_budget(budget_id, db, current_user)
    update_data = budget_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "limit_amount":
            money.assign(budget, field, value)
        else:
            setattr(budget, field, value)
    db.add(budget)
    await db.commit()
    await db.refresh(budget)
    return _present(budget, money)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_budget(
    budget_id: int,
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    budget = await _get_owned_budget(budget_id, db, current_user)
    await db.delete(budget)
    await db.commit()
    return None


@router.delete("/", status_code=status.HTTP_204_NO_CONTENT)
async def delete_all_budgets(
    db: AsyncSession = Depends(deps.get_db),
    current_user: User = Depends(deps.get_current_user),
):
    """Kullanıcının tüm bütçelerini sil."""
    await db.execute(
        delete(Budget).where(Budget.user_id == current_user.id)
    )
    await db.commit()
    return None
