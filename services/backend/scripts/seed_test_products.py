"""Idempotent seed for the 10 synthetic EAN-13 barcode test products.

Run from services/backend:
    ./.venv/Scripts/python.exe scripts/seed_test_products.py
"""

import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.catalog import Category, Product
from app.models.inventory import Inventory
from app.models.store import Store
from test_barcode_products import CATEGORY_IDS, STORE_CODE, TEST_STORE_ID, TEST_PRODUCTS


def get_or_create_category(db, name: str) -> Category:
    category = db.scalar(select(Category).where(Category.name == name))
    if category is not None:
        return category
    category_id = CATEGORY_IDS[name]
    existing = db.get(Category, category_id)
    if existing is not None:
        return existing
    category = Category(id=category_id, name=name, sort_order=len(CATEGORY_IDS), status="ACTIVE")
    db.add(category)
    db.flush()
    return category


def get_store(db) -> Store:
    store = db.scalar(select(Store).where(Store.store_code == STORE_CODE))
    if store is not None:
        return store
    store = db.scalar(select(Store).limit(1))
    if store is not None:
        return store
    store = Store(id=TEST_STORE_ID, store_code="TEST-001", store_name="Barcode Test Store", status="ACTIVE")
    db.add(store)
    db.flush()
    return store


def upsert_inventory(db, store_id, product_id, quantity: int) -> None:
    inventory = db.scalar(
        select(Inventory).where(Inventory.store_id == store_id, Inventory.product_id == product_id)
    )
    if inventory is None:
        db.add(
            Inventory(
                store_id=store_id,
                product_id=product_id,
                available_quantity=quantity,
                reserved_quantity=0,
                reorder_level=1,
            )
        )
    else:
        inventory.available_quantity = quantity
        inventory.reserved_quantity = 0
        inventory.reorder_level = 1


def main() -> None:
    db = SessionLocal()
    try:
        store = get_store(db)
        for item in TEST_PRODUCTS:
            category = get_or_create_category(db, item["category"])
            product = db.scalar(select(Product).where(Product.sku == item["sku"]))
            if product is None:
                product = db.get(Product, item["id"])
            if product is None:
                product = Product(id=item["id"], sku=item["sku"])
                db.add(product)
            product.product_name = item["product_name"]
            product.barcode = item["barcode"]
            product.category_id = category.id
            product.brand = item["brand"]
            product.price = Decimal(item["price"])
            product.tags = item["tags"]
            product.status = "ACTIVE"
            db.flush()
            upsert_inventory(db, store.id, product.id, item["quantity"])
        db.commit()
        print(f"Seeded {len(TEST_PRODUCTS)} test products for store {store.store_code}")
        for item in TEST_PRODUCTS:
            print(f"{item['sku']}: {item['barcode']} {item['product_name']}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
