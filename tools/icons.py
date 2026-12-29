"""Génère toutes les icônes : le drapeau du Gabon (tools/drapeau.png, le même qu'Ardoise241) et le nom de l'application. Usage : python fo/tools/icons.py (demande Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FO = Path(__file__).resolve().parents[1]
BO = FO.parent / 'bo'
RES = FO / 'android/app/src/main/res'
NAVY = '#0E2A4D'
FONT = 'C:/Windows/Fonts/segoeuib.ttf'

def write(im, text, width, y, fill, edge):
    """Texte centré, à la largeur voulue (parts du côté du logo)."""
    s = im.width
    font = ImageFont.truetype(FONT, 100)
    font = ImageFont.truetype(FONT, round(100 * width * s / font.getlength(text)))
    ImageDraw.Draw(im).text((s / 2, y * s), text, font=font, fill=fill, anchor='mm', stroke_width=round(s * .006), stroke_fill=edge)

def logo(small):
    im = Image.open(FO / 'tools/drapeau.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)
    if small: # onglet du navigateur : seul « 241 » reste lisible
        write(im, '241', .9, .47, NAVY, NAVY)
    else:
        write(im, 'Cartable', .86, .43, NAVY, NAVY)
        write(im, '241', .5, .78, 'white', '#0B4F86')
    return im

SOURCE, SMALL = logo(False), logo(True)

def flag(size):
    return (SMALL if size <= 64 else SOURCE).resize((size, size), Image.LANCZOS)

def rounded(size, radius):
    m = Image.new('L', (size * 4,) * 2, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius * size * 4, fill=255)
    im = SOURCE.resize((size, size), Image.LANCZOS).convert('RGBA')
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    return im

def adaptive(size):
    """Android ne montre que les deux tiers du centre : le drapeau y tient en entier, ses bords sont prolongés autour."""
    inner = round(size * .68)
    at = (size - inner) // 2
    im, end = SOURCE.resize((inner, inner), Image.LANCZOS), at + inner
    out = Image.new('RGB', (size, size))
    out.paste(im, (at, at))
    out.paste(out.crop((at, at, at + 1, end)).resize((at, inner)), (0, at))
    out.paste(out.crop((end - 1, at, end, end)).resize((size - end, inner)), (end, at))
    out.paste(out.crop((0, at, size, at + 1)).resize((size, at)), (0, 0))
    out.paste(out.crop((0, end - 1, size, end)).resize((size, size - end)), (0, end))
    return out

for size, name in ((192, 'icon192.png'), (512, 'icon512.png'), (64, 'favicon.png')):
    flag(size).save(FO / 'public' / name, optimize=True)
flag(192).save(BO / 'public/icon192.png', optimize=True)
flag(64).save(BO / 'public/favicon.png', optimize=True)
flag(48).save(BO / 'public/favicon.ico')
for f in RES.glob('mipmap-*/*.png'):
    s = Image.open(f).width
    im = adaptive(s) if 'foreground' in f.name else rounded(s, .5 if 'round' in f.name else .2)
    im.save(f, optimize=True)
for f in RES.glob('drawable*/splash.png'):
    w, h = Image.open(f).size
    im = Image.new('RGB', (w, h), NAVY)
    logo = rounded(round(min(w, h) * .34), .2)
    im.paste(logo, ((w - logo.width) // 2, (h - logo.height) // 2), logo)
    im.save(f, optimize=True)
