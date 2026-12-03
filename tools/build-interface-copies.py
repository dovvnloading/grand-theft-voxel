"""Grade the game's interface from its individual lossless masters (Python + Pillow)."""
from bisect import bisect_right
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ART = Path(__file__).resolve().parents[1] / "public" / "interface"
DISPLAY = ART / "display"

# Luminance anchors (display sRGB). Live control text is drawn over these surfaces.
STOCKS = {
    "charcoal": [(0, "#131318"), (.14, "#27272c"), (.48, "#414148"), (1, "#797980")],
    "ivory": [(0, "#a3a2a7"), (.32, "#cbcad0"), (.66, "#e5e4e8"), (1, "#f4f3f5")],
    "selection": [(0, "#8c8b92"), (.5, "#cbcad0"), (1, "#f4f3f5")],
    "ink": [(0, "#121217"), (.55, "#2a292f"), (1, "#4e4d54")],
    "paper": [(0, "#b1afb5"), (.6, "#dbd9de"), (1, "#ecebee")],
}


def rgb(value):
    return tuple(int(value[i:i + 2], 16) / 255 for i in (1, 3, 5))


def mix(a, b, amount):
    return tuple(left + (right - left) * amount for left, right in zip(a, b))


def smooth(low, high, value):
    t = max(0, min(1, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def ramp(stops, level):
    keys = [point for point, _ in stops]
    pos = max(0, min(len(keys) - 2, bisect_right(keys, level) - 1))
    start, end = stops[pos:pos + 2]
    return mix(rgb(start[1]), rgb(end[1]), (level - start[0]) / (end[0] - start[0]))


@lru_cache
def lut(stock):
    def sample(r, g, b):
        y = .2126 * r + .7152 * g + .0722 * b
        if stock in STOCKS:
            color = ramp(STOCKS[stock], y)
            if stock == "selection":
                color = mix(color, rgb("#bb304b"), smooth(.16, .48, r - g))
            return color
        if stock == "wordmark":
            return mix(rgb("#f1f0f2"), rgb("#e04259"), smooth(.14, .52, r - g))
        # Two print inks. Preserve luminance detail in skin, metal and rain;
        # reserve the crimson overprint for reds already present in the source.
        base = ramp([(0, "#0c0c12"), (.13, "#202027"), (.42, "#636169"),
                     (.72, "#b4b1b8"), (1, "#f1f0f2")], y)
        red_ink = smooth(.08, .37, r - g) * smooth(-.06, .14, r - 2*g + b)
        red = ramp([(0, "#190f17"), (.2, "#552133"), (.45, "#ac374f"),
                    (.73, "#d68b96"), (1, "#f6e6eb")], y)
        return mix(base, red, red_ink * (.10 if stock == "portrait" else 1))
    return ImageFilter.Color3DLUT.generate(33, sample)


def portrait_matte(size):
    # Coordinates are measured on a 624 x 351 proof of the title master.
    # Feather the skin correction into the ink outlines; keep the red key fob separate.
    outlines = [
        [(486,28),(500,16),(514,35),(534,40),(538,72),(553,88),(527,141),(500,144),(507,96),(477,89),(471,66)],
        [(400,210),(422,201),(432,219),(434,252),(428,271),(402,269),(390,246)],
        [(550,256),(573,269),(564,290),(534,318),(517,300)],
    ]
    matte = Image.new("L", (624, 351))
    brush = ImageDraw.Draw(matte)
    for outline in outlines:
        brush.polygon(outline, fill=255)
    return matte.filter(ImageFilter.GaussianBlur(2)).resize(size, Image.Resampling.BICUBIC)


def grade(source, stock="scene", size=None, crop_face=False):
    with Image.open(source) as master:
        image = master.copy()
    if crop_face:
        alpha = image.getchannel("A")
        box = alpha.point(lambda v: 255 if v >= 40 else 0).getbbox()
        if not box:
            raise ValueError(f"Empty faceplate: {source}")
        x0, y0, x1, y1 = box
        image = image.crop((max(0, x0-2), max(0, y0-2), min(image.width, x1+2), min(image.height, y1+2)))
    if size:
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
    graded = image.convert("RGB").filter(lut(stock))
    if source.stem == "breakwater":
        portrait = image.convert("RGB").filter(lut("portrait"))
        graded = Image.composite(portrait, graded, portrait_matte(image.size))
    if "A" in image.getbands():
        graded.putalpha(image.getchannel("A"))
    destination = DISPLAY / source.relative_to(ART)
    if crop_face:
        destination = destination.with_name("plate-" + stock + ".webp")
    destination.parent.mkdir(parents=True, exist_ok=True)
    graded.save(destination, lossless=True, exact=True, method=4)


if __name__ == "__main__":
    with Image.open(ART / "harbor.png") as original:
        favicon = Image.new("RGBA", original.size, (240, 239, 242, 255))
        favicon.putalpha(original.convert("RGBA").getchannel("A"))
        DISPLAY.mkdir(exist_ok=True)
        favicon.save(DISPLAY / "harbor.png")
    for scene in ("breakwater", "payphone", "ledger", "receiver"):
        grade(ART / (scene + ".webp"))
    grade(ART / "rising-tides.webp", "wordmark")
    for cover in ("console", "wheel", "chart", "gauges", "locker", "bag", "cabinet", "roadside"):
        grade(ART / "menus" / (cover + ".webp"))
    for name, stock in [("ink", "ink"), ("paper", "paper"), ("steel", "ink"), ("enamel", "charcoal")]:
        grade(ART / "menus" / (name + ".webp"), stock, size=512)
    for name, stock in [("green", "charcoal"), ("brass", "ivory"), ("ivory", "selection")]:
        grade(ART / "menus" / ("plate-" + name + ".webp"), stock, size=896, crop_face=True)
    for sleeve in sorted((ART / "stations").glob("*.webp")):
        grade(sleeve, "sleeve", size=192)
