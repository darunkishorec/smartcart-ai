"""Verify generated barcode PNGs with the real ZXing decoder and backend validation.

Run from services/backend:
    ./.venv/Scripts/python.exe scripts/verify_test_barcodes.py
"""

import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from PIL import Image
from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.catalog import Product
from app.scanner.barcode_validator import validate_barcode

ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = ROOT.parent.parent
ASSETS = ROOT / "test-assets"
Zxing_DIR = ASSETS / "zxing"
NODE_SCRIPT = Path(__file__).resolve().parent / "zxing_decode_pgm.js"


def export_pgms() -> None:
    Zxing_DIR.mkdir(parents=True, exist_ok=True)
    mapping = json.loads((ASSETS / "barcode_mapping.json").read_text(encoding="utf-8"))
    for item in mapping["products"]:
        png = ROOT / item["png"]
        ppm = Zxing_DIR / f"product_{item['index']:02d}.ppm"
        with Image.open(png) as img:
            img.convert("RGB").save(ppm, format="PPM")


def main() -> int:
    export_pgms()
    subprocess.run(["node", str(NODE_SCRIPT)], cwd=REPO_ROOT, check=True)

    raw = json.loads((ASSETS / "zxing_decode_raw.json").read_text(encoding="utf-8"))
    mapping = {item["index"]: item for item in json.loads((ASSETS / "barcode_mapping.json").read_text(encoding="utf-8"))["products"]}

    db = SessionLocal()
    results = []
    try:
        for entry in raw:
            item = mapping[entry["index"]]
            decoded = entry.get("decodedText")
            validation = validate_barcode(decoded or "", "EAN13")
            product = db.scalar(select(Product).where(Product.barcode == item["barcode"]))
            checks = {
                "decodedMatchesExpected": decoded == item["barcode"],
                "ean13Valid": validation.valid and validation.barcode_format == "EAN13",
                "productFound": product is not None,
                "productIdMatches": product is not None and str(product.id) == item["productId"],
                "productNameMatches": product is not None and product.product_name == item["productName"],
            }
            results.append(
                {
                    **{k: item[k] for k in ["index", "productId", "sku", "productName", "barcode"]},
                    "decodedText": decoded,
                    "zxingFormat": entry.get("format"),
                    "zxingError": entry.get("error"),
                    "validation": {"valid": validation.valid, "format": validation.barcode_format, "message": validation.message},
                    "checks": checks,
                    "passed": all(checks.values()),
                }
            )
    finally:
        db.close()

    passed = sum(1 for r in results if r["passed"])
    report = {"total": len(results), "passed": passed, "failed": len(results) - passed, "results": results}
    (ASSETS / "barcode_decode_results.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"ZXing decode verification: {passed}/{len(results)} passed")
    for r in results:
        print(f"{r['index']:02d} {r['barcode']} -> {r['decodedText']} {'PASS' if r['passed'] else 'FAIL'}")
    return 0 if passed == len(results) else 1


if __name__ == "__main__":
    raise SystemExit(main())
