import os
import uuid
from decimal import Decimal

# Point the app at the dedicated test database before any app module is imported.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://smartcart:smartcart@localhost:5433/smartcart_test",
)

from sqlalchemy import delete, select

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.catalog import Category, Product
from app.models.invoice import Invoice
from app.models.order import Order, OrderItem
from app.models.payment import PaymentSession
from app.models.scan import ScanEvent
from app.models.shopping import CartItem, ShoppingCart, ShoppingSession
from app.models.transaction import PaymentTransaction
from app.models.inventory import Inventory
from app.models.store import Store
from app.models.user import Role, User

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")
CATEGORY_ID = uuid.UUID("20000000-0000-0000-0000-000000000001")
PRODUCT_ID = uuid.UUID("30000000-0000-0000-0000-000000000001")


def _seed_test_data() -> None:
    db = SessionLocal()
    try:
        db.execute(delete(ScanEvent))
        # Clear payment/order/session rows (FK-safe order) so reruns are isolated.
        for model in (
            PaymentTransaction,
            Invoice,
            PaymentSession,
            OrderItem,
            Order,
            CartItem,
            ShoppingCart,
            ShoppingSession,
        ):
            db.execute(delete(model))
        roles = {
            "ADMIN": uuid.UUID("00000000-0000-0000-0000-000000000001"),
            "STAFF": uuid.UUID("00000000-0000-0000-0000-000000000002"),
            "CUSTOMER": uuid.UUID("00000000-0000-0000-0000-000000000003"),
        }
        for name, role_id in roles.items():
            if db.get(Role, role_id) is None:
                db.add(Role(id=role_id, name=name))
        db.flush()

        users = [
            (uuid.UUID("60000000-0000-0000-0000-000000000001"), "Admin User", "admin@example.com", "ADMIN"),
            (uuid.UUID("60000000-0000-0000-0000-000000000002"), "Customer User", "customer@example.com", "CUSTOMER"),
        ]
        for user_id, name, email, role_name in users:
            existing = db.get(User, user_id)
            if existing is not None:
                db.delete(existing)
            db.flush()
            if db.scalar(select(User).where(User.email == email)) is None:
                db.add(
                    User(
                        id=user_id,
                        name=name,
                        email=email,
                        password_hash=hash_password("test-password"),
                        account_status="ACTIVE",
                        roles=[db.get(Role, roles[role_name])],
                    )
                )

        if db.get(Store, STORE_ID) is None:
            db.add(Store(id=STORE_ID, store_code="TEST-001", store_name="Test Store", status="ACTIVE"))
        if db.get(Category, CATEGORY_ID) is None:
            db.add(Category(id=CATEGORY_ID, name="Test Category", sort_order=1, status="ACTIVE"))
        if db.get(Product, PRODUCT_ID) is None:
            db.add(
                Product(
                    id=PRODUCT_ID,
                    product_name="Test Milk 1L",
                    sku="TEST-001",
                    barcode="8900000000012",
                    category_id=CATEGORY_ID,
                    brand="TestBrand",
                    price=Decimal("68.00"),
                    protein=Decimal("3.20"),
                    status="ACTIVE",
                    tags=["test", "dairy"],
                )
            )
        product = db.get(Product, PRODUCT_ID)
        if product is not None and product.barcode != "8900000000012":
            product.barcode = "8900000000012"
        exists = db.scalar(
            select(Inventory).where(Inventory.store_id == STORE_ID, Inventory.product_id == PRODUCT_ID)
        )
        if exists is None:
            db.add(
                Inventory(
                    store_id=STORE_ID,
                    product_id=PRODUCT_ID,
                    available_quantity=10,
                    reserved_quantity=0,
                    reorder_level=2,
                )
            )
        db.commit()
    finally:
        db.close()


Base.metadata.create_all(engine)
_seed_test_data()
