"""Idempotent development seed for the SmartCart AI backend.

Run from services/backend:
    ./.venv/Scripts/python.exe scripts/seed_dev.py
"""

import sys
import uuid
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models.catalog import Category, Product
from app.models.inventory import Inventory
from app.models.store import Store, Trolley
from app.models.user import Role, User

STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000001")

CATEGORIES = [
    ("20000000-0000-0000-0000-000000000001", "Dairy", "Milk, cheese, eggs", "milk", 1),
    ("20000000-0000-0000-0000-000000000002", "Bakery", "Bread and pastries", "croissant", 2),
    ("20000000-0000-0000-0000-000000000003", "Produce", "Fresh fruits and vegetables", "apple", 3),
    ("20000000-0000-0000-0000-000000000004", "Beverages", "Drinks and juices", "cup-soda", 4),
    ("20000000-0000-0000-0000-000000000005", "Snacks", "Chips, biscuits, confectionery", "cookie", 5),
    ("20000000-0000-0000-0000-000000000006", "Staples", "Rice, atta, essentials", "wheat", 6),
    ("20000000-0000-0000-0000-000000000007", "Frozen", "Frozen foods", "snowflake", 7),
    ("20000000-0000-0000-0000-000000000008", "Personal Care", "Hygiene and care", "sparkles", 8),
]

