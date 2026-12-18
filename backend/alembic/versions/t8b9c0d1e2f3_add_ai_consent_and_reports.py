"""yapay zeka izni ve bildirilen cevaplar

Revision ID: t8b9c0d1e2f3
Revises: s7a8b9c0d1e2
"""
from alembic import op
import sqlalchemy as sa

revision = "t8b9c0d1e2f3"
down_revision = "s7a8b9c0d1e2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user", sa.Column("ai_consent", sa.Boolean(), nullable=True))
    op.create_table(
        "aireport",
        sa.Column("id", sa.UUID(), primary_key=True),
        sa.Column("user_id", sa.UUID(), sa.ForeignKey("user.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source", sa.String(length=20), nullable=False),
        sa.Column("question", sa.Text(), nullable=False),
        sa.Column("answer", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_aireport_user_id", "aireport", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_aireport_user_id", table_name="aireport")
    op.drop_table("aireport")
    op.drop_column("user", "ai_consent")
