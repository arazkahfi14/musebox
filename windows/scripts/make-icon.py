"""Generate build/icon.png (512) + build/icon.ico for Muse Multi-Account Desktop.
Simple flat mark: dark rounded square, blue gradient tile, white bold M."""
from PIL import Image, ImageDraw, ImageFont

S = 512
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# Dark rounded-square background
d.rounded_rectangle([8, 8, S - 8, S - 8], radius=96, fill=(15, 17, 21, 255))

# Blue gradient tile (vertical), slightly rotated feel via two-tone
tile = Image.new("RGBA", (300, 300), (0, 0, 0, 0))
td = ImageDraw.Draw(tile)
for y in range(300):
    t = y / 299
    r = int(59 + (29 - 59) * t)
    g = int(130 + (78 - 130) * t)
    b = int(246 + (216 - 246) * t)
    td.line([(0, y), (300, y)], fill=(r, g, b, 255))
tile = tile.rotate(-4, resample=Image.BICUBIC, expand=False)
mask = Image.new("L", (300, 300), 0)
md = ImageDraw.Draw(mask)
md.rounded_rectangle([0, 0, 300, 300], radius=64, fill=255)
img.paste(tile, (106, 106), mask)

d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 190)
except Exception:
    font = ImageFont.load_default()
d.text((256, 268), "M", font=font, fill=(255, 255, 255, 255), anchor="mm")

img.save("build/icon.png")
ico = img.copy()
ico.save("build/icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print("icon written")
