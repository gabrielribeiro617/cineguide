# Regenera os ícones do app (requer Pillow): python3 scripts/make-icons.py
import math, os
from PIL import Image, ImageDraw
def icon(size, maskable=False):
    S = size * 4; im = Image.new('RGBA', (S, S), (15, 10, 12, 255)); d = ImageDraw.Draw(im)
    for y in range(S): d.line([(0, y), (S, y)], fill=(124, 21, 38, int(60 * (1 - y / S))))
    r = S * (0.58 if maskable else 0.78) / 2; c = S / 2
    d.ellipse([c - r, c - r, c + r, c + r], outline=(212, 169, 79, 255), width=int(S * 0.035))
    for i in range(6):
        a = math.radians(60 * i - 90); hx = c + math.cos(a) * r * 0.62; hy = c + math.sin(a) * r * 0.62; hr = r * 0.17
        d.ellipse([hx - hr, hy - hr, hx + hr, hy + hr], fill=(212, 169, 79, 255))
    cr = r * 0.16; d.ellipse([c - cr, c - cr, c + cr, c + cr], fill=(179, 36, 58, 255))
    return im.resize((size, size), Image.LANCZOS)
os.makedirs('www/icons', exist_ok=True)
icon(192).save('www/icons/icon-192.png'); icon(512).save('www/icons/icon-512.png')
icon(512, True).save('www/icons/maskable-512.png'); icon(180).save('www/icons/apple-touch-icon.png')
