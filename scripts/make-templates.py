#!/usr/bin/env python3
"""Draws the photo-strip templates into app/assets/phototemp and writes lib/templates.ts.

Each template is a PNG with see-through holes where the photos go: the photos are drawn first,
the template on top. Every style is drawn for every strip layout and for a flipbook page, and
the hole positions are written to lib/templates.ts so the code and the pictures always agree.

    python scripts/make-templates.py

Needs Pillow, numpy and scipy, and the fonts that come with Windows (Georgia, Times, Courier, Arial Black...).
Keep LAYOUTS in step with lib/sheet.ts and CARD_* with lib/flip.ts.
"""

import math
import os
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "app" / "assets" / "phototemp"
FONT_DIR = Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts"
SS = 2  # drawn at twice the size, then shrunk, for smooth edges

# Same as lib/sheet.ts: id, width, height, photo count, columns, photo width / height.
LAYOUTS = [
    ("classic", 600, 1800, 4, 1, 520 / 390),
    ("three", 600, 1430, 3, 1, 520 / 390),
    ("double", 600, 1540, 2, 1, 520 / 650),
    ("grid", 1200, 1360, 4, 2, 1.0),
    ("wide", 900, 1650, 3, 1, 820 / 461),
    ("square", 600, 1800, 3, 1, 1.0),
]
CARD_W, CARD_H = 1180, 564  # lib/flip.ts

FONTS = {
    "gothic": "gothice_.ttf",  # blackletter, for the newspaper name
    "serif-b": "georgiab.ttf",
    "serif-i": "georgiai.ttf",
    "times": "times.ttf",
    "times-b": "timesbd.ttf",
    "times-i": "timesi.ttf",
    "times-bi": "timesbi.ttf",
    "black": "ariblk.ttf",
    "sans": "arial.ttf",
    "sans-b": "arialbd.ttf",
    "impact": "impact.ttf",
    "mono": "cour.ttf",
    "mono-b": "courbd.ttf",
    "mono-i": "couri.ttf",
    "hand": "segoeprb.ttf",
    "symbol": "seguisym.ttf",
}
_fonts = {}


def font(name, size):
    key = (name, max(1, round(size * SS)))
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(str(FONT_DIR / FONTS[name]), key[1])
    return _fonts[key]


def rgba(hex_color, alpha=255):
    h = hex_color.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha)


