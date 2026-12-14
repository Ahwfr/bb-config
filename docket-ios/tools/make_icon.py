#!/usr/bin/env python3
"""Draws the 1024x1024 app icon (needs Pillow)."""
import pathlib
from PIL import Image, ImageDraw
root = pathlib.Path(__file__).resolve().parent.parent
S = 2048
im = Image.new('RGB', (S, S), (30, 26, 24))
d = ImageDraw.Draw(im)
m = int(S * .2); r = int(S * .17)
d.rounded_rectangle([m, int(m * 1.05), S - m, int(S - m * 1.05)], radius=r, fill=(238, 106, 44))
w = int(S * .07)
pts = [(S * .34, S * .51), (S * .45, S * .62), (S * .67, S * .39)]
cream = (255, 250, 244)
d.line(pts, fill=cream, width=w, joint='curve')
for x, y in (pts[0], pts[-1]):
    d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=cream)
im = im.resize((1024, 1024), Image.LANCZOS)
out = root / 'Docket' / 'Assets.xcassets' / 'AppIcon.appiconset' / 'icon-1024.png'
out.parent.mkdir(parents=True, exist_ok=True)
im.save(out)
print('wrote', out)
