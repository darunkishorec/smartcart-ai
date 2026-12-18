"""Shared synthetic test-product data for barcode generation and DB seeding.

These are in-store test records only. Barcodes use the GS1 restricted
circulation prefix 20 with valid EAN-13 check digits.
"""

from __future__ import annotations

import uuid
from decimal import Decimal

STORE_CODE = "FM-001"
TEST_STORE_ID = uuid.UUID("10000000-0000-0000-0000-000000000002")

CATEGORY_IDS = {
    "Grocery": uuid.UUID("70000000-0000-0000-0000-000000000001"),
    "Snacks": uuid.UUID("70000000-0000-0000-0000-000000000002"),
    "Instant Food": uuid.UUID("70000000-0000-0000-0000-000000000003"),
    "Dairy": uuid.UUID("70000000-0000-0000-0000-000000000004"),
    "Beverages": uuid.UUID("70000000-0000-0000-0000-000000000005"),
    "Cooking Oil": uuid.UUID("70000000-0000-0000-0000-000000000006"),
    "Pulses": uuid.UUID("70000000-0000-0000-0000-000000000007"),
    "Personal Care": uuid.UUID("70000000-0000-0000-0000-000000000008"),
}


def ean13_check_digit(body: str) -> int:
    total = 0
    for index, char in enumerate(reversed(body)):
        total += int(char) * (3 if index % 2 == 0 else 1)
    return (10 - (total % 10)) % 10


def make_ean13(body: str) -> str:
    if len(body) != 12 or not body.isdigit():
        raise ValueError("EAN-13 body must be 12 digits")
    return body + str(ean13_check_digit(body))


_BODIES = [f"20{i:010d}" for i in range(1, 11)]
_PRODUCT_IDS = [uuid.UUID(f"71000000-0000-0000-0000-{i:012d}") for i in range(1, 11)]

_RAW_PRODUCTS = [
    ("Aashirvaad Atta 1kg", "Grocery", "Aashirvaad", "65.00", 25),
    ("Tata Salt 1kg", "Grocery", "Tata", "28.00", 30),
    ("Parle-G Biscuits", "Snacks", "Parle", "10.00", 40),
    ("Maggi Noodles", "Instant Food", "Nestle", "14.00", 35),
    ("Amul Milk 500ml", "Dairy", "Amul", "32.00", 30),
    ("Coca-Cola 750ml", "Beverages", "Coca-Cola", "40.00", 40),
    ("Sunflower Oil 1L", "Cooking Oil", "Fortune", "145.00", 20),
    ("Good Day Biscuits", "Snacks", "Britannia", "30.00", 30),
    ("Toor Dal 1kg", "Pulses", "Tata", "120.00", 25),
    ("Colgate Toothpaste", "Personal Care", "Colgate", "55.00", 30),
]

TEST_PRODUCTS = [
    {
        "id": str(_PRODUCT_IDS[index]),
        "product_name": name,
        "sku": f"TEST-EAN-{index + 1:02d}",
        "barcode": make_ean13(body),
        "ean13_body": body,
        "category": category,
        "brand": brand,
        "price": price,
        "quantity": quantity,
        "tags": ["test-product", "ean13-test", category.lower().replace(" ", "-")],
    }
    for index, (body, (name, category, brand, price, quantity)) in enumerate(zip(_BODIES, _RAW_PRODUCTS))
]

UNKNOWN_EAN13_BODY = "209999999999"
UNKNOWN_EAN13 = make_ean13(UNKNOWN_EAN13_BODY)
