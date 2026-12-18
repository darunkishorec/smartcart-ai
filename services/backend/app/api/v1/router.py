from fastapi import APIRouter

from app.api.v1.admin import router as admin_router
from app.api.v1.ai import router as ai_router
from app.api.v1.auth import router as auth_router
from app.api.v1.categories import router as categories_router
from app.api.v1.devices import router as devices_router
from app.api.v1.health import router as health_router
from app.api.v1.products import router as products_router
from app.api.v1.realtime import router as realtime_router
from app.api.v1.scanner import router as scanner_router
from app.api.v1.shopping import router as shopping_router
from app.api.v1.stores import router as stores_router
from app.api.v1.trolleys import router as trolleys_router
from app.api.v1.users import router as users_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(ai_router)
api_router.include_router(auth_router)
api_router.include_router(categories_router)
api_router.include_router(devices_router)
api_router.include_router(products_router)
api_router.include_router(scanner_router)
api_router.include_router(shopping_router)
api_router.include_router(realtime_router)
api_router.include_router(stores_router)
api_router.include_router(trolleys_router)
api_router.include_router(users_router)
api_router.include_router(admin_router)
