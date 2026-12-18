import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.exceptions import APIException
from app.models.scan import ScanEvent
from app.models.shopping import ShoppingSession
from app.models.store import Trolley
from app.repositories.product import ProductRepository
from app.repositories.scan import ScanEventRepository
from app.scanner.barcode_validator import validate_barcode
from app.schemas.product import ProductResponse
from app.schemas.scan import ScanEventRequest, ScanEventResponse
from app.services.product import ProductService
from app.websocket.manager import ws_manager


class ScanService:
    """Validates decoded barcode events and records scan outcomes.

    The browser is responsible for continuous decoding, multi-frame
    confirmation and re-arm (ScanArbiter). This service is the backend
    trust boundary: it validates the payload, enforces event idempotency,
    resolves the product and persists a structured ScanEvent.
    """

    def __init__(self, db: Session) -> None:
        self.db = db
        self.events = ScanEventRepository(db)
        self.products = ProductRepository(db)
        self.product_service = ProductService(db)

    def _require_session(self, session_id: uuid.UUID | None) -> None:
        if session_id is None:
            return
        session = self.db.get(ShoppingSession, session_id)
        if session is None:
            raise APIException(status_code=404, code="SESSION_NOT_FOUND", message="Shopping session not found")
        if session.status != "ACTIVE":
            raise APIException(status_code=409, code="SESSION_NOT_ACTIVE", message="Shopping session is not active")

    def _require_trolley(self, trolley_id: uuid.UUID | None) -> None:
        if trolley_id is None:
            return
        if self.db.get(Trolley, trolley_id) is None:
            raise APIException(status_code=404, code="TROLLEY_NOT_FOUND", message="Trolley not found")

    def _product_response(self, product_id: uuid.UUID | None) -> ProductResponse | None:
        if product_id is None:
            return None
        product = self.products.get(product_id)
        if product is None or product.status != "ACTIVE":
            return None
        try:
            return self.product_service.get_product(product_id)
        except APIException:
            return None

    @staticmethod
    def _to_response(event: ScanEvent, product: ProductResponse | None, *, duplicate: bool = False) -> ScanEventResponse:
        return ScanEventResponse(
            event_id=event.event_id,
            barcode=event.barcode,
            barcode_format=event.barcode_format,
            status=event.status,
            product=product,
            duplicate=duplicate,
            confidence=event.confidence,
            frame_confirmations=event.frame_confirmations,
            shopping_session_id=event.shopping_session_id,
            trolley_id=event.trolley_id,
            created_at=event.created_at,
        )

    def submit(self, req: ScanEventRequest) -> ScanEventResponse:
        existing = self.events.get_by_event_id(req.event_id)
        if existing is not None:
            return self._to_response(existing, self._product_response(existing.product_id), duplicate=True)

        self._require_session(req.shopping_session_id)
        self._require_trolley(req.trolley_id)

        validation = validate_barcode(req.barcode, req.barcode_format)
        product = None
        status = "INVALID_BARCODE"
        if validation.valid:
            product = self.products.get_by_barcode(validation.barcode)
            if product is not None and product.status == "ACTIVE":
                status = "PRODUCT_FOUND"
            else:
                status = "UNKNOWN_PRODUCT"
                product = None

        event = self.events.create(
            ScanEvent(
                event_id=req.event_id,
                shopping_session_id=req.shopping_session_id,
                trolley_id=req.trolley_id,
                barcode=validation.barcode or req.barcode.strip(),
                barcode_format=validation.barcode_format,
                status=status,
                product_id=product.id if product else None,
                confidence=req.confidence,
                frame_confirmations=req.frame_confirmations,
                payload={
                    "validation": {
                        "valid": validation.valid,
                        "message": validation.message,
                        "format": validation.barcode_format,
                    },
                    "client": req.payload,
                },
            )
        )
        self.db.commit()
        self.db.refresh(event)

        # Live admin feed + device liveness touch.
        trolley_id = req.trolley_id
        if trolley_id is None and req.shopping_session_id is not None:
            session = self.db.get(ShoppingSession, req.shopping_session_id)
            trolley_id = session.trolley_id if session else None
        if trolley_id is not None:
            trolley = self.db.get(Trolley, trolley_id)
            if trolley is not None:
                trolley.last_seen_at = datetime.now(timezone.utc)
                self.db.commit()
        ws_manager.emit_admin(
            "barcode_scanned",
            {
                "sessionId": str(event.shopping_session_id) if event.shopping_session_id else None,
                "trolleyId": str(trolley_id) if trolley_id else None,
                "barcode": event.barcode,
                "status": event.status,
                "productId": str(event.product_id) if event.product_id else None,
                "productName": product.product_name if product else None,
            },
        )
        return self._to_response(event, self._product_response(event.product_id))