PRODUCTS = [
    {
        "id": "30000000-0000-0000-0000-000000000001",
        "product_name": "Amul Taaza Toned Milk 1L",
        "sku": "DRY-001",
        "barcode": "8901001100015",
        "category": CATEGORIES[0][0],
        "brand": "Amul",
        "price": "68.00",
        "tags": ["vegetarian", "dairy"],
        "calories": "120.00",
        "protein": "3.20",
        "carbohydrates": "4.80",
        "sugar": "4.80",
        "fat": "3.30",
        "serving_size": "250 ml",
        "quantity": 40,
    },
    {
        "id": "30000000-0000-0000-0000-000000000002",
        "product_name": "Fresh Chicken Eggs (12)",
        "sku": "DRY-003",
        "barcode": "8901001100039",
        "category": CATEGORIES[0][0],
        "brand": "Keggs",
        "price": "84.00",
        "tags": ["eggs", "high-protein"],
        "calories": "840.00",
        "protein": "72.00",
        "carbohydrates": "3.60",
        "sugar": "3.60",
        "fat": "60.00",
        "serving_size": "12 eggs",
        "quantity": 30,
    },
    {
        "id": "30000000-0000-0000-0000-000000000003",
        "product_name": "Greek Yogurt Plain 400g",
        "sku": "DRY-004",
        "barcode": "8901001100046",
        "category": CATEGORIES[0][0],
        "brand": "Epigamia",
        "price": "145.00",
        "tags": ["high-protein", "low-sugar", "vegetarian"],
        "calories": "590.00",
        "protein": "55.00",
        "carbohydrates": "30.00",
        "sugar": "18.00",
        "fat": "24.00",
        "serving_size": "400 g",
        "quantity": 15,
    },
    {
        "id": "30000000-0000-0000-0000-000000000004",
        "product_name": "Whole Wheat Bread",
        "sku": "BAK-001",
        "barcode": "8901001200019",
        "category": CATEGORIES[1][0],
        "brand": "Modern",
        "price": "45.00",
        "tags": ["vegetarian", "whole-grain"],
        "calories": "265.00",
        "protein": "13.00",
        "carbohydrates": "49.00",
        "sugar": "6.00",
        "fat": "3.20",
        "serving_size": "400 g",
        "quantity": 18,
    },
    {
        "id": "30000000-0000-0000-0000-000000000005",
        "product_name": "Butter Croissant",
        "sku": "BAK-002",
        "barcode": "8901001200026",
        "category": CATEGORIES[1][0],
        "brand": None,
        "price": "55.00",
        "tags": ["vegetarian", "bakery"],
        "calories": "406.00",
        "protein": "8.20",
        "carbohydrates": "45.00",
        "sugar": "11.00",
        "fat": "21.00",
        "serving_size": "1 piece",
        "quantity": 12,
    },
    {
        "id": "30000000-0000-0000-0000-000000000006",
        "product_name": "Shine Muscat Grapes 500g",
        "sku": "PRO-001",
        "barcode": "8901001300012",
        "category": CATEGORIES[2][0],
        "brand": "Zespri",
        "price": "249.00",
        "tags": ["premium", "vitamins", "produce"],
        "quantity": 8,
    },
    {
        "id": "30000000-0000-0000-0000-000000000007",
        "product_name": "Hass Avocado",
        "sku": "PRO-002",
        "barcode": "8901001300029",
        "category": CATEGORIES[2][0],
        "brand": "Zespri",
        "price": "189.00",
        "tags": ["healthy-fats", "vegan", "produce"],
        "calories": "160.00",
        "protein": "2.00",
        "carbohydrates": "8.50",
        "sugar": "0.70",
        "fat": "14.70",
        "serving_size": "1 avocado",
        "quantity": 14,
    },
    {
        "id": "30000000-0000-0000-0000-000000000008",
        "product_name": "Baby Spinach 200g",
        "sku": "PRO-003",
        "barcode": "8901001300036",
        "category": CATEGORIES[2][0],
        "brand": None,
        "price": "89.00",
        "tags": ["vegan", "low-calorie", "produce"],
        "calories": "46.00",
        "protein": "4.30",
        "carbohydrates": "3.60",
        "sugar": "0.40",
        "fat": "0.90",
        "serving_size": "200 g",
        "quantity": 22,
    },
    {
        "id": "30000000-0000-0000-0000-000000000009",
        "product_name": "Coca-Cola 750ml",
        "sku": "BEV-001",
        "barcode": "8901001400016",
        "category": CATEGORIES[3][0],
        "brand": "Coca-Cola",
        "price": "45.00",
        "tags": ["cold-drink", "beverages"],
        "calories": "390.00",
        "protein": "0.00",
        "carbohydrates": "105.00",
        "sugar": "105.00",
        "fat": "0.00",
        "serving_size": "750 ml",
        "quantity": 48,
    },
    {
        "id": "30000000-0000-0000-0000-000000000010",
        "product_name": "Mineral Water 1L",
        "sku": "BEV-003",
        "barcode": "8901001400030",
        "category": CATEGORIES[3][0],
        "brand": "Kinley",
        "price": "20.00",
        "tags": ["zero-calorie", "budget", "beverages"],
        "calories": "0.00",
        "protein": "0.00",
        "carbohydrates": "0.00",
        "sugar": "0.00",
        "fat": "0.00",
        "serving_size": "1 L",
        "quantity": 80,
    },
    {
        "id": "30000000-0000-0000-0000-000000000011",
        "product_name": "Classic Potato Chips 150g",
        "sku": "SNK-001",
        "barcode": "8901001500010",
        "category": CATEGORIES[4][0],
        "brand": "Lay's",
        "price": "40.00",
        "tags": ["vegetarian", "snacks"],
        "calories": "800.00",
        "protein": "8.00",
        "carbohydrates": "72.00",
        "sugar": "4.00",
        "fat": "48.00",
        "serving_size": "150 g",
        "quantity": 40,
    },
    {
        "id": "30000000-0000-0000-0000-000000000012",
        "product_name": "Roasted Almonds 200g",
        "sku": "SNK-003",
        "barcode": "8901001500034",
        "category": CATEGORIES[4][0],
        "brand": "Happilo",
        "price": "520.00",
        "tags": ["high-protein", "healthy-fats", "vegan", "premium"],
        "calories": "1160.00",
        "protein": "42.00",
        "carbohydrates": "22.00",
        "sugar": "4.00",
        "fat": "100.00",
        "serving_size": "200 g",
        "quantity": 12,
    },
    {
        "id": "30000000-0000-0000-0000-000000000013",
        "product_name": "Basmati Rice 1kg",
        "sku": "STP-001",
        "barcode": "8901001600013",
        "category": CATEGORIES[5][0],
        "brand": "India Gate",
        "price": "145.00",
        "tags": ["vegan", "gluten-free", "staple"],
        "calories": "3600.00",
        "protein": "72.00",
        "carbohydrates": "780.00",
        "sugar": "0.00",
        "fat": "6.00",
        "serving_size": "1 kg",
        "quantity": 28,
    },
    {
        "id": "30000000-0000-0000-0000-000000000014",
        "product_name": "Vanilla Ice Cream 500ml",
        "sku": "FRZ-001",
        "barcode": "8901001700017",
        "category": CATEGORIES[6][0],
        "brand": "Vadilal",
        "price": "210.00",
        "tags": ["vegetarian", "indulgent", "frozen"],
        "calories": "1300.00",
        "protein": "25.00",
        "carbohydrates": "150.00",
        "sugar": "120.00",
        "fat": "65.00",
        "serving_size": "500 ml",
        "quantity": 15,
    },
    {
        "id": "30000000-0000-0000-0000-000000000015",
        "product_name": "Herbal Shampoo 340ml",
        "sku": "PCC-001",
        "barcode": "8901001800011",
        "category": CATEGORIES[7][0],
        "brand": "Vatika",
        "price": "289.00",
        "tags": ["personal-care"],
        "quantity": 30,
    },
]

