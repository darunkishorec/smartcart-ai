# SmartCart AI Barcode Test Report

## Scope

- 10 synthetic grocery products seeded into PostgreSQL.
- Valid EAN-13 barcodes generated in the GS1 restricted-circulation prefix `20` range with correct check digits.
- Printable A4 PDF, individual PNG/SVG barcode images and `barcode_mapping.json` generated.
- Automated decoding verified with the same ZXing decoder library used by the customer app (`@zxing/library`) via a Node harness.
- Backend scan events, product resolution, cart addition, duplicate prevention, unknown-barcode rejection and checkout billing verified through the real FastAPI endpoints.

Physical webcam testing was **not** performed in this run. The automated tests decode the generated barcode images; they do not prove camera focus/lighting behavior.

## Generated files

- PDF: `services/backend/test-assets/smartcart_test_barcodes.pdf`
- Images: `services/backend/test-assets/barcodes/product_01.png` … `product_10.png` and `.svg`
- Mapping: `services/backend/test-assets/barcode_mapping.json`
- Decode results: `services/backend/test-assets/barcode_decode_results.json`
- Scan/cart results: `services/backend/test-assets/scan_cart_results.json`

## Test products and barcodes

| # | SKU | Product | Category | Price | Barcode |
|---:|---|---|---|---:|---|
| 1 | TEST-EAN-01 | Aashirvaad Atta 1kg | Grocery | ₹65.00 | `2000000000015` |
| 2 | TEST-EAN-02 | Tata Salt 1kg | Grocery | ₹28.00 | `2000000000022` |
| 3 | TEST-EAN-03 | Parle-G Biscuits | Snacks | ₹10.00 | `2000000000039` |
| 4 | TEST-EAN-04 | Maggi Noodles | Instant Food | ₹14.00 | `2000000000046` |
| 5 | TEST-EAN-05 | Amul Milk 500ml | Dairy | ₹32.00 | `2000000000053` |
| 6 | TEST-EAN-06 | Coca-Cola 750ml | Beverages | ₹40.00 | `2000000000060` |
| 7 | TEST-EAN-07 | Sunflower Oil 1L | Cooking Oil | ₹145.00 | `2000000000077` |
| 8 | TEST-EAN-08 | Good Day Biscuits | Snacks | ₹30.00 | `2000000000084` |
| 9 | TEST-EAN-09 | Toor Dal 1kg | Pulses | ₹120.00 | `2000000000091` |
| 10 | TEST-EAN-10 | Colgate Toothpaste | Personal Care | ₹55.00 | `2000000000107` |

Unknown test barcode used for rejection: `2099999999998`.

## Database seeding

Script: `services/backend/scripts/seed_test_products.py`

Result: `Seeded 10 test products for store FM-001`

- Products are idempotent by SKU (`TEST-EAN-01` … `TEST-EAN-10`).
- Barcodes are unique and active.
- Inventory was upserted for store `FM-001` with sufficient test stock.
- Existing products were not deleted or modified.

## Barcode validation and decoding

- Backend validator: `app/scanner/barcode_validator.py` → all 10 decoded values are valid EAN-13.
- Automated image decoding: `scripts/verify_test_barcodes.py` → **10/10 passed**.
- Decoder used: `@zxing/library` `MultiFormatReader` through `scripts/zxing_decode_pgm.js`.
- Each PNG decoded to the exact expected barcode, matched the DB product id/name and passed EAN-13 checksum validation.

Note: `zxing-cpp` was attempted for Python-side decoding but its DLL was blocked by Windows Application Control policy, so the verification harness uses the frontend's ZXing JS library instead.

## API and cart integration

Script: `scripts/verify_scan_cart.py`

Result: **passed = true**

Checks:

- `unknownRejected`: true — `2099999999998` returned `UNKNOWN_PRODUCT` with no product payload.
- `unknownDidNotMutateCart`: true — cart item count unchanged after unknown scan.
- `cartItemCount`: true — expected 11 units.
- `cartSubtotal`: true — expected `604.00`.
- `checkoutTotal`: true — order total `604.00`.

Scenario coverage:

1. Product 1 scanned → `PRODUCT_FOUND`, product id/name matched, added to cart.
2. Same `eventId` resubmitted → `duplicate: true`, no second scan event effect.
3. Product 1 barcode re-shown with a new `eventId` after re-arm → added again; quantity became 2.
4. Products 2–10 scanned independently → each resolved and added.
5. Unknown valid EAN-13 → `UNKNOWN_PRODUCT`, no cart mutation.
6. Cart subtotal and checkout order total matched backend-calculated billing (`604.00`).

## How to run

Backend:

```bash
cd services/backend
./.venv/Scripts/python.exe scripts/seed_dev.py
./.venv/Scripts/python.exe scripts/seed_test_products.py
./.venv/Scripts/python.exe scripts/generate_test_barcodes.py
./.venv/Scripts/python.exe scripts/verify_test_barcodes.py
./.venv/Scripts/python.exe scripts/verify_scan_cart.py
uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
npm install
$env:VITE_API_URL="http://localhost:8000/api/v1"   # PowerShell
npm run dev:customer
```

Open `http://localhost:5173`, start shopping, open **Scan Products**, and start the camera.

## Physical webcam instructions

1. Print `services/backend/test-assets/smartcart_test_barcodes.pdf` at 100% scale on white paper.
2. Ensure even lighting and hold each barcode flat inside the viewfinder.
3. Start the camera once; do not press Scan/Add.
4. Expected behavior: ZXing detects the barcode, `ScanArbiter` confirms it, `scanner.service.ts` posts `/scanner/events`, the backend returns `PRODUCT_FOUND`, the product is added to the cart, and cart/bill totals update.
5. Keep a barcode in view → it should not repeatedly add. Remove it for ~1 second, then show it again → one more unit should be added.

## Known limitations

- Automated decoding used generated PNG images, not a physical camera sensor.
- Camera performance depends on lighting, focus, print quality and screen/glare conditions.
- WebSocket cart/bill updates are implemented; the verification script exercised HTTP cart/checkout endpoints directly.
