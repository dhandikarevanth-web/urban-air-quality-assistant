"""Citizen pollution reports stored in SQLite, photos on disk."""
from __future__ import annotations

import io
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime, timezone

from PIL import Image, ImageOps

from .config import settings

CATEGORIES = {
    "vehicle_emissions": "Vehicle emissions",
    "garbage_burning": "Garbage burning",
    "industrial": "Industrial pollution",
    "construction_dust": "Construction dust",
}
MAX_PHOTO_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 30_000_000


def photo_dir():
    path = settings.data_dir / "uploads"
    path.mkdir(parents=True, exist_ok=True)
    return path


def _connect():
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(settings.data_dir / "reports.db", timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS reports(
        id TEXT PRIMARY KEY, category TEXT NOT NULL, description TEXT NOT NULL,
        address TEXT NOT NULL, lat REAL NOT NULL, lon REAL NOT NULL,
        photo TEXT, created_at TEXT NOT NULL)""")
    return db


def save_photo(raw: bytes) -> str:
    """Validate and re-encode as JPEG. Re-encoding drops EXIF data, including GPS."""
    if len(raw) > MAX_PHOTO_BYTES:
        raise ValueError("Photo must be 5 MB or smaller.")
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.format not in ("JPEG", "PNG", "WEBP"):
                raise ValueError("Use a JPEG, PNG or WebP photo.")
            if image.width * image.height > MAX_PIXELS:
                raise ValueError("Photo dimensions are too large.")
            clean = ImageOps.exif_transpose(image).convert("RGB")
            clean.thumbnail((1600, 1600))
            name = f"{uuid.uuid4().hex}.jpg"
            clean.save(photo_dir() / name, "JPEG", quality=82)
            return name
    except (OSError, Image.DecompressionBombError) as exc:
        raise ValueError("That file is not a readable image.") from exc


def _row(row) -> dict:
    item = dict(row)
    item["category_label"] = CATEGORIES.get(item["category"], item["category"])
    item["photo_url"] = f"/uploads/{item.pop('photo')}" if item["photo"] else None
    item.pop("photo", None)
    item["status"] = "Unverified citizen report"
    return item


def create(category: str, description: str, address: str, lat: float, lon: float, photo: bytes | None) -> dict:
    if category not in CATEGORIES:
        raise ValueError("Choose a valid pollution type.")
    description, address = description.strip(), address.strip()
    if not 10 <= len(description) <= 1000:
        raise ValueError("Description must be 10 to 1000 characters.")
    if len(address) > 200:
        raise ValueError("Location description is too long.")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("Invalid coordinates.")
    filename = save_photo(photo) if photo else None
    values = (uuid.uuid4().hex, category, description, address, lat, lon, filename,
              datetime.now(timezone.utc).isoformat())
    with closing(_connect()) as db, db:
        db.execute("INSERT INTO reports VALUES (?,?,?,?,?,?,?,?)", values)
        return _row(db.execute("SELECT * FROM reports WHERE id=?", (values[0],)).fetchone())


def recent(limit: int = 100) -> list:
    with closing(_connect()) as db:
        rows = db.execute("SELECT * FROM reports ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    return [_row(r) for r in rows]


def delete(report_id: str) -> bool:
    with closing(_connect()) as db, db:
        row = db.execute("SELECT photo FROM reports WHERE id=?", (report_id,)).fetchone()
        if not row:
            return False
        db.execute("DELETE FROM reports WHERE id=?", (report_id,))
    if row["photo"]:
        (photo_dir() / row["photo"]).unlink(missing_ok=True)
    return True
