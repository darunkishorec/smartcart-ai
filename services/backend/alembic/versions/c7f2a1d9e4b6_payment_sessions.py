"""payment sessions

Revision ID: c7f2a1d9e4b6
Revises: b5301adc7ea4
Create Date: 2027-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c7f2a1d9e4b6'
down_revision: Union[str, None] = 'b5301adc7ea4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'payment_sessions',
        sa.Column('token_hash', sa.String(length=64), nullable=False),
        sa.Column('viewer_token_hash', sa.String(length=64), nullable=True),
        sa.Column('order_id', sa.Uuid(), nullable=False),
        sa.Column('store_id', sa.Uuid(), nullable=False),
        sa.Column('customer_id', sa.Uuid(), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=False),
        sa.Column('qr_payload', sa.String(length=500), nullable=False),
        sa.Column('device_label', sa.String(length=160), nullable=True),
        sa.Column('paired_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['customer_id'], ['users.id']),
        sa.ForeignKeyConstraint(['order_id'], ['orders.id']),
        sa.ForeignKeyConstraint(['store_id'], ['stores.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('token_hash'),
        sa.UniqueConstraint('viewer_token_hash'),
    )
    op.create_index('idx_payment_sessions_order', 'payment_sessions', ['order_id'])
    op.create_index('idx_payment_sessions_status_expiry', 'payment_sessions', ['status', 'expires_at'])


def downgrade() -> None:
    op.drop_index('idx_payment_sessions_status_expiry', table_name='payment_sessions')
    op.drop_index('idx_payment_sessions_order', table_name='payment_sessions')
    op.drop_table('payment_sessions')
