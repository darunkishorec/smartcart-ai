import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class InvoiceItemResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    quantity: int
    unit_price_minor: int = Field(alias="unitPriceMinor")
    line_total_minor: int = Field(alias="lineTotalMinor")
    gst_rate: str = Field(default="5%", alias="gstRate")


class InvoiceTransactionInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    txn_ref: str = Field(alias="txnRef")
    upi_txn_id: str | None = Field(default=None, alias="upiTxnId")
    method: str
    paid_at: datetime = Field(alias="paidAt")


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: uuid.UUID
    invoice_number: str = Field(alias="invoiceNumber")
    order_number: str = Field(alias="orderNumber")
    store_name: str = Field(alias="storeName")
    store_address: str | None = Field(default=None, alias="storeAddress")
    store_gstin: str = Field(alias="storeGstin")
    issued_at: datetime = Field(alias="issuedAt")
    currency: str = "INR"
    subtotal_minor: int = Field(alias="subtotalMinor")
    cgst_minor: int = Field(alias="cgstMinor")
    sgst_minor: int = Field(alias="sgstMinor")
    tax_minor: int = Field(alias="taxMinor")
    total_minor: int = Field(alias="totalMinor")
    items: list[InvoiceItemResponse]
    transaction: InvoiceTransactionInfo | None = None
    bill_qr_payload: str = Field(alias="billQrPayload")