class Canvas:
    """Takes coordinates in final pixels and draws at SS times the size."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new("RGBA", (w * SS, h * SS), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def _p(self, *values):
        return [round(v * SS) for v in values]

    def rect(self, x0, y0, x1, y1, fill=None, outline=None, width=1, r=0):
        box = self._p(x0, y0, x1, y1)
        wd = max(1, round(width * SS)) if outline else 0
        if r:
            self.d.rounded_rectangle(box, radius=round(r * SS), fill=fill, outline=outline, width=wd)
        else:
            self.d.rectangle(box, fill=fill, outline=outline, width=wd)

    def circle(self, cx, cy, r, fill=None, outline=None, width=1):
        self.d.ellipse(self._p(cx - r, cy - r, cx + r, cy + r), fill=fill, outline=outline, width=max(1, round(width * SS)) if outline else 0)

    def line(self, points, fill, width=1):
        self.d.line([tuple(self._p(x, y)) for x, y in points], fill=fill, width=max(1, round(width * SS)))

    def poly(self, points, fill=None, outline=None, width=1):
        pts = [tuple(self._p(x, y)) for x, y in points]
        self.d.polygon(pts, fill=fill)
        if outline:
            self.d.line(pts + [pts[0]], fill=outline, width=max(1, round(width * SS)), joint="curve")

    def dashed(self, x0, x1, y, fill, width=1, dash=6, gap=4):
        x = x0
        while x < x1:
            self.line([(x, y), (min(x + dash, x1), y)], fill, width)
            x += dash + gap

    # Text --------------------------------------------------------------
    def tw(self, s, name, size, spacing=0):
        f = font(name, size)
        if not spacing:
            return f.getlength(s) / SS
        return sum(f.getlength(c) for c in s) / SS + spacing * (len(s) - 1)

    def fit(self, s, name, size, max_w, spacing=0):
        while size > 4 and self.tw(s, name, size, spacing) > max_w:
            size *= 0.97
        return size

    def text(self, x, y, s, name, size, fill, anchor="mm", spacing=0):
        f = font(name, size)
        if not spacing:
            self.d.text((x * SS, y * SS), s, font=f, fill=fill, anchor=anchor)
            return
        total = self.tw(s, name, size, spacing)
        cx = x - total / 2 if anchor[0] == "m" else x - total if anchor[0] == "r" else x
        for c in s:
            self.d.text((cx * SS, y * SS), c, font=f, fill=fill, anchor="l" + anchor[1])
            cx += f.getlength(c) / SS + spacing

    def runs(self, x, y, parts, anchor="m"):
        """Pieces of text in different fonts on one line: (text, font, size, fill). Centred on x unless anchor is l/r."""
        total = sum(self.tw(s, n, z) for s, n, z, _ in parts)
        cx = x - total / 2 if anchor == "m" else x - total if anchor == "r" else x
        for s, n, z, fill in parts:
            self.d.text((cx * SS, y * SS), s, font=font(n, z), fill=fill, anchor="lm")
            cx += self.tw(s, n, z)
        return total

    def paste(self, img, x, y):
        """Composites an SS-sized image with its top left at final pixel x, y, cropped to the canvas."""
        X, Y = round(x * SS), round(y * SS)
        l, t = max(0, -X), max(0, -Y)
        r, b = min(img.width, self.im.width - X), min(img.height, self.im.height - Y)
        if r > l and b > t:
            self.im.alpha_composite(img.crop((l, t, r, b)), (X + l, Y + t))

    def turned_text(self, cx, cy, s, name, size, fill, angle, spacing=0):
        """Text centred on cx, cy, turned anticlockwise by angle degrees."""
        f = font(name, size)
        w = self.tw(s, name, size, spacing) + size
        tmp = Canvas(math.ceil(w), math.ceil(size * 2))
        tmp.text(w / 2, size, s, name, size, fill, "mm", spacing)
        img = tmp.im.rotate(angle, resample=Image.BICUBIC, expand=True)
        self.paste(img, cx - img.width / SS / 2, cy - img.height / SS / 2)

    def arc_text(self, cx, cy, radius, s, name, size, fill, start):
        """Letters round a circle, clockwise from `start` degrees (0 = top)."""
        f = font(name, size)
        per = 360 / (2 * math.pi * radius)
        angle = start
        for c in s:
            w = f.getlength(c) / SS
            mid = angle + w * per / 2
            rad = math.radians(mid)
            self.turned_text(cx + radius * math.sin(rad), cy - radius * math.cos(rad), c, name, size, fill, -mid)
            angle += (w + size * 0.08) * per

    def shrink(self):
        return self.im.resize((self.w, self.h), Image.LANCZOS)


# Shapes ----------------------------------------------------------------
def star_points(cx, cy, r, inner=0.42, turn=0):
    pts = []
    for i in range(10):
        a = math.radians(turn - 90 + i * 36)
        rr = r if i % 2 == 0 else r * inner
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


def star(c, cx, cy, r, fill=None, outline=None, width=1, turn=0):
    c.poly(star_points(cx, cy, r, turn=turn), fill=fill, outline=outline, width=width)


def plane(c, cx, cy, size, fill, turn=0):
    """A small aeroplane seen from above, nose pointing right."""
    half = [(1.0, 0), (0.9, -0.07), (0.25, -0.08), (-0.1, -0.6), (-0.28, -0.6), (-0.08, -0.08), (-0.62, -0.08), (-0.78, -0.3), (-0.9, -0.3), (-0.8, 0)]
    shape = half + [(x, -y) for x, y in reversed(half[1:-1])]
    a = math.radians(turn)
    pts = [(cx + size * (x * math.cos(a) - y * math.sin(a)), cy + size * (x * math.sin(a) + y * math.cos(a))) for x, y in shape]
    c.poly(pts, fill=fill)


def barcode(c, x0, y0, x1, y1, fill, seed=7):
    rnd = random.Random(seed)
    unit = max(1.0, (x1 - x0) / 150)
    x = x0
    while x < x1:
        w = unit * rnd.choice([1, 1, 1, 2, 2, 3])
        if x + w > x1:
            break
        c.rect(x, y0, x + w, y1, fill=fill)
        x += w + unit * rnd.choice([1, 1, 2, 3])


def qr_pattern(c, x, y, size, fill, seed=3):
    """Looks like a QR code; it is decoration and does not scan."""
    n = 25
    m = size / n
    rnd = random.Random(seed)
    finder = lambda i, j, a, b: a <= i < a + 7 and b <= j < b + 7
    for i in range(n):
        for j in range(n):
            if any(finder(i, j, a, b) for a, b in ((0, 0), (0, n - 7), (n - 7, 0))):
                continue
            if rnd.random() < 0.48:
                c.rect(x + j * m, y + i * m, x + (j + 1) * m, y + (i + 1) * m, fill=fill)
    for a, b in ((0, 0), (0, n - 7), (n - 7, 0)):
        c.rect(x + b * m, y + a * m, x + (b + 7) * m, y + (a + 7) * m, fill=fill)
        c.rect(x + (b + 1) * m, y + (a + 1) * m, x + (b + 6) * m, y + (a + 6) * m, fill=(255, 255, 255, 255))
        c.rect(x + (b + 2) * m, y + (a + 2) * m, x + (b + 5) * m, y + (a + 5) * m, fill=fill)


def paper(c, color, amount=6, seed=1, blotch=10):
    """A flat colour with soft, low-contrast blotches, like paper. Smooth, so the PNG stays small."""
    rng = np.random.default_rng(seed)
    w, h = c.im.size
    small = rng.normal(0, 1, (max(2, h // (blotch * SS * 4)), max(2, w // (blotch * SS * 4))))
    fine = rng.normal(0, 1, (max(2, h // (SS * 12)), max(2, w // (SS * 12))))
    noise = np.asarray(Image.fromarray(small.astype(np.float32), "F").resize((w, h), Image.BICUBIC))
    noise = noise + 0.5 * np.asarray(Image.fromarray(fine.astype(np.float32), "F").resize((w, h), Image.BICUBIC))
    base = np.array(color[:3], dtype=np.float32)
    rgb = np.clip(base[None, None, :] + noise[..., None] * amount, 0, 255).astype(np.uint8)
    alpha = np.full((h, w, 1), 255, np.uint8)
    c.im.alpha_composite(Image.fromarray(np.concatenate([rgb, alpha], axis=2), "RGBA"))


def wrap(c, text, name, size, max_w):
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if c.tw(trial, name, size) <= max_w or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


# Geometry --------------------------------------------------------------
def place(W, H, count, cols, ratio, s, top, bottom, side, gap, mid=0):
    """The photo holes: as large as fit between header, footer and sides, same shape as the layout's."""
    rows = count // cols
    top, bottom, side, gap = top * s, bottom * s, side * s, gap * s
    mid = mid * s if rows >= 3 else 0
    avail_h = H - top - bottom - (rows - 1) * gap - mid
    avail_w = W - 2 * side - (cols - 1) * gap
    fw = int(min(avail_w / cols, avail_h / rows * ratio))
    fh = round(fw / ratio)
    block_w = cols * fw + (cols - 1) * gap
    block_h = rows * fh + (rows - 1) * gap + mid
    x0 = round((W - block_w) / 2)
    y0 = round(top + (H - top - bottom - block_h) / 2)
    mid_row = (rows + 1) // 2
    frames = []
    for i in range(count):
        r, k = divmod(i, cols)
        y = y0 + r * (fh + gap) + (mid if mid and r >= mid_row else 0)
        frames.append({"x": round(x0 + k * (fw + gap)), "y": round(y), "w": fw, "h": fh})
    return frames


def bounds(frames):
    return (min(f["x"] for f in frames), min(f["y"] for f in frames), max(f["x"] + f["w"] for f in frames), max(f["y"] + f["h"] for f in frames))


def border(c, f, color, width):
    """A line round a photo hole, overlapping the photo's edge a little so no gap shows."""
    o = width / 2
    c.rect(f["x"] - o, f["y"] - o, f["x"] + f["w"] + o, f["y"] + f["h"] + o, outline=color, width=width)


# Styles ----------------------------------------------------------------
# Each has its colours, its spacing (in pixels on a 600-wide strip), a strip drawing and a flipbook page drawing.
# draw(base, top, W, H, frames, s): `base` lies under the photos' edges, `top` over them.


