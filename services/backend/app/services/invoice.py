import secrets
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import APIException
from app.models.invoice import Invoice
from app.models.order import Order
from app.models.payment import PaymentSession
from app.models.transaction import PaymentTransaction
from app.models.user import User
from app.schemas.invoice import (
    InvoiceItemResponse,
    InvoiceResponse,
    InvoiceTransactionInfo,
)
from app.services.shopping import _dec, _minor, hash_token

# Demo GST split — SmartCart AI currently applies a flat 5% GST.
GST_RATE = Decimal("0.05")
CGST_RATE = Decimal("0.025")
SGST_RATE = Decimal("0.025")
DEMO_GSTIN = "29AABCS1234F1Z5"  # clearly a demo GSTIN, not a real registration


def _now() -> datetime:
    return datetime.now(timezone.utc)


class InvoiceService:
    def __init__(self, db: Session) -> None:
        self.db = db

    # -- generation ---------------------------------------------------------

    def get_or_create_for_payment(self, payment: PaymentSession) -> Invoice:
        """Return the invoice for the payment's order, creating it once.

        Only issued for PAID orders with a SUCCESS transaction — failed,
        cancelled and unpaid sessions can never produce an invoice.
        """
        order = payment.order
        if order is None:
            raise APIException(404, "ORDER_NOT_FOUND", "Order not found")

        existing = self.db.scalar(
            select(Invoice).where(Invoice.order_id == order.id)
        )
        if existing is not None:
            return existing

        txn = self.db.scalar(
            select(PaymentTransaction)
            .where(
                PaymentTransaction.payment_session_id == payment.id,
                PaymentTransaction.status == "SUCCESS",
            )
            .order_by(PaymentTransaction.created_at.desc())
            .limit(1)
        )
        if order.status != "PAID" or txn is None:
            raise APIException(
                409, "INVOICE_NOT_READY", "Invoice is issued only after a successful payment"
            )

        invoice_number = f"INV-{_now():%Y%m%d}-{secrets.token_hex(3).upper()}"
        cgst = (order.subtotal * CGST_RATE).quantize(Decimal("0.01"))
        sgst = (order.subtotal * SGST_RATE).quantize(Decimal("0.01"))
        # Reconcile rounding: ensure cgst+sgst == order.tax exactly.
        diff = order.tax - (cgst + sgst)
        if diff != 0:
            sgst += diff

        snapshot = {
            "storeName": payment.store.store_name if payment.store else "SmartCart Store",
            "storeAddress": payment.store.address if payment.store else None,
            "storeGstin": DEMO_GSTIN,
            "orderNumber": order.order_number,
            "currency": "INR",
            "subtotalMinor": _minor(order.subtotal),
            "cgstMinor": _minor(cgst),
            "sgstMinor": _minor(sgst),
            "taxMinor": _minor(order.tax),
            "totalMinor": _minor(order.total),
            "items": [
                {
                    "name": i.product_name_snapshot,
                    "quantity": i.quantity,
                    "unitPriceMinor": _minor(i.unit_price_snapshot),
                    "lineTotalMinor": _minor(i.line_total),
                    "gstRate": "5%",
                }
                for i in order.items
            ],
            "txnRef": txn.txn_ref,
            "upiTxnId": txn.upi_txn_id,
            "method": txn.method,
            "paidAt": txn.completed_at.isoformat() if txn.completed_at else None,
        }

        invoice = Invoice(
            invoice_number=invoice_number,
            order_id=order.id,
            payment_transaction_id=txn.id,
            payment_session_id=payment.id,
            store_id=order.store_id,
            customer_id=order.customer_id,
            snapshot=snapshot,
            bill_qr_payload=f"smartcart://invoice/{invoice_number}",
            issued_at=_now(),
        )
        self.db.add(invoice)
        self.db.commit()
        self.db.refresh(invoice)
        return invoice

    # -- lookups --------------------------------------------------------------

    def _load_invoice(self, invoice_id: uuid.UUID | None = None, **filters) -> Invoice:
        stmt = (
            select(Invoice)
            .options(
                selectinload(Invoice.order).selectinload(Order.items),
                selectinload(Invoice.store),
            )
        )
        if invoice_id is not None:
            stmt = stmt.where(Invoice.id == invoice_id)
        else:
            for key, value in filters.items():
                stmt = stmt.where(getattr(Invoice, key) == value)
        invoice = self.db.scalar(stmt)
        if invoice is None:
            raise APIException(404, "INVOICE_NOT_FOUND", "Invoice not found")
        return invoice

    def for_payment_session(
        self, payment_session_id: uuid.UUID, user: User | None = None
    ) -> Invoice:
        payment = self.db.scalar(
            select(PaymentSession)
            .options(
                selectinload(PaymentSession.order).selectinload(Order.items),
                selectinload(PaymentSession.store),
            )
            .where(PaymentSession.id == payment_session_id)
        )
        if payment is None:
            raise APIException(404, "PAYMENT_SESSION_NOT_FOUND", "Payment session not found")
        if user is not None and payment.customer_id is not None and payment.customer_id != user.id:
            is_admin = any(r.name == "ADMIN" for r in user.roles)
            if not is_admin:
                raise APIException(403, "FORBIDDEN", "Payment session belongs to another customer")
        return self.get_or_create_for_payment(payment)

    def for_viewer_token(self, viewer_token: str) -> Invoice:
        payment = self.db.scalar(
            select(PaymentSession)
            .options(
                selectinload(PaymentSession.order).selectinload(Order.items),
                selectinload(PaymentSession.store),
            )
            .where(PaymentSession.viewer_token_hash == hash_token(viewer_token))
        )
        if payment is None:
            raise APIException(404, "INVALID_VIEWER_TOKEN", "Unknown payment session")
        return self.get_or_create_for_payment(payment)

    def by_number(self, invoice_number: str) -> Invoice:
        return self._load_invoice(invoice_number=invoice_number)

    # -- response -------------------------------------------------------------

    def to_response(self, invoice: Invoice) -> InvoiceResponse:
        snap = invoice.snapshot or {}
        txn = None
        if invoice.payment_transaction_id:
            row = self.db.get(PaymentTransaction, invoice.payment_transaction_id)
            if row is not None:
                txn = InvoiceTransactionInfo(
                    txn_ref=row.txn_ref,
                    upi_txn_id=row.upi_txn_id,
                    method=row.method,
                    paid_at=row.completed_at or row.created_at,
                )
        order = invoice.order
        return InvoiceResponse(
            id=invoice.id,
            invoice_number=invoice.invoice_number,
            order_number=snap.get("orderNumber") or (order.order_number if order else ""),
            store_name=snap.get("storeName") or (invoice.store.store_name if invoice.store else ""),
            store_address=snap.get("storeAddress"),
            store_gstin=snap.get("storeGstin", DEMO_GSTIN),
            issued_at=invoice.issued_at,
            currency=snap.get("currency", "INR"),
            subtotal_minor=snap.get("subtotalMinor", 0),
            cgst_minor=snap.get("cgstMinor", 0),
            sgst_minor=snap.get("sgstMinor", 0),
            tax_minor=snap.get("taxMinor", 0),
            total_minor=snap.get("totalMinor", 0),
            items=[InvoiceItemResponse(**i) for i in snap.get("items", [])],
            transaction=txn,
            bill_qr_payload=invoice.bill_qr_payload,
        )
