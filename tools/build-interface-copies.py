"""Build small lossless display copies from individually generated full-resolution masters.

Run from any directory with Python and Pillow. The game ships both native art and
display copies. The native masters are read-only inputs to this script.
"""
from pathlib import Path

from PIL import Image

ART = Path(__file__).resolve().parents[1] / "public" / "interface"
COPIES = ART / "display"


def write_webp(image, destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    image.save(destination, lossless=True, exact=True, method=6)


def thumbnail(source, size):
    with Image.open(source) as image:
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        write_webp(image, COPIES / source.relative_to(ART))


def visible_bounds(alpha, threshold):
    box = alpha.point(lambda value: 255 if value >= threshold else 0).getbbox()
    if box is None:
        raise ValueError("Empty interface asset")
    return box


def build_button(source):
    with Image.open(source) as image:
        x0, y0, x1, y1 = visible_bounds(image.getchannel("A"), 40)
        # The native image includes an alpha gutter around the faceplate.
        face = image.crop((max(0, x0 - 2), max(0, y0 - 2),
                           min(image.width, x1 + 2), min(image.height, y1 + 2)))
        face.thumbnail((896, 256), Image.Resampling.LANCZOS)
        write_webp(face, COPIES / "menus" / source.name)


if __name__ == "__main__":
    for source in sorted((ART / "stations").glob("*.webp")):
        thumbnail(source, 192)
    for material in ("ink", "paper", "steel", "enamel"):
        thumbnail(ART / "menus" / (material + ".webp"), 512)
    for plate in sorted((ART / "menus").glob("plate-*.webp")):
        build_button(plate)