TROLLEYS = [
    ("50000000-0000-0000-0000-000000000001", "A-101", "AVAILABLE"),
    ("50000000-0000-0000-0000-000000000002", "A-102", "AVAILABLE"),
    ("50000000-0000-0000-0000-000000000003", "B-201", "MAINTENANCE"),
]

USERS = [
    {
        "id": "60000000-0000-0000-0000-000000000001",
        "name": "Store Admin",
        "email": "admin@smartcart.demo",
        "password": "demo1234",
        "phone": "+10000000001",
        "role_id": "00000000-0000-0000-0000-000000000001",
    },
    {
        "id": "60000000-0000-0000-0000-000000000002",
        "name": "Demo Customer",
        "email": "customer@smartcart.demo",
        "password": "demo1234",
        "phone": "+10000000002",
        "role_id": "00000000-0000-0000-0000-000000000003",
    },
]


def main() -> None:
    db = SessionLocal()
    try:
        for role_id, name in [
            ("00000000-0000-0000-0000-000000000001", "ADMIN"),
            ("00000000-0000-0000-0000-000000000002", "STAFF"),
            ("00000000-0000-0000-0000-000000000003", "CUSTOMER"),
        ]:
            role_uuid = uuid.UUID(role_id)
            if db.get(Role, role_uuid) is None:
                db.add(Role(id=role_uuid, name=name))
        db.flush()

        for user_data in USERS:
            user_uuid = uuid.UUID(user_data["id"])
            email = user_data["email"]
            if db.scalar(select(User).where(User.email == email)) is None:
                role = db.get(Role, uuid.UUID(user_data["role_id"]))
                db.add(
                    User(
                        id=user_uuid,
                        name=user_data["name"],
                        email=email,
                        password_hash=hash_password(user_data["password"]),
                        phone=user_data["phone"],
                        account_status="ACTIVE",
                        roles=[role] if role else [],
                    )
                )

        if db.get(Store, STORE_ID) is None:
            db.add(
                Store(
                    id=STORE_ID,
                    store_code="FM-001",
                    store_name="FreshMart Downtown",
                    address="12 Market Street, Springfield",
                    status="ACTIVE",
                )
            )

        category_ids: dict[str, uuid.UUID] = {}
        for category_id, name, description, icon, sort_order in CATEGORIES:
            category_uuid = uuid.UUID(category_id)
            category_ids[category_id] = category_uuid
            if db.get(Category, category_uuid) is None:
                db.add(
                    Category(
                        id=category_uuid,
                        name=name,
                        description=description,
                        icon=icon,
                        sort_order=sort_order,
                        status="ACTIVE",
                    )
                )

        for item in PRODUCTS:
            product_uuid = uuid.UUID(item["id"])
            category_uuid = uuid.UUID(item["category"])
            if db.get(Product, product_uuid) is None:
                db.add(
                    Product(
                        id=product_uuid,
                        product_name=item["product_name"],
                        sku=item["sku"],
                        barcode=item["barcode"],
                        category_id=category_uuid,
                        brand=item.get("brand"),
                        price=Decimal(item["price"]),
                        calories=Decimal(item["calories"]) if item.get("calories") else None,
                        protein=Decimal(item["protein"]) if item.get("protein") else None,
                        carbohydrates=Decimal(item["carbohydrates"]) if item.get("carbohydrates") else None,
                        sugar=Decimal(item["sugar"]) if item.get("sugar") else None,
                        fat=Decimal(item["fat"]) if item.get("fat") else None,
                        serving_size=item.get("serving_size"),
                        tags=item.get("tags", []),
                        status="ACTIVE",
                    )
                )

            existing_inventory = db.scalar(
                select(Inventory).where(
                    Inventory.store_id == STORE_ID,
                    Inventory.product_id == product_uuid,
                )
            )
            if existing_inventory is None:
                db.add(
                    Inventory(
                        store_id=STORE_ID,
                        product_id=product_uuid,
                        available_quantity=item["quantity"],
                        reserved_quantity=0,
                        reorder_level=5,
                    )
                )

        for trolley_id, code, status in TROLLEYS:
            trolley_uuid = uuid.UUID(trolley_id)
            exists = db.scalar(
                select(Trolley).where(Trolley.store_id == STORE_ID, Trolley.trolley_code == code)
            )
            if exists is None:
                db.add(Trolley(id=trolley_uuid, trolley_code=code, store_id=STORE_ID, status=status))

        db.commit()
        print("Seed complete: roles, users, store, categories, products, inventory, trolleys")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