class Headline:
    id, name = "headline", "Headline"
    paper_c, ink_c = "#ddd9d1", "#26282b"
    spacing = dict(top=218, bottom=108, side=40, gap=12, mid=52)
    number = dict(x=226, y=536, font="bold 34px Georgia, serif", color="#26282b")
    flip_photo = dict(x=456, y=22, w=704, h=528)

    def masthead(self, c, L, R, y, s, ink, pap):
        box = 64 * s
        for x0, words in ((L, ("BREAKING", "NEWS")), (R - box, ("SPECIAL", "EDITION"))):
            c.rect(x0, y, x0 + box, y + 36 * s, outline=ink, width=2 * s)
            c.rect(x0 + 3 * s, y + 3 * s, x0 + box - 3 * s, y + 33 * s, outline=ink, width=0.8 * s)
            c.text(x0 + box / 2, y + 13 * s, words[0], "times-b", 8.5 * s, ink)
            c.text(x0 + box / 2, y + 23 * s, words[1], "times-b", 8.5 * s, ink)
        c.line([(L + box + 4 * s, y + 2 * s), (R - box - 4 * s, y + 2 * s)], ink, 1.2 * s)
        c.line([(L + box + 4 * s, y + 34 * s), (R - box - 4 * s, y + 34 * s)], ink, 1.2 * s)
        name = "The motio Times"
        size = c.fit(name, "gothic", 27 * s, R - L - 2 * box - 50 * s)
        c.text((L + R) / 2, y + 19 * s, name, "gothic", size, ink)
        half = c.tw(name, "gothic", size) / 2 + 12 * s
        for sx in (-1, 1):
            star(c, (L + R) / 2 + sx * half, y + 19 * s, 6 * s, fill=ink, turn=18)

    def strip(self, b, t, W, H, fr, s):
        ink, pap = rgba(self.ink_c), rgba(self.paper_c)
        paper(b, pap, amount=2.5, seed=11, blotch=16)
        L, Y0, R, Y1 = bounds(fr)
        L, R = L - 4 * s, R + 4 * s
        self.masthead(b, L, R, 22 * s, s, ink, pap)
        b.rect(L, 66 * s, R, 82 * s, fill=ink)
        b.text(L + 6 * s, 74 * s, "VOL. 10, NO. 4", "times-bi", 8 * s, pap, "lm")
        b.text((L + R) / 2, 74 * s, "SPECIAL EDITION", "times-bi", 8 * s, pap)
        b.text(R - 6 * s, 74 * s, "2026", "times-bi", 8 * s, pap, "rm")
        b.text((L + R) / 2, 104 * s, "Capture your", "serif-i", 24 * s, ink)
        size = b.fit("STORY TODAY", "times-b", 62 * s, R - L)
        b.text((L + R) / 2, 150 * s, "STORY TODAY", "times-b", size, ink)
        b.rect(L, 184 * s, R, 188 * s, fill=ink)
        b.rect(L, 192 * s, R, 193.5 * s, fill=ink)
        # The caption between the photos, where the layout has room for one.
        rows = sorted({f["y"] for f in fr})
        if len(rows) >= 3:
            k = (len(rows) + 1) // 2
            a = rows[k - 1] + fr[0]["h"]
            z = rows[k]
            b.rect(L, a + 6 * s, R, a + 8 * s, fill=ink)
            b.rect(L, z - 7 * s, R, z - 6 * s, fill=ink)
            lines = ["SMILE NOW, AND LET EVERY MOMENT", "BECOME A STORY WORTH KEEPING."]
            size = min(b.fit(lines[0], "times-b", 14 * s, R - L - 10 * s), (z - a - 18 * s) / 2.4)
            for i, line in enumerate(lines):
                b.text((L + R) / 2, (a + z) / 2 + (i - 0.5) * size * 1.15, line, "times-b", size, ink)
        # Footer: a short paragraph and the name bar.
        bar = H - 40 * s
        body = "A photo is more than a picture. It keeps a story: who was there, how it felt, and the laugh right after. So smile, laugh and be here, because today's moments are tomorrow's memories."
        size = 11 * s
        lines = wrap(b, body, "times-i", size, R - L)
        room = int((bar - 8 * s - (Y1 + 10 * s)) // (size * 1.3))
        lines = lines[: max(0, room)]
        for i, line in enumerate(lines):
            b.text((L + R) / 2, Y1 + 10 * s + size * 0.7 + i * size * 1.3, line, "times-i", size, ink, "mm")
        b.rect(L, bar, R, bar + 22 * s, fill=ink)
        words = ["PHOTOBOOTH", "MOTIO STUDIO", "NEWSPAPER"]
        size = b.fit("PHOTOBOOTH  *  MOTIO STUDIO  *  NEWSPAPER", "times-bi", 11 * s, R - L - 20 * s)
        widths = [b.tw(w, "times-bi", size) for w in words]
        gap = (R - L - 20 * s - sum(widths)) / 2
        x = L + 10 * s
        for i, (w, wd) in enumerate(zip(words, widths)):
            b.text(x, bar + 11 * s, w, "times-bi", size, pap, "lm")
            x += wd
            if i < 2:
                star(b, x + gap / 2, bar + 11 * s, 4.5 * s, fill=pap, turn=18)
                x += gap
        b.rect(L, H - 12 * s, R, H - 11 * s, fill=ink)
        for f in fr:
            border(t, f, ink, 2 * s)

    def flip(self, b, t, ph):
        ink, pap = rgba(self.ink_c), rgba(self.paper_c)
        paper(b, pap, amount=2.5, seed=12, blotch=16)
        L, R = 24, 430
        name = "The motio Times"
        b.text((L + R) / 2, 56, name, "gothic", b.fit(name, "gothic", 46, R - L), ink)
        b.rect(L, 86, R, 106, fill=ink)
        b.text((L + R) / 2, 96, "VOL. 10  ·  SPECIAL EDITION  ·  2026", "times-bi", 12, pap)
        b.text((L + R) / 2, 146, "Capture your", "serif-i", 32, ink)
        b.text((L + R) / 2, 212, "STORY", "times-b", 82, ink)
        b.text((L + R) / 2, 290, "TODAY", "times-b", 82, ink)
        b.rect(L, 334, R, 339, fill=ink)
        b.rect(L, 344, R, 346, fill=ink)
        for i, line in enumerate(wrap(b, "Each page is one moment. Flip them fast and the moment moves again.", "times-i", 17, R - L)[:3]):
            b.text((L + R) / 2, 372 + i * 22, line, "times-i", 17, ink)
        b.rect(L, 448, R, 474, fill=ink)
        b.text((L + R) / 2, 461, "PHOTOBOOTH  ·  MOTIO  ·  FLIPBOOK", "times-bi", 14, pap)
        b.text((L + R) / 2, 500, "PAGE", "times-b", 13, ink)
        border(t, ph, ink, 3)


class Receipt:
    id, name = "receipt", "Receipt"
    paper_c, ink_c = "#f7f7f5", "#181818"
    spacing = dict(top=250, bottom=140, side=46, gap=14)
    number = dict(x=226, y=520, font="bold 40px 'Courier New', monospace", color="#181818")
    flip_photo = dict(x=452, y=30, w=672, h=504)

    def header(self, c, cx, col, y, s, ink, sizes=1.0):
        k = s * sizes
        L, R = cx - col / 2, cx + col / 2
        c.text(cx, y + 30 * k, "MOTIO", "black", c.fit("MOTIO", "black", 54 * k, col * 0.8), ink)
        c.runs(cx + 8 * k, y + 72 * k, [("go ", "serif-i", 34 * k, ink), ("wild", "black", 34 * k, ink)])
        c.text(cx, y + 104 * k, "TRACK ORDER", "mono-b", 13 * k, ink)
        c.text(cx, y + 119 * k, "DEC 07, 2026", "mono", 11.5 * k, ink)
        c.dashed(L, R, y + 132 * k, ink, 1.2 * k, 6 * k, 4 * k)
        for i, (name, time) in enumerate((("SMILE", "03:31"), ("SAY CHEESE", "04:00"), ("ONE MORE", "04:23"))):
            yy = y + 146 * k + i * 14 * k
            c.text(L, yy, name, "mono-b", 11.5 * k, ink, "lm")
            c.text(R, yy, time, "mono-b", 11.5 * k, ink, "rm")
        c.dashed(L, R, y + 188 * k, ink, 1.2 * k, 6 * k, 4 * k)
        c.text(L, y + 201 * k, "TOTAL", "mono-b", 12 * k, ink, "lm")
        c.text(R, y + 201 * k, "11:58", "mono-b", 12 * k, ink, "rm")
        c.dashed(L, R, y + 213 * k, ink, 1.2 * k, 6 * k, 4 * k)
        c.dashed(L, R, y + 217 * k, ink, 1.2 * k, 6 * k, 4 * k)

    def strip(self, b, t, W, H, fr, s):
        ink, pap = rgba(self.ink_c), rgba(self.paper_c)
        paper(b, pap, amount=4, seed=21, blotch=8)
        L, Y0, R, Y1 = bounds(fr)
        cx, col = W / 2, min(R - L, 470 * s)
        self.header(b, cx, col, 14 * s, s, ink)
        # Footer, centred in what is left below the photos.
        group = 118 * s
        y = Y1 + max(8 * s, (H - Y1 - group) / 2)
        b.text(cx, y + 6 * s, "ALL RIGHTS RESERVED", "mono-i", 10 * s, ink)
        b.dashed(cx - col / 2, cx + col / 2, y + 16 * s, ink, 1.2 * s, 6 * s, 4 * s)
        qr_pattern(b, cx - 28 * s, y + 24 * s, 56 * s, ink)
        b.dashed(cx - col / 2, cx + col / 2, y + 90 * s, ink, 1.2 * s, 6 * s, 4 * s)
        b.text(cx, y + 104 * s, "THE ART OF THE MOMENT", "mono", 10 * s, ink)
        for f in fr:
            border(t, f, rgba("#cfcfcf"), 1)

    def flip(self, b, t, ph):
        ink, pap = rgba(self.ink_c), rgba(self.paper_c)
        paper(b, pap, amount=4, seed=22, blotch=8)
        self.header(b, 226, 360, 16, 1.0, ink, sizes=1.45)
        b.text(226, 470, "TRACK No.", "mono-b", 16, ink)
        border(t, ph, rgba("#cfcfcf"), 1)


class Ticket:
    id, name = "ticket", "Movie Ticket"
    paper_c, ink_c = "#fbf6ea", "#c4262e"
    spacing = dict(top=262, bottom=152, side=60, gap=18)
    number = dict(x=388, y=292, font="bold 40px Arial, sans-serif", color="#c4262e")
    flip_photo = dict(x=456, y=46, w=632, h=474)
    blue = "#2f5f96"

    def body(self, c, x0, y0, x1, y1, s, scallop_sides=True):
        blue, cream = rgba(self.blue), rgba(self.paper_c)
        c.rect(0, 0, c.w, c.h, fill=blue)
        c.rect(x0, y0, x1, y1, fill=cream)
        r, step = 9 * s, 27 * s
        if scallop_sides:
            n = int((y1 - y0 - 90 * s) // step)
            start = (y0 + y1) / 2 - (n - 1) * step / 2
            for i in range(n):
                for x in (x0, x1):
                    c.circle(x, start + i * step, r, fill=blue)
        else:
            n = int((x1 - x0 - 90 * s) // step)
            start = (x0 + x1) / 2 - (n - 1) * step / 2
            for i in range(n):
                for y in (y0, y1):
                    c.circle(start + i * step, y, r, fill=blue)
        for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
            c.circle(x, y, 18 * s, fill=blue)

    def ticker(self, c, x0, x1, y, size, s):
        """THANK YOU ★ SEE YOU AGAIN ★ ..., cut off at the edges."""
        blue, red = rgba(self.blue), rgba(self.ink_c)
        strip = Canvas(math.ceil(x1 - x0), math.ceil(size * 2))
        x = 0
        i = 0
        while x < strip.w:
            word = ("THANK YOU", "SEE YOU AGAIN")[i % 2]
            strip.text(x, size, word, "sans-b", size, blue, "lm")
            x += strip.tw(word, "sans-b", size) + size * 0.7
            star(strip, x, size, size * 0.42, fill=red)
            x += size * 0.7
            i += 1
        total = x
        img = strip.im
        c.paste(img, x0, y - size)

    def strip(self, b, t, W, H, fr, s):
        red, cream = rgba(self.ink_c), rgba(self.paper_c)
        om, omy = 24 * s, 28 * s
        self.body(b, om, omy, W - om, H - omy, s)
        iL, iT, iR, iB = om + 16 * s, omy + 16 * s, W - om - 16 * s, H - omy - 16 * s
        b.rect(iL, iT, iR, iB, outline=red, width=2.2 * s)
        L, Y0, R, Y1 = bounds(fr)
        cx = (iL + iR) / 2
        size = b.fit("MOVIE", "times-b", 64 * s, (iR - iL) * 0.7)
        b.text(cx, iT + 44 * s, "MOVIE", "times-b", size, red)
        b.text(cx, iT + 88 * s, "TICKETS", "sans-b", 19 * s, red, spacing=12 * s)
        top, bot = iT + 108 * s, iT + 190 * s
        b.line([(iL, top), (iR, top)], red, 2 * s)
        b.line([(iL, bot), (iR, bot)], red, 2 * s)
        a, z = iL + (iR - iL) * 0.52, iL + (iR - iL) * 0.76
        for x in (a, z):
            b.line([(x, top), (x, bot)], red, 2 * s)
        midy = (top + bot) / 2
        b.line([(iL, midy), (a, midy)], red, 2 * s)
        b.text((iL + a) / 2, (top + midy) / 2, "Sunday, Dec 7", "times-b", b.fit("Sunday, Dec 7", "times-b", 15 * s, a - iL - 10 * s), red)
        b.text((iL + a) / 2, (midy + bot) / 2, "19.00", "sans-b", 21 * s, red)
        for x0, x1, label, value in ((a, z, "ROW", "01"), (z, iR, "SEAT", "26")):
            b.text((x0 + x1) / 2, top + 22 * s, label, "times-b", 15 * s, red)
            b.text((x0 + x1) / 2, top + 56 * s, value, "sans-b", 27 * s, red)
        # Footer.
        self.ticker(b, iL + 4 * s, iR - 4 * s, Y1 + 20 * s, 9.5 * s, s)
        fy0, fy1 = Y1 + 32 * s, iB - 12 * s
        b.rect(iL + 6 * s, fy0, iR - 6 * s, fy1, outline=red, width=2 * s)
        my = (fy0 + fy1) / 2
        z = min(30 * s, (fy1 - fy0) * 0.6)
        w = b.runs(cx, my, [("MOTIO", "impact", z, red), ("  &  ", "serif-i", z * 0.8, red), ("YOU", "hand", z * 0.85, red)])
        for sx in (-1, 1):
            star(b, cx + sx * (w / 2 + 18 * s), my, 8 * s, fill=rgba(self.blue))
        for f in fr:
            border(t, f, red, 3 * s)

    def flip(self, b, t, ph):
        red = rgba(self.ink_c)
        self.body(b, 18, 20, CARD_W - 18, CARD_H - 20, 1.0, scallop_sides=False)
        iL, iT, iR, iB = 38, 40, CARD_W - 38, CARD_H - 40
        b.rect(iL, iT, iR, iB, outline=red, width=2.5)
        pL, pR = iL, ph["x"] - 18
        b.line([(pR, iT), (pR, iB)], red, 2.5)
        cx = (pL + pR) / 2
        b.text(cx, iT + 62, "MOVIE", "times-b", b.fit("MOVIE", "times-b", 96, pR - pL - 40), red)
        b.text(cx, iT + 128, "TICKETS", "sans-b", 26, red, spacing=16)
        top, bot = iT + 156, iT + 276
        b.line([(pL, top), (pR, top)], red, 2.5)
        b.line([(pL, bot), (pR, bot)], red, 2.5)
        a, z = pL + (pR - pL) * 0.5, pL + (pR - pL) * 0.75
        for x in (a, z):
            b.line([(x, top), (x, bot)], red, 2.5)
        midy = (top + bot) / 2
        b.line([(pL, midy), (a, midy)], red, 2.5)
        b.text((pL + a) / 2, (top + midy) / 2, "Sunday, Dec 7", "times-b", b.fit("Sunday, Dec 7", "times-b", 20, a - pL - 12), red)
        b.text((pL + a) / 2, (midy + bot) / 2, "19.00", "sans-b", 28, red)
        b.text((a + z) / 2, top + 30, "ROW", "times-b", 20, red)
        b.text((a + z) / 2, top + 82, "01", "sans-b", 40, red)
        b.text((z + pR) / 2, top + 30, "PAGE", "times-b", 20, red)
        self.ticker(b, pL + 6, pR - 6, bot + 34, 12, 1.0)
        b.rect(pL + 14, bot + 62, pR - 14, iB - 16, outline=red, width=2.5)
        my = (bot + 62 + iB - 16) / 2
        w = b.runs(cx, my, [("MOTIO", "impact", 40, red), ("  &  ", "serif-i", 32, red), ("YOU", "hand", 34, red)])
        for sx in (-1, 1):
            star(b, cx + sx * (w / 2 + 22), my, 10, fill=rgba(self.blue))
        border(t, ph, red, 3.5)


class Boarding:
    id, name = "boarding", "Boarding Pass"
    paper_c, ink_c = "#fbfaf7", "#b3242d"
    spacing = dict(top=196, bottom=108, side=58, gap=16)
    number = dict(x=322, y=180, font="bold 24px Arial, sans-serif", color="#23345c")
    flip_photo = dict(x=456, y=74, w=600, h=450)
    navy, grey = "#23345c", "#6b6b6b"

    def head(self, c, L, R, y, k, seat_label="SEAT", seat="12A"):
        red, navy, grey, pap = rgba(self.ink_c), rgba(self.navy), rgba(self.grey), rgba(self.paper_c)
        c.rect(L - 10 * k, y, R + 10 * k, y + 26 * k, fill=red)
        c.text(L, y + 13 * k, "MOTIO • AIR", "sans-b", 11.5 * k, pap, "lm", spacing=3 * k)
        x = L + c.tw("MOTIO • AIR", "sans-b", 11.5 * k, 3 * k) + 14 * k
        plane(c, x, y + 13 * k, 9 * k, pap)
        lon = c.tw("LON", "sans-b", 10 * k)
        c.text(R, y + 13 * k, "LON", "sans-b", 10 * k, pap, "rm")
        plane(c, R - lon - 11 * k, y + 13 * k, 6 * k, pap)
        c.text(R - lon - 22 * k, y + 13 * k, "SEL", "sans-b", 10 * k, pap, "rm")
        cy = y + 64 * k
        c.text(L, cy, "ICN", "black", 40 * k, red, "lm", spacing=3 * k)
        x = L + c.tw("ICN", "black", 40 * k, 3 * k) + 4 * k
        c.text(x, cy + 10 * k, "KR", "sans-b", 11 * k, red, "lm")
        right = R - 16 * k
        c.text(right, cy, "LHR", "black", 40 * k, red, "rm", spacing=3 * k)
        c.text(right + 3 * k, cy + 10 * k, "GB", "sans-b", 11 * k, red, "lm")
        lw = c.tw("LHR", "black", 40 * k, 3 * k)
        plane(c, (x + 18 * k + right - lw) / 2, cy, 16 * k, navy)
        fy = y + 100 * k
        cols = ((0, "NAME", ("YOU &", "FRIENDS")), (0.3, "FLIGHT", ("MT 0712",)), (0.52, "GATE", ("07",)), (0.68, seat_label, (seat,)))
        for f, label, values in cols:
            xx = L + (R - L) * f
            c.text(xx, fy, label, "sans", 8.5 * k, grey, "lm")
            for i, v in enumerate(values):
                c.text(xx, fy + 14 * k + i * 12 * k, v, "sans-b", 11 * k, navy, "lm")

    def stamp(self, c, cx, cy, r, k):
        red = rgba(self.ink_c, 205)
        layer = Canvas(math.ceil(r * 2 + 8 * k), math.ceil(r * 2 + 8 * k))
        m = layer.w / 2
        layer.circle(m, m, r, outline=red, width=2.2 * k)
        layer.circle(m, m, r - 5 * k, outline=red, width=1 * k)
        layer.circle(m, m, r * 0.56, outline=red, width=1.2 * k)
        layer.arc_text(m, m, r - 13.5 * k, "MOTIO AIR • DEPARTURE •", "sans-b", 7.5 * k, red, -100)
        layer.text(m, m - 6 * k, "07 DEC", "sans-b", 9 * k, red)
        layer.text(m, m + 7 * k, "07:50 AM", "sans-b", 8 * k, red)
        img = layer.im.rotate(-14, resample=Image.BICUBIC)
        c.paste(img, cx - layer.w / 2, cy - layer.h / 2)

    def strip(self, b, t, W, H, fr, s):
        red, pap, navy = rgba(self.ink_c), rgba(self.paper_c), rgba(self.navy)
        paper(b, pap, amount=3, seed=31)
        L, Y0, R, Y1 = bounds(fr)
        self.head(b, L, R, 18 * s, s)
        self.stamp(t, R - 34 * s, Y0 + 10 * s, 36 * s, s)
        # MOTIO • AIR up the sides.
        side = "MOTIO • AIR"
        b.turned_text((R + W) / 2, Y0 + (Y1 - Y0) * 0.22, side, "sans-b", 11 * s, red, -90, spacing=4 * s)
        b.turned_text(L / 2, Y0 + (Y1 - Y0) * 0.82, side, "sans-b", 11 * s, red, 90, spacing=4 * s)
        grey = rgba(self.grey)
        b.text(L + 4 * s, Y1 + 18 * s, "UK", "sans", 9 * s, grey, "lm")
        b.text(L + (R - L) * 0.38, Y1 + 18 * s, "LONDON", "sans", 9 * s, grey, "lm")
        barcode(b, L + 4 * s, Y1 + 28 * s, L + (R - L) * 0.62, min(H - 16 * s, Y1 + 70 * s), rgba("#111111"))
        b.text(R, Y1 + 18 * s, "BOARDING PASS", "sans-b", 9 * s, red, "rm", spacing=1.5 * s)
        b.text(R, Y1 + 34 * s, "GATE CLOSES 07:30", "sans", 8.5 * s, grey, "rm")
        for f in fr:
            border(t, f, rgba("#c9c9c9"), 2 * s)

    def flip(self, b, t, ph):
        red, pap = rgba(self.ink_c), rgba(self.paper_c)
        paper(b, pap, amount=3, seed=32)
        L, R = 34, ph["x"] - 30
        self.head(b, L, R, 20, 1.3, seat_label="PAGE", seat="")
        b.rect(R + 20, 20, CARD_W - 24, 60, fill=red)
        b.turned_text(CARD_W - 52, 300, "MOTIO • AIR", "sans-b", 16, red, -90, spacing=6)
        grey = rgba(self.grey)
        b.text(L, 400, "UK", "sans", 14, grey, "lm")
        b.text(L + 150, 400, "LONDON", "sans", 14, grey, "lm")
        barcode(b, L, 416, R, 500, rgba("#111111"))
        b.text(L, 524, "BOARDING PASS · FLIPBOOK", "sans-b", 13, red, "lm", spacing=2)
        self.stamp(t, ph["x"] + ph["w"] - 30, ph["y"] + 26, 50, 1.3)
        border(t, ph, rgba("#c9c9c9"), 3)


class Airmail:
    id, name = "airmail", "Airmail Film"
    paper_c, ink_c = "#efe3cc", "#c8323c"
    spacing = dict(top=118, bottom=126, side=74, gap=22)
    number = dict(x=120, y=470, font="bold 52px 'Arial Black', Arial, sans-serif", color="#c8323c")
    flip_photo = dict(x=500, y=74, w=560, h=420)
    blue, film, green, ribbon = "#2a4f8f", "#1d1b1a", "#1d5a4f", "#a51e2a"

    def stripes(self, c, y0, y1, s):
        colors = [rgba(self.ink_c), rgba("#f7f1e6"), rgba(self.blue), rgba("#f7f1e6")]
        w, skew = 30 * s, (y1 - y0) * 0.8
        x, i = -skew, 0
        while x < c.w + skew:
            c.poly([(x, y1), (x + w, y1), (x + w + skew, y0), (x + skew, y0)], fill=colors[i % 4])
            x += w
            i += 1

    def film_band(self, c, x0, y0, x1, y1, s, vertical=True):
        film, cream = rgba(self.film), rgba(self.paper_c)
        c.rect(x0, y0, x1, y1, fill=film, r=5 * s)
        hw, hh, step = (20 * s, 13 * s, 30 * s) if vertical else (13 * s, 20 * s, 30 * s)
        if vertical:
            n = int((y1 - y0 - 16 * s) // step)
            start = (y0 + y1) / 2 - (n - 1) * step / 2
            for i in range(n):
                for cx in (x0 + 23 * s, x1 - 23 * s):
                    yy = start + i * step
                    c.rect(cx - hw / 2, yy - hh / 2, cx + hw / 2, yy + hh / 2, fill=cream, r=3 * s)
        else:
            n = int((x1 - x0 - 16 * s) // step)
            start = (x0 + x1) / 2 - (n - 1) * step / 2
            for i in range(n):
                for cy in (y0 + 18 * s, y1 - 18 * s):
                    xx = start + i * step
                    c.rect(xx - hw / 2, cy - hh / 2, xx + hw / 2, cy + hh / 2, fill=cream, r=3 * s)

    def bow(self, c, cx, cy, k):
        red = rgba(self.ribbon)
        w = 6 * k
        for sx in (-1, 1):
            pts = [(cx + sx * (6 + 34 * math.sin(math.radians(a)) * (1 + 0.15 * math.cos(math.radians(a)))) * k, cy + (-16 * math.cos(math.radians(a))) * k) for a in range(0, 181, 12)]
            c.line(pts + [pts[0]], red, w)
            tail = [(cx + sx * 3 * k, cy + 4 * k), (cx + sx * 26 * k, cy + 48 * k), (cx + sx * 36 * k, cy + 42 * k), (cx + sx * 9 * k, cy + 2 * k)]
            c.poly(tail, fill=red)
        c.circle(cx, cy, 7 * k, fill=red)

    def postmark(self, c, cx, cy, r, k):
        red = rgba(self.ink_c, 200)
        layer = Canvas(math.ceil(r * 2 + 8 * k), math.ceil(r * 2 + 8 * k))
        m = layer.w / 2
        layer.circle(m, m, r, outline=red, width=2.4 * k)
        layer.circle(m, m, r - 6 * k, outline=red, width=1 * k)
        layer.arc_text(m, m, r - 14 * k, "MOTIO POST • PREMIER JOUR •", "sans-b", 6.8 * k, red, -110)
        e = r * 0.42
        layer.rect(m - e, m - e * 0.65, m + e, m + e * 0.65, outline=red, width=1.8 * k)
        layer.line([(m - e, m - e * 0.65), (m, m + e * 0.1), (m + e, m - e * 0.65)], red, 1.8 * k)
        img = layer.im.rotate(12, resample=Image.BICUBIC)
        c.paste(img, cx - layer.w / 2, cy - layer.h / 2)
        # Wavy cancel lines to the left.
        for i in range(4):
            yy = cy - 12 * k + i * 8 * k
            pts = [(cx - r - 4 * k - j * 2 * k, yy + 2.2 * k * math.sin(j / 2.2)) for j in range(0, 30)]
            c.line(pts, red, 1.3 * k)

    def strip(self, b, t, W, H, fr, s):
        cream, red, green = rgba(self.paper_c), rgba(self.ink_c), rgba(self.green)
        paper(b, cream, amount=4, seed=41, blotch=14)
        self.stripes(b, 0, 18 * s, s)
        self.stripes(b, H - 18 * s, H, s)
        L, Y0, R, Y1 = bounds(fr)
        self.film_band(b, L - 46 * s, Y0 - 24 * s, R + 46 * s, Y1 + 24 * s, s)
        fl, fr_ = L - 46 * s, R + 46 * s
        hy = (18 * s + Y0 - 24 * s) / 2
        w = b.runs(fl, hy, [("motio", "black", 26 * s, green)], "l")
        b.text(fl + w + 1 * s, hy, ".", "black", 26 * s, red, "lm")
        b.text(fr_ - 92 * s, hy, "inbox", "hand", 20 * s, red, "rm")
        self.postmark(t, fr_ - 44 * s, hy + 6 * s, 34 * s, s)
        self.bow(t, R + 6 * s, Y0 - 30 * s, 0.95 * s)
        for cx, cy, r in ((fl + 22 * s, H - 66 * s, 32 * s), (fl + 76 * s, H - 46 * s, 17 * s), (fl + 110 * s, H - 80 * s, 12 * s)):
            star(t, cx, cy, r, fill=rgba(self.paper_c, 120), outline=red, width=2.6 * s, turn=-8)
        for f in fr:
            border(t, f, rgba(self.film), 2)

    def flip(self, b, t, ph):
        cream, red, green = rgba(self.paper_c), rgba(self.ink_c), rgba(self.green)
        paper(b, cream, amount=4, seed=42, blotch=14)
        self.stripes(b, 0, 20, 1)
        self.stripes(b, CARD_H - 20, CARD_H, 1)
        self.film_band(b, ph["x"] - 22, ph["y"] - 38, ph["x"] + ph["w"] + 22, ph["y"] + ph["h"] + 38, 1, vertical=False)
        w = b.runs(48, 100, [("motio", "black", 62, green)], "l")
        b.text(48 + w + 2, 100, ".", "black", 62, red, "lm")
        b.text(52, 182, "inbox", "hand", 44, red, "lm")
        # A postage stamp for the page number.
        sx0, sy0, sx1, sy1 = 54, 380, 186, 512
        b.rect(sx0, sy0, sx1, sy1, fill=rgba("#f7f1e6"))
        for i in range(12):
            for x, y in ((sx0 + 6 + i * 11, sy0), (sx0 + 6 + i * 11, sy1), (sx0, sy0 + 6 + i * 11), (sx1, sy0 + 6 + i * 11)):
                b.circle(x, y, 3.2, fill=cream)
        b.rect(sx0 + 10, sy0 + 10, sx1 - 10, sy1 - 10, outline=red, width=2)
        b.text((sx0 + sx1) / 2, sy0 + 26, "PAGE", "sans-b", 14, red)
        self.postmark(t, 330, 330, 62, 1.6)
        self.bow(t, ph["x"] + ph["w"] + 4, ph["y"] - 26, 1.3)
        for cx, cy, r in ((250, 480, 34), (306, 508, 16), (350, 470, 12)):
            star(t, cx, cy, r, outline=red, width=3, turn=-8)
        border(t, ph, rgba(self.film), 2)


STYLES = [Headline(), Receipt(), Ticket(), Boarding(), Airmail()]


def render(W, H, holes, draw):
    base, top = Canvas(W, H), Canvas(W, H)
    draw(base, top)
    out = base.shrink()
    d = ImageDraw.Draw(out)
    for f in holes:
        d.rectangle([f["x"], f["y"], f["x"] + f["w"] - 1, f["y"] + f["h"] - 1], fill=(0, 0, 0, 0))
    return Image.alpha_composite(out, top.shrink())


def save(img, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)
    return path.stat().st_size


def camel(*parts):
    words = "-".join(parts).split("-")
    return words[0] + "".join(w.title() for w in words[1:])


# Picture templates made elsewhere (in app/assets/phototemp), fitted for motio: trimmed to the artwork,
# scaled to the layout's width, and their see-through holes found. Each goes only with layouts that have
# the same number of photos; the sheet keeps the artwork's own shape, and photos are taken in the holes' shape.
IMPORTED = [
    dict(id="denimstar", name="Denim Star", paper="#22355e", ink="#ffffff",
         strips={"three": "strips/star.png", "square": "strips/star.png"},
         flip="flip/star.png", number=dict(x=62, y=522, font="bold 22px 'Segoe Print', 'Comic Sans MS', cursive", color="#ffffff")),
    dict(id="cards", name="Trading Cards", paper="#ffffff", ink="#222222",
         strips={"double": "strips/pokemon2.png", "grid": "strips/pokwmon4.png"}),
]


def trimmed(path):
    img = Image.open(OUT / path).convert("RGBA")
    a = np.array(img)[..., 3] > 20
    ys, xs = np.where(a)
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def holes(img, count):
    """The see-through areas enclosed by the artwork, largest `count`, top to bottom then left to right."""
    from scipy import ndimage

    clear = np.array(img)[..., 3] < 20
    labels, _ = ndimage.label(clear)
    H, W = clear.shape
    found = []
    for sl in ndimage.find_objects(labels):
        y, x = sl
        if y.start == 0 or x.start == 0 or y.stop == H or x.stop == W:
            continue  # the outside, not a hole
        found.append({"x": x.start, "y": y.start, "w": x.stop - x.start, "h": y.stop - y.start})
    found = sorted(found, key=lambda f: f["w"] * f["h"], reverse=True)[:count]
    if len(found) != count:
        raise SystemExit(f"expected {count} holes, found {len(found)}")
    rows = sorted(found, key=lambda f: f["y"])
    out, row = [], []
    for f in rows:  # group into rows, then left to right
        if row and f["y"] > row[0]["y"] + row[0]["h"] / 2:
            out += sorted(row, key=lambda g: g["x"])
            row = []
        row.append(f)
    return out + sorted(row, key=lambda g: g["x"])


def boxes(frames):
    return ", ".join(f'{{ x: {f["x"]}, y: {f["y"]}, w: {f["w"]}, h: {f["h"]} }}' for f in frames)


def flip_entry(var, ph, n):
    return f'    flip: {{ src: {var}.src, photo: {{ x: {ph["x"]}, y: {ph["y"]}, w: {ph["w"]}, h: {ph["h"]} }}, number: {{ x: {n["x"]}, y: {n["y"]}, font: "{n["font"]}", color: "{n["color"]}" }} }},'


def entry(id, name, paper, ink, strips, flip=None):
    return "\n".join([f"  {id}: {{", f'    name: "{name}",', f'    paper: "{paper}",', f'    ink: "{ink}",', "    strips: {", *strips, "    },", *([flip] if flip else []), "  },"])


def main():
    imports, entries, total = [], [], 0
    for st in STYLES:
        strips = []
        for lid, W, H, count, cols, ratio in LAYOUTS:
            s = min(W / 600, H / 1400)
            frames = place(W, H, count, cols, ratio, s, **st.spacing)
            img = render(W, H, frames, lambda b, t: st.strip(b, t, W, H, frames, s))
            total += save(img, OUT / "strips" / f"{st.id}-{lid}.png")
            var = camel(st.id, lid)
            imports.append(f'import {var} from "@/app/assets/phototemp/strips/{st.id}-{lid}.png";')
            strips.append(f"      {lid}: {{ src: {var}.src, w: {W}, h: {H}, frames: [{boxes(frames)}] }},")
        ph = st.flip_photo
        img = render(CARD_W, CARD_H, [ph], lambda b, t: st.flip(b, t, ph))
        total += save(img, OUT / "flip" / f"{st.id}.png")
        var = camel(st.id, "flip")
        imports.append(f'import {var} from "@/app/assets/phototemp/flip/{st.id}.png";')
        entries.append(entry(st.id, st.name, st.paper_c, st.ink_c, strips, flip_entry(var, ph, st.number)))
        print(f"{st.id}: done")

    for t in IMPORTED:
        strips, made = [], {}  # one picture per source and width, shared by the layouts that use it
        for lid, source in t["strips"].items():
            W, count = next((w, c) for l, w, h, c, cols, r in LAYOUTS if l == lid)
            if (source, W) not in made:
                art = trimmed(source)
                H = round(W * art.height / art.width)
                img = art.resize((W, H), Image.LANCZOS)
                frames = holes(img, count)
                name = f"{t['id']}-{lid}"
                total += save(img, OUT / "strips" / f"{name}.png")
                var = camel(name)
                imports.append(f'import {var} from "@/app/assets/phototemp/strips/{name}.png";')
                made[(source, W)] = (var, H, frames)
            var, H, frames = made[(source, W)]
            strips.append(f"      {lid}: {{ src: {var}.src, w: {W}, h: {H}, frames: [{boxes(frames)}] }},")
        flip = None
        if t.get("flip"):
            art = trimmed(t["flip"])
            k = min(CARD_W / art.width, CARD_H / art.height)  # the whole picture on the page, centred
            art = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
            img = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
            img.alpha_composite(art, ((CARD_W - art.width) // 2, (CARD_H - art.height) // 2))
            ph = holes(img, 1)[0]
            total += save(img, OUT / "flip" / f"{t['id']}.png")
            var = camel(t["id"], "flip")
            imports.append(f'import {var} from "@/app/assets/phototemp/flip/{t["id"]}.png";')
            flip = flip_entry(var, ph, t["number"])
        entries.append(entry(t["id"], t["name"], t["paper"], t["ink"], strips, flip))
        print(f"{t['id']}: done")

    ts = "\n".join(
        [
            "// Made by scripts/make-templates.py, which also draws or fits the pictures. Change that script, not this file.",
            "// Each template is a picture with see-through holes; the photos go in the holes, the picture on top.",
            "// A template has its own sheet size (w, h) and photo spots for each layout it suits; photos are taken in the",
            "// holes' shape. It is offered only for those layouts, and for the flipbook only if it has a `flip` page.",
            "",
            *imports,
            "",
            "export type Box = { x: number; y: number; w: number; h: number };",
            "export type Template = {",
            "  name: string;",
            "  paper: string;",
            "  ink: string;",
            "  strips: Partial<Record<string, { src: string; w: number; h: number; frames: Box[] }>>;",
            "  flip?: { src: string; photo: Box; number: { x: number; y: number; font: string; color: string } };",
            "};",
            "",
            "export const TEMPLATES: Record<string, Template> = {",
            *entries,
            "};",
            "",
        ]
    )
    (ROOT / "lib" / "templates.ts").write_text(ts, encoding="utf-8", newline="\n")
    print(f"wrote {total / 1e6:.1f} MB of pictures and lib/templates.ts")


if __name__ == "__main__":
    main()
