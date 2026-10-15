#!/usr/bin/env python3
"""Generate the fixed raster backdrop shared by Android and WebGL fixtures."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SCALE = 3.5
WIDTH, HEIGHT = 1440, 840
OUTPUT = Path(__file__).resolve().parents[2] / "assets" / "images" / "liquid-glass-reference-fixture.png"
image = Image.new("RGB", (WIDTH, HEIGHT), (231, 238, 247))
draw = ImageDraw.Draw(image)

cell = round(16 * SCALE)
for y in range(0, HEIGHT, cell):
    for x in range(0, WIDTH, cell):
        if ((x // cell) + (y // cell)) % 2 == 0:
            draw.rectangle((x, y, min(x + cell - 1, WIDTH - 1), min(y + cell - 1, HEIGHT - 1)), fill=(159, 177, 199))
for x_dp, color in [(32, (235, 64, 80)), (92, (60, 180, 90)), (152, (55, 110, 230)), (212, (248, 190, 45)), (272, (170, 70, 210)), (332, (35, 190, 205)), (392, (245, 115, 40))]:
    x = round(x_dp * SCALE)
    half = round(2.5 * SCALE)
    draw.rectangle((x - half, 0, x + half - 1, HEIGHT - 1), fill=color)
for y_dp, color in [(24, (35, 40, 50)), (76, (255, 255, 255)), (128, (25, 75, 145)), (180, (240, 115, 80)), (228, (35, 40, 50))]:
    y = round(y_dp * SCALE)
    half = round(2.5 * SCALE)
    draw.rectangle((0, y - half, WIDTH - 1, y + half - 1), fill=color)

font = None
for path in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/Supplemental/Arial Unicode.ttf", "/System/Library/Fonts/SFNS.ttf"):
    try:
        font = ImageFont.truetype(path, round(19 * SCALE))
        break
    except OSError:
        continue
if font:
    draw.text((round(20 * SCALE), round(35 * SCALE)), "Glass / SDF / RGB 0123456789", font=font, fill=(15, 22, 35))
    draw.text((round(20 * SCALE), round(142 * SCALE)), "NewHu  ·  routeScene  ·  120Hz", font=font, fill=(250, 250, 250))

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
image.save(OUTPUT, optimize=True)
print(OUTPUT)
