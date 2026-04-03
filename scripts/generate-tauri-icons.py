#!/usr/bin/env python3

"""Generate Tauri desktop icons from the same SVG sources used by the web app."""

from __future__ import annotations

import shutil
from pathlib import Path

import gi
from PIL import Image

gi.require_version("GdkPixbuf", "2.0")
from gi.repository import GdkPixbuf


ROOT = Path(__file__).resolve().parent.parent
WEB_ICON = ROOT / "public" / "icons" / "noir-guard-icon.svg"
WEB_MASKABLE_ICON = ROOT / "public" / "icons" / "noir-guard-maskable.svg"
TAURI_ICON_DIR = ROOT / "src-tauri" / "icons"

PNG_SIZES = (32, 128, 256, 512)


def render_svg_to_png(svg_path: Path, output_path: Path, size: int) -> None:
    """Render an SVG source file to a square PNG using the system SVG loader."""
    loader = GdkPixbuf.PixbufLoader.new_with_type("svg")
    loader.set_size(size, size)
    loader.write(svg_path.read_bytes())
    loader.close()
    pixbuf = loader.get_pixbuf()
    if pixbuf is None:
        raise RuntimeError(f"Unable to rasterize {svg_path}")
    pixbuf.savev(str(output_path), "png", [], [])


def main() -> None:
    TAURI_ICON_DIR.mkdir(parents=True, exist_ok=True)

    shutil.copy2(WEB_ICON, TAURI_ICON_DIR / "icon.svg")
    shutil.copy2(WEB_MASKABLE_ICON, TAURI_ICON_DIR / "icon-maskable.svg")

    for size in PNG_SIZES:
        output_name = "icon.png" if size == 512 else f"{size}x{size}.png"
        render_svg_to_png(WEB_ICON, TAURI_ICON_DIR / output_name, size)

    image_512 = Image.open(TAURI_ICON_DIR / "icon.png")
    image_512.save(
        TAURI_ICON_DIR / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    print(f"Generated Tauri icons in {TAURI_ICON_DIR}")


if __name__ == "__main__":
    main()
