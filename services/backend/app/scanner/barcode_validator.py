"""Retail barcode validation for scan-event ingestion.

The browser decoder (ZXing) already performs multi-frame confirmation and
re-arm; this module validates the *decoded payload* before the backend looks
it up in PostgreSQL. Supported families match the Phase 04 contract:
EAN-13, EAN-8, UPC-A, UPC-E and Code 128.
"""

from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class BarcodeValidation:
    barcode: str
    barcode_format: str | None
    valid: bool
    message: str


_CODE128_RE = re.compile(r"^[\x20-\x7e]{4,48}$")
_FORMAT_ALIASES = {
    "EAN13": "EAN13",
    "EAN-13": "EAN13",
    "EAN8": "EAN8",
    "EAN-8": "EAN8",
    "UPCA": "UPCA",
    "UPC-A": "UPCA",
    "UPCE": "UPCE",
    "UPC-E": "UPCE",
    "CODE128": "CODE128",
    "CODE-128": "CODE128",
}


def _check_digit(body: str) -> int:
    """GS1/EAN/UPC check digit for the digits *before* the check digit."""
    total = 0
    for index, char in enumerate(reversed(body)):
        total += int(char) * (3 if index % 2 == 0 else 1)
    return (10 - (total % 10)) % 10


def _valid_numeric(code: str, data_len: int) -> bool:
    if len(code) != data_len + 1 or not code.isdigit():
        return False
    return _check_digit(code[:-1]) == int(code[-1])


def _valid_code128(code: str) -> bool:
    return bool(_CODE128_RE.fullmatch(code))


def validate_barcode(value: str, format_hint: str | None = None) -> BarcodeValidation:
    """Validate and normalize a decoded barcode payload.

    Returns a BarcodeValidation describing the detected/validated format.
    Invalid payloads are still returned (not raised) so the scan event can be
    persisted for auditing and duplicate analysis.
    """
    raw = (value or "").strip()
    if not raw:
        return BarcodeValidation("", None, False, "Barcode is empty")

    hint = _FORMAT_ALIASES.get((format_hint or "").strip().upper())
    digits = raw if raw.isdigit() else ""

    # Explicit format hints are authoritative when the payload matches them.
    if hint == "EAN13" or (hint is None and len(digits) == 13):
        ok = _valid_numeric(digits, 12)
        return BarcodeValidation(digits, "EAN13", ok, "Valid EAN-13" if ok else "Invalid EAN-13 check digit")
    if hint == "EAN8" or (hint is None and len(digits) == 8):
        ok = _valid_numeric(digits, 7)
        return BarcodeValidation(digits, "EAN8", ok, "Valid EAN-8" if ok else "Invalid EAN-8 check digit")
    if hint == "UPCA" or (hint is None and len(digits) == 12):
        ok = _valid_numeric(digits, 11)
        return BarcodeValidation(digits, "UPCA", ok, "Valid UPC-A" if ok else "Invalid UPC-A check digit")
    if hint == "UPCE":
        ok = len(digits) == 8 and digits.isdigit()
        return BarcodeValidation(digits, "UPCE", ok, "Valid UPC-E" if ok else "Invalid UPC-E payload")
    if hint == "CODE128":
        ok = _valid_code128(raw)
        return BarcodeValidation(raw, "CODE128", ok, "Valid Code 128" if ok else "Invalid Code 128 payload")

    # No usable numeric retail length — treat printable payloads as Code 128.
    if _valid_code128(raw):
        return BarcodeValidation(raw, "CODE128", True, "Valid Code 128")

    if digits:
        return BarcodeValidation(digits, None, False, "Unsupported numeric barcode length")
    return BarcodeValidation(raw, None, False, "Unsupported barcode format")
