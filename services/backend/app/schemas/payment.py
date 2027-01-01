import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class PairRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    token: str = Field(min_length=16, max_length=200)
    device_label: str | None = Field(default=None, alias="deviceLabel", max_length=160)


class PairedItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    quantity: int
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")


class PairedCheckoutResponse(BaseModel):
    """Server-authoritative checkout details shown on the paying device."""

    model_config = ConfigDict(populate_by_name=True)

    payment_session_id: uuid.UUID = Field(alias="paymentSessionId")
    viewer_token: str = Field(alias="viewerToken")
    store_name: str = Field(alias="storeName")
    store_id: uuid.UUID = Field(alias="storeId")
    order_number: str = Field(alias="orderNumber")
    session_id: uuid.UUID | None = Field(default=None, alias="sessionId")
    expires_at: datetime = Field(alias="expiresAt")
    currency: str = "INR"
    subtotal: str
    tax: str
    total: str
    subtotal_minor: int = Field(alias="subtotalMinor")
    tax_minor: int = Field(alias="taxMinor")
    total_minor: int = Field(alias="totalMinor")
    status: str
    items: list[PairedItemResponse]


class OutcomeRequest(BaseModel):
    result: str = Field(min_length=3, max_length=12)  # SUCCESS | FAILED | CANCELLED
    reason: str | None = Field(default=None, max_length=300)


class TransactionResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    txn_ref: str = Field(alias="txnRef")
    upi_txn_id: str = Field(alias="upiTxnId")
    method: str
    status: str
    amount_minor: int = Field(alias="amountMinor")
    tax_minor: int = Field(alias="taxMinor")
    currency: str
    failure_reason: str | None = Field(default=None, alias="failureReason")
    created_at: datetime = Field(alias="createdAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")


class PaymentStatusResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    payment_session_id: uuid.UUID = Field(alias="paymentSessionId")
    status: str
    order_status: str | None = Field(default=None, alias="orderStatus")
    order_number: str | None = Field(default=None, alias="orderNumber")
    store_name: str | None = Field(default=None, alias="storeName")
    total_minor: int | None = Field(default=None, alias="totalMinor")
    currency: str = "INR"
    paired_at: datetime | None = Field(default=None, alias="pairedAt")
    expires_at: datetime | None = Field(default=None, alias="expiresAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")
    transaction: TransactionResponse | None = None


class CustomerPaymentStatusResponse(PaymentStatusResponse):
    qr_payload: str | None = Field(default=None, alias="qrPayload")


class AdminPaymentResponse(BaseModel):
    """Payment transaction row for admin monitoring."""

    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    txn_ref: str = Field(alias="txnRef")
    upi_txn_id: str = Field(alias="upiTxnId")
    method: str
    status: str
    amount_minor: int = Field(alias="amountMinor")
    tax_minor: int = Field(alias="taxMinor")
    currency: str
    failure_reason: str | None = Field(default=None, alias="failureReason")
    order_number: str | None = Field(default=None, alias="orderNumber")
    order_status: str | None = Field(default=None, alias="orderStatus")
    store_id: uuid.UUID | None = Field(default=None, alias="storeId")
    store_name: str | None = Field(default=None, alias="storeName")
    session_status: str | None = Field(default=None, alias="sessionStatus")
    device_label: str | None = Field(default=None, alias="deviceLabel")
    created_at: datetime = Field(alias="createdAt")
    completed_at: datetime | None = Field(default=None, alias="completedAt")


class AdminPaymentSummary(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    total_transactions: int = Field(alias="totalTransactions")
    successful: int
    failed: int
    cancelled_sessions: int = Field(alias="cancelledSessions")
    pending_sessions: int = Field(alias="pendingSessions")
    revenue_minor: int = Field(alias="revenueMinor")
    revenue_today_minor: int = Field(alias="revenueTodayMinor")
    success_rate: float = Field(alias="successRate")
