from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.common import ApiEnvelope
from app.schemas.invoice import InvoiceResponse
from app.services.invoice import InvoiceService

router = APIRouter(prefix="/invoices", tags=["invoices"])


@router.get("/{invoice_number}", response_model=ApiEnvelope[InvoiceResponse])
def get_invoice(
    invoice_number: str,
    db: Session = Depends(get_db),
) -> ApiEnvelope[InvoiceResponse]:
    """Public bill-QR verification lookup — the invoice number is the key."""
    service = InvoiceService(db)
    invoice = service.by_number(invoice_number)
    return ApiEnvelope(data=service.to_response(invoice))
