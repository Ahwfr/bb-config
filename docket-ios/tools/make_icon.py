#!/usr/bin/env python3
"""Draws the app icons (needs Pillow): 1024 for the iPhone app, 180/192/512 for the web app."""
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
big = im.resize((1024, 1024), Image.LANCZOS)
out = root / 'Docket' / 'Assets.xcassets' / 'AppIcon.appiconset' / 'icon-1024.png'
out.parent.mkdir(parents=True, exist_ok=True)
big.save(out)
pub = root / 'server' / 'public'
pub.mkdir(parents=True, exist_ok=True)
for n in (180, 192, 512):
    im.resize((n, n), Image.LANCZOS).save(pub / ('icon-%d.png' % n))
res = root / 'android' / 'app' / 'src' / 'main' / 'res'
for d, n in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
    o = res / ('mipmap-' + d); o.mkdir(parents=True, exist_ok=True)
    im.resize((n, n), Image.LANCZOS).save(o / 'ic_launcher.png')
dk = root / 'desktop' / 'build'; dk.mkdir(parents=True, exist_ok=True)
im.resize((512, 512), Image.LANCZOS).save(dk / 'icon.png')
print('wrote icons')
