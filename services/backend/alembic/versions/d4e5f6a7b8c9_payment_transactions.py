"""payment transactions

Revision ID: d4e5f6a7b8c9
Revises: c7f2a1d9e4b6
Create Date: 2026-10-19
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "d4e5f6a7b8c9"
down_revision = "c7f2a1d9e4b6"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "payment_transactions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "payment_session_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("payment_sessions.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "order_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("orders.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("txn_ref", sa.String(32), nullable=False),
        sa.Column("upi_txn_id", sa.String(32), nullable=False),
        sa.Column("method", sa.String(30), nullable=False, server_default="UPI"),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("amount_minor", sa.Integer(), nullable=False),
        sa.Column("tax_minor", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("currency", sa.String(3), nullable=False, server_default="INR"),
        sa.Column("failure_reason", sa.String(300), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.UniqueConstraint("txn_ref"),
    )
    op.create_index(
        "ix_payment_transactions_payment_session_id",
        "payment_transactions",
        ["payment_session_id"],
    )
    op.create_index(
        "ix_payment_transactions_txn_ref", "payment_transactions", ["txn_ref"]
    )


def downgrade() -> None:
    op.drop_index("ix_payment_transactions_txn_ref", table_name="payment_transactions")
    op.drop_index(
        "ix_payment_transactions_payment_session_id", table_name="payment_transactions"
    )
    op.drop_table("payment_transactions")
