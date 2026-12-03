"""Generate Voxel Pixel assets for MuseBox v0.2.0 (Windows).

Renders each account initial as a wall of 3D voxel cubes (5x7 pixel font):
front face = base colour, top face = lighter, right face = darker, drawn
only on the silhouette edges so adjacent cubes read as individual blocks.
Deterministic colour PER LETTER (not per slot): Ferri's 7 letters get
fixed distinct colours; any other letter falls back to a 10-colour palette
indexed by letter code, so a new account's colour is predictable from
its initial. Also renders the "MUSEBOX" wordmark, the brand "M" logo and
the Windows app icon (white voxel M on a dark rounded square).

Outputs:
  renderer/voxels/<A-Z>.png, renderer/voxels/default.png
  renderer/voxels/wordmark.png, renderer/voxels/logo-m.png
  build/icon.png, build/icon.ico
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VOX_DIR = os.path.join(ROOT, "renderer", "voxels")
BUILD_DIR = os.path.join(ROOT, "build")

# 5x7 pixel font, uppercase A-Z.
FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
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
}

# Fixed colours for the letters Ferri actually uses (must match main.js).
LETTER_COLORS = {
    "K": "#22C55E",  # Koncoku — green
    "P": "#EC4899",  # Paijo — pink
    "L": "#F97316",  # Lotus — orange
    "B": "#8B5CF6",  # Bio / Boz Midzign — purple
    "F": "#06B6D4",  # Fuji — cyan
    "J": "#EF4444",  # JM / Jos Group — red
    "T": "#14B8A6",  # Tempe / Tia — teal
}
# Fallback palette for any other initial: deterministic by letter code.
FALLBACK_PALETTE = [
    "#EF4444", "#F59E0B", "#3B82F6", "#22C55E", "#8B5CF6",
    "#EC4899", "#F97316", "#06B6D4", "#84CC16", "#14B8A6",
]


def letter_color(ch):
    if ch in LETTER_COLORS:
        return LETTER_COLORS[ch]
    if "A" <= ch <= "Z":
        return FALLBACK_PALETTE[(ord(ch) - 65) % len(FALLBACK_PALETTE)]
    return "#3B82F6"


def hex2rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def shade(rgb, factor):
    """factor > 0 lightens toward white, < 0 darkens toward black."""
    if factor >= 0:
        return tuple(int(c + (255 - c) * factor) for c in rgb)
    return tuple(int(c * (1 + factor)) for c in rgb)


def draw_cube_wall(d, grid, ox, oy, s, dep, base, light, dark, gap=0, flat=False):
    """Draw a voxel wall. `grid` is a list of 7 strings of '0'/'1'.
    Front faces get a small gap so blocks read individually; top/right
    3D faces are drawn only where the neighbour cell is empty.
    With flat=True only the front faces are drawn (pure pixel font)."""
    rows, cols = len(grid), len(grid[0])

    def on(c, r):
        return 0 <= c < cols and 0 <= r < rows and grid[r][c] == "1"

    for r in range(rows):
        for c in range(cols):
            if not on(c, r):
                continue
            x, y = ox + c * s, oy + r * s
            if flat:
                d.rectangle([x + gap, y + gap, x + s - gap, y + s - gap], fill=base)
                continue
            # top face (only if nothing above)
            if not on(c, r - 1):
                d.polygon([(x + gap, y + gap), (x + gap + dep, y + gap - dep),
                           (x + s - gap + dep, y + gap - dep), (x + s - gap, y + gap)],
                          fill=light)
            # right face (only if nothing to the right)
            if not on(c + 1, r):
                d.polygon([(x + s - gap, y + gap), (x + s - gap + dep, y + gap - dep),
                           (x + s - gap + dep, y + s - gap - dep), (x + s - gap, y + s - gap)],
                          fill=dark)
            # front face
            d.rectangle([x + gap, y + gap, x + s - gap, y + s - gap], fill=base)


def render_text(text, colors, s=42, dep=15, gap=2, ss=3, shadow=True, gap_cells=1, flat=False):
    """Render a word in voxel capitals. `colors` maps each char to a hex
    colour (same colour for the whole word is fine). Returns a PIL image
    (transparent, supersampled then downscaled)."""
    letter_w, letter_h = 5, 7
    n = len(text)
    w_cells = n * letter_w + (n - 1) * gap_cells
    W = (w_cells * s + dep) * ss
    H = (letter_h * s + dep) * ss
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    ox, oy = dep * ss, dep * ss  # leave room for top faces at the top edge

    if shadow:
        sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(sh)
        for i, ch in enumerate(text):
            grid = FONT[ch]
            x0 = ox + i * (letter_w + gap_cells) * s
            for r in range(letter_h):
                for c in range(letter_w):
                    if grid[r][c] == "1":
                        sd.rectangle([x0 + c * s + 4 * ss, oy + r * s + 6 * ss,
                                      x0 + (c + 1) * s + 4 * ss, oy + (r + 1) * s + 6 * ss],
                                     fill=(0, 0, 0, 90))
        img = Image.alpha_composite(img, sh)
        d = ImageDraw.Draw(img)

    for i, ch in enumerate(text):
        base = hex2rgb(colors[ch])
        draw_cube_wall(d, FONT[ch],
                       ox + i * (letter_w + gap_cells) * s, oy,
                       s * ss, dep * ss, base,
                       shade(base, 0.45), shade(base, -0.35), gap * ss,
                       flat=flat)
    return img.resize((W // ss, H // ss), Image.LANCZOS)


def render_letter(ch, out_path, size=240, s=26, dep=10):
    color = letter_color(ch)
    img = render_text(ch, {ch: color}, s=s, dep=dep, gap=1, ss=3)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    canvas.save(out_path)
    return color


def render_wordmark(out_path):
    """Wordmark "MuseBox" as chunky pixel blocks (flat, like the mockup).
    Rendered from DejaVu Sans Bold, downscaled to a 22px-tall binary
    mask, then redrawn as blocks. The 5x7 voxel treatment is kept for
    the single-letter avatars, where it reads clearly; at wordmark size
    a single colour + 3D faces merged into an unreadable band, so the
    flat pixel form is used here instead."""
    try:
        font = ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 300)
    except Exception:
        font = ImageFont.load_default()
    tmp = Image.new("L", (1400, 400), 0)
    d = ImageDraw.Draw(tmp)
    d.text((10, 10), "MuseBox", font=font, fill=255)
    tmp = tmp.crop(tmp.getbbox())
    mh = 22
    mw = int(tmp.width * mh / tmp.height)
    mask = tmp.resize((mw, mh), Image.LANCZOS).point(lambda p: 255 if p > 110 else 0)
    B, GAP = 12, 2
    out = Image.new("RGBA", (mw * (B + GAP) + GAP, mh * (B + GAP) + GAP), (0, 0, 0, 0))
    od = ImageDraw.Draw(out)
    px = mask.load()
    for y in range(mh):
        for x in range(mw):
            if px[x, y]:
                od.rectangle([GAP + x * (B + GAP), GAP + y * (B + GAP),
                              GAP + x * (B + GAP) + B, GAP + y * (B + GAP) + B],
                             fill=(233, 237, 245, 255))
    out.save(out_path)
    return out.size


def render_default(out_path, size=240):
    """Fallback avatar: a 3x3 block of neutral cubes (no letter)."""
    s, dep, ss = 26, 10, 3
    base = hex2rgb("#64748B")
    W = H = (3 * s + dep) * ss
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    grid = ["111", "111", "111"]
    draw_cube_wall(d, grid, dep * ss, dep * ss, s * ss, dep * ss,
                   base, shade(base, 0.45), shade(base, -0.35), 1 * ss)
    img = img.resize((W // ss, H // ss), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    canvas.save(out_path)


def main():
    os.makedirs(VOX_DIR, exist_ok=True)
    os.makedirs(BUILD_DIR, exist_ok=True)  # v0.3.0-fix: build/ belum ada di checkout baru (CI) -> icon.png gagal ditulis
    for ch in sorted(FONT):
        color = render_letter(ch, os.path.join(VOX_DIR, f"{ch}.png"))
        print(f"  {ch}.png  {color}")
    render_default(os.path.join(VOX_DIR, "default.png"))
    print("  default.png  #64748B")

    # Wordmark "MuseBox": flat pixel blocks (see render_wordmark).
    print(f"  wordmark.png  {render_wordmark(os.path.join(VOX_DIR, 'wordmark.png'))}")

    # Brand logo "M" in Muse blue.
    logo = render_text("M", {"M": "#3B82F6"}, s=26, dep=10, gap=1, ss=3)
    canvas = Image.new("RGBA", (240, 240), (0, 0, 0, 0))
    canvas.alpha_composite(logo, ((240 - logo.width) // 2, (240 - logo.height) // 2))
    canvas.save(os.path.join(VOX_DIR, "logo-m.png"))
    print(f"  logo-m.png  {canvas.size}")

    # Windows app icon: white voxel M on a dark rounded square.
    S = 512
    icon = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(icon)
    d.rounded_rectangle([8, 8, S - 8, S - 8], radius=96, fill=(15, 17, 21, 255))
    m = render_text("M", {"M": "#FFFFFF"}, s=46, dep=16, gap=1, ss=2)
    icon.alpha_composite(m, ((S - m.width) // 2, (S - m.height) // 2 - 6))
    icon.save(os.path.join(BUILD_DIR, "icon.png"))
    icon.save(os.path.join(BUILD_DIR, "icon.ico"),
              sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
    print(f"  build/icon.png + build/icon.ico  {icon.size}")


if __name__ == "__main__":
    main()
