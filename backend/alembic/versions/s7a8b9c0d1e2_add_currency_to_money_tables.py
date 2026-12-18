"""her tutar için para birimi ve giriş günü kuru

Eski kayıtlar TL (kur 1) sayılır; değerleri değişmez.

Revision ID: s7a8b9c0d1e2
Revises: r6a7b8c9d0e1
"""
from alembic import op
import sqlalchemy as sa

revision = "s7a8b9c0d1e2"
down_revision = "r6a7b8c9d0e1"
branch_labels = None
depends_on = None

_TABLES = ("receipt", "budgets", "recurringtransaction", "savingsgoal")


def upgrade() -> None:
    for table in _TABLES:
        op.add_column(table, sa.Column("currency", sa.String(3), nullable=False, server_default="TRY"))
        op.add_column(table, sa.Column("fx_rate", sa.Numeric(18, 8), nullable=False, server_default="1"))


def downgrade() -> None:
    for table in _TABLES:
        op.drop_column(table, "fx_rate")
        op.drop_column(table, "currency")
