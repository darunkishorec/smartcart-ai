"""Generate printable EAN-13 test barcode assets for the 10 synthetic products.

Run from services/backend:
    ./.venv/Scripts/python.exe scripts/generate_test_barcodes.py
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import barcode
from barcode.writer import ImageWriter, SVGWriter
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from test_barcode_products import TEST_PRODUCTS, UNKNOWN_EAN13

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test-assets"
BARCODE_DIR = OUT / "barcodes"

IMAGE_OPTIONS = {
    "module_width": 0.9,
    "module_height": 28,
    "quiet_zone": 14,
    "write_text": True,
    "text_distance": 8,
    "font_size": 18,
}
SVG_OPTIONS = {
    "module_width": 0.4,
    "module_height": 18,
    "quiet_zone": 10,
    "write_text": True,
    "text_distance": 6,
    "font_size": 14,
}


def scaled_size(path: Path, max_w: float, max_h: float) -> tuple[float, float]:
    with Image.open(path) as img:
        w, h = img.size
    scale = min(max_w / w, max_h / h)
    return w * scale, h * scale


def main() -> None:
    BARCODE_DIR.mkdir(parents=True, exist_ok=True)
    ean13 = barcode.get_barcode_class("ean13")
    mapping = []

    for index, item in enumerate(TEST_PRODUCTS, start=1):
        code = item["barcode"]
        png_path = BARCODE_DIR / f"product_{index:02d}.png"
        svg_path = BARCODE_DIR / f"product_{index:02d}.svg"

        ean13(code, writer=ImageWriter()).save(str(png_path.with_suffix("")), options=IMAGE_OPTIONS)
        ean13(code, writer=SVGWriter()).save(str(svg_path.with_suffix("")), options=SVG_OPTIONS)

        mapping.append(
            {
                "index": index,
                "productId": item["id"],
                "sku": item["sku"],
                "productName": item["product_name"],
                "category": item["category"],
                "brand": item["brand"],
                "price": item["price"],
                "barcode": code,
                "ean13Body": item["ean13_body"],
                "png": str(png_path.relative_to(ROOT)).replace("\\", "/"),
                "svg": str(svg_path.relative_to(ROOT)).replace("\\", "/"),
            }
        )

    mapping_path = OUT / "barcode_mapping.json"
    mapping_path.write_text(json.dumps({"products": mapping, "unknownBarcode": UNKNOWN_EAN13}, indent=2), encoding="utf-8")

    page_w, page_h = A4
    margin = 36
    cols, rows = 2, 5
    gap_x, gap_y = 12, 10
    card_w = (page_w - margin * 2 - gap_x * (cols - 1)) / cols
    card_h = (page_h - margin * 2 - gap_y * (rows - 1)) / rows

    pdf = canvas.Canvas(str(OUT / "smartcart_test_barcodes.pdf"), pagesize=A4)
    pdf.setTitle("SmartCart AI Test Barcodes")
    pdf.setAuthor("SmartCart AI")

    for index, item in enumerate(TEST_PRODUCTS):
        col = index % cols
        row = index // cols
        x = margin + col * (card_w + gap_x)
        y = page_h - margin - (row + 1) * card_h - row * gap_y
        png_path = BARCODE_DIR / f"product_{index + 1:02d}.png"

        pdf.setFillColorRGB(1, 1, 1)
        pdf.rect(x, y, card_w, card_h, fill=1, stroke=0)
        pdf.setStrokeColorRGB(0.75, 0.75, 0.75)
        pdf.setLineWidth(0.5)
        pdf.rect(x, y, card_w, card_h, fill=0, stroke=1)

        pdf.setFillColorRGB(0, 0, 0)
        pdf.setFont("Helvetica-Bold", 10)
        pdf.drawString(x + 10, y + card_h - 18, f"{index + 1:02d}. {item['product_name']}")
        pdf.setFont("Helvetica", 8)
        pdf.drawString(x + 10, y + card_h - 30, f"{item['category']} · {item['brand']} · ₹{item['price']}")

        img_w, img_h = scaled_size(png_path, card_w - 24, card_h - 78)
        img_x = x + (card_w - img_w) / 2
        img_y = y + 30 + (card_h - 78 - img_h) / 2
        pdf.drawImage(ImageReader(str(png_path)), img_x, img_y, width=img_w, height=img_h)

        pdf.setFont("Helvetica", 9)
        pdf.drawCentredString(x + card_w / 2, y + 14, item["barcode"])

    pdf.save()
    print(f"Generated {len(mapping)} barcode cards")
    print(f"PDF: {OUT / 'smartcart_test_barcodes.pdf'}")
    print(f"Mapping: {mapping_path}")


if __name__ == "__main__":
    main()
