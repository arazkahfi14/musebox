#!/usr/bin/env python3
"""Generate Voxel Pixel avatar assets for MuseBox v0.2.0.

Each letter A-Z (plus digits 0-9 and a "?" fallback) is rendered as a
5x7 block-letter made of small oblique cubes (front face = base colour,
top face = lighter, right face = darker) -- the Minecraft-style voxel
look from the chosen concept #3 mockup.

Colour system (deterministic PER LETTER, not per slot):
    hue = (letter_index * 137.508) % 360   (golden angle -> max spread)
    saturation 0.85, value 0.92 (even index) / 0.82 (odd index, for extra
    separation between near neighbours such as K purple vs P violet).
Any new account gets its colour from its first letter alone, so the
colour is predictable from the name. The full table is written to
voxel_palette.txt next to this script.

Outputs (all real PNG files, no placeholders):
  - app/src/main/res/drawable/avatar_<a-z,0-9>.png  (176x176)
  - app/src/main/res/drawable/avatar_default.png    ("?", 176x176)
  - app/src/main/res/mipmap-<dpi>/ic_launcher.png   (voxel M on dark tile)
Run: python3 tools/gen_voxel_assets.py
"""
import colorsys
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "app", "src", "main", "res")

# 5x7 pixel font, one row per string, '#' = filled cell.
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
}


def letter_color(ch):
    """Deterministic vivid colour for one letter/digit (golden angle)."""
    if ch == "?":
        return (0x8A, 0x93, 0x9E)  # neutral grey for the fallback
    idx = ord(ch) - ord("A") if ch.isalpha() else 26 + int(ch)
    hue = (idx * 137.508) % 360.0
    value = 0.92 if idx % 2 == 0 else 0.82
    r, g, b = colorsys.hsv_to_rgb(hue / 360.0, 0.85, value)
    return (round(r * 255), round(g * 255), round(b * 255))


def shade(rgb, factor):
    return tuple(max(0, min(255, round(c * factor))) for c in rgb)


def draw_cube(draw, x, y, s, dx, dy, base):
    """One oblique cube: front square + lighter top + darker right side."""
    top = shade(base, 1.28)
    side = shade(base, 0.60)
    edge = shade(base, 0.72)
    # Right face first (it sits behind the front of the cube to its right).
    draw.polygon([(x + s, y), (x + s + dx, y - dy),
                  (x + s + dx, y + s - dy), (x + s, y + s)], fill=side)
    # Top face.
    draw.polygon([(x, y), (x + dx, y - dy),
                  (x + s + dx, y - dy), (x + s, y)], fill=top)
    # Front face + thin darker edge so cubes read individually.
    draw.rectangle([x, y, x + s, y + s], fill=base, outline=edge)


def render_letter(ch, size=176, cube=None):
    """Render one voxel letter on a transparent canvas, return PIL Image."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    grid = FONT[ch]
    if cube is None:
        cube = max(8, (size - 28) // 7)
    s = cube
    dx = dy = max(3, round(s * 0.35))
    w = 5 * s + dx
    h = 7 * s + dy
    ox = (size - w) // 2
    oy = (size - h) // 2
    base = letter_color(ch)
    # Occlusion order for oblique cubes: bottom rows first, right cols first.
    for row in range(6, -1, -1):
        for col in range(4, -1, -1):
            if grid[row][col] == "1":
                draw_cube(draw, ox + col * s, oy + row * s, s, dx, dy, base)
    return img


def rounded_tile(size, bg, radius_ratio=0.22):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    r = int(size * radius_ratio)
    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=bg)
    return img


def main():
    drawable = os.path.join(RES, "drawable")
    os.makedirs(drawable, exist_ok=True)

    palette_lines = ["MuseBox voxel palette -- colour per first letter (golden angle):"]
    for ch in sorted(FONT):
        img = render_letter(ch, 176)
        name = "avatar_default.png" if ch == "?" else "avatar_%s.png" % ch.lower()
        img.save(os.path.join(drawable, name))
        c = letter_color(ch)
        palette_lines.append("  %s  #%02X%02X%02X" % (ch, c[0], c[1], c[2]))
    print("avatars: %d PNGs -> %s" % (len(FONT), drawable))

    # Launcher icon: voxel M (MuseBox) centred on a dark rounded tile.
    tile_bg = (0x17, 0x1A, 0x21, 0xFF)
    for dpi, px in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                    ("xxhdpi", 144), ("xxxhdpi", 192)]:
        d = os.path.join(RES, "mipmap-" + dpi)
        os.makedirs(d, exist_ok=True)
        icon = rounded_tile(px, tile_bg)
        m = render_letter("M", px, cube=max(8, (px * 62 // 100) // 7))
        # render_letter centres the letter in its own canvas; paste centred.
        icon.alpha_composite(m, (0, 0))
        icon.save(os.path.join(d, "ic_launcher.png"))
        print("launcher: mipmap-%s/ic_launcher.png (%dx%d)" % (dpi, px, px))

    # Header logo: reuse the voxel M avatar at higher res for crispness.
    render_letter("M", 192).save(os.path.join(drawable, "ic_m_voxel.png"))
    print("header logo: drawable/ic_m_voxel.png (192x192)")

    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                           "voxel_palette.txt"), "w") as f:
        f.write("\n".join(palette_lines) + "\n")
    print("palette: tools/voxel_palette.txt")


if __name__ == "__main__":
    main()
