from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.auth import router as auth_router
from app.api.v1.categories import router as categories_router
from app.api.v1.health import router as health_router
from app.api.v1.invoices import router as invoices_router
from app.api.v1.payments import router as payments_router
from app.api.v1.products import router as products_router
from app.api.v1.scanner import router as scanner_router
from app.api.v1.sessions import cart_router, router as sessions_router
from app.api.v1.stores import router as stores_router
from app.api.v1.users import router as users_router
from app.api.v1.ws import router as ws_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(categories_router)
api_router.include_router(products_router)
api_router.include_router(scanner_router)
api_router.include_router(stores_router)
api_router.include_router(users_router)
api_router.include_router(admin_router)
api_router.include_router(sessions_router)
api_router.include_router(cart_router)
api_router.include_router(payments_router)
api_router.include_router(invoices_router)
api_router.include_router(ws_router)
