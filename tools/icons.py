"""Dessine le logo (un cartable) et génère toutes les icônes. Usage : python fo/tools/icons.py (demande Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

FO = Path(__file__).resolve().parents[1]
BO = FO.parent / 'bo'
RES = FO / 'android/app/src/main/res'
NAVY, YELLOW, DEEP, PALE, CLEAR = '#0E2A4D', '#FFD23F', '#F2B705', '#DCE9F7', (0, 0, 0, 0)

def bag(size):
    """Cartable seul, fond transparent, dessiné sur une grille de 100."""
    k = 4 * size / 100
    im = Image.new('RGBA', (int(4 * size),) * 2, CLEAR)
    d = ImageDraw.Draw(im)
    box = lambda x0, y0, x1, y1: [x0 * k, y0 * k, x1 * k, y1 * k]
    rr = lambda b, r, fill, **o: d.rounded_rectangle(box(*b), r * k, fill=fill, **o)
    rr((34, 6, 66, 34), 11, None, outline=PALE, width=int(6 * k))        # poignée
    rr((8, 22, 92, 92), 13, DEEP)                                         # corps
    rr((8, 22, 92, 62), 13, YELLOW)                                       # rabat
    for x in (24, 66):                                                    # sangles
        rr((x, 22, x + 10, 70), 2, NAVY)
        rr((x - 2, 58, x + 12, 73), 3, PALE)
        rr((x + 2.5, 62, x + 7.5, 69), 1.5, NAVY)
    d.line([(41 * k, 43 * k), (48 * k, 50 * k), (60 * k, 35 * k)], fill=NAVY, width=int(5.5 * k), joint='curve')  # coche : travail fait
    for x, y in ((41, 43), (60, 35)):
        d.ellipse(box(x - 2.7, y - 2.7, x + 2.7, y + 2.7), fill=NAVY)
    return im.resize((size, size), Image.LANCZOS)

def canvas(w, h, bg, share):
    im = Image.new('RGBA', (w, h), bg)
    b = bag(round(min(w, h) * share))
    im.alpha_composite(b, ((w - b.width) // 2, (h - b.height) // 2))
    return im

def masked(size, radius):
    m = Image.new('L', (size * 4,) * 2, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius * size * 4, fill=255)
    im = canvas(size, size, NAVY, .62)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im

for size, name in ((192, 'icon192.png'), (512, 'icon512.png'), (64, 'favicon.png')):
    canvas(size, size, NAVY, .64).convert('RGB').save(FO / 'public' / name, optimize=True)
canvas(192, 192, NAVY, .64).convert('RGB').save(BO / 'public/icon192.png', optimize=True)
canvas(64, 64, NAVY, .64).convert('RGB').save(BO / 'public/favicon.png', optimize=True)
canvas(48, 48, NAVY, .7).convert('RGB').save(BO / 'public/favicon.ico')
for f in RES.glob('mipmap-*/*.png'):
    s = Image.open(f).width
    if 'foreground' in f.name: im = canvas(s, s, CLEAR, .42)  # zone sûre des icônes adaptatives
    else: im = masked(s, .5 if 'round' in f.name else .2)
    im.save(f, optimize=True)
for f in RES.glob('drawable*/splash.png'):
    w, h = Image.open(f).size
    canvas(w, h, NAVY, .34).convert('RGB').save(f, optimize=True)
