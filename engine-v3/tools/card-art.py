"""Ilustracje kart [57g]: folder PNG od grafika -> assets/cards/ (poza gitem).

  python tools/card-art.py <folder z PNG i LISTA.md> [folder wyjściowy] [folder z ramkami]

Ramki (ramka-*.png), tło albumu i tło stołu bierze domyślnie z docs/karty/grafiki obok folderu grafik.

Nazwa pliku to identyfikator karty. Super Rare: ID-tlo.png i ID-postac.png, a położenie
warstw z tabeli „Nakładanie warstw Super Rare” w LISTA.md. Wymaga Pillow.
Z każdej ramki powstaje też ramka-*-holo.webp dla kart Holo.
"""
import colorsys, json, math, os, re, sys, tempfile
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

WIDTH = 600  # 2x szerokość okna w powiększeniu karty
CARD_W, CARD_H = 864, 1152  # makieta, w której LISTA.md podaje położenie warstw
BACKGROUNDS = ('album-ksiega', 'pole-bitwy')


def layers(text):
    """identyfikator -> położenie postaci [lewo, góra, szer., wys.] w % karty."""
    ids = {name.strip(): stem for stem, name in re.findall(r'^\| `([a-z0-9-]+)-tlo\.png` \|([^|]+)\|', text, re.M)}
    out = {}
    for row in re.findall(r'^\| ([^|`]+?) \| [\d, ]+ \| ([\d, ]+) \|\s*$', text, re.M):
        x, y, w, h = (int(v) for v in row[1].split(','))
        if row[0] in ids:
            out[ids[row[0]]] = [round(v, 2) for v in (100 * x / CARD_W, 100 * y / CARD_H, 100 * w / CARD_W, 100 * h / CARD_H)]
    return out


def save(src, dst, width):
    # webp dostaje datę źródła, więc każda podmiana (też na starszy plik) jest widoczna.
    stamp = src.stat().st_mtime_ns
    if dst.exists() and dst.stat().st_mtime_ns == stamp:
        return
    image = Image.open(src)
    image.thumbnail((width, width * 2), Image.LANCZOS)
    image.save(dst, 'WEBP', quality=82)
    os.utime(dst, ns=(stamp, stamp))


def gradient(size, color):
    """Gładki obraz RGB z funkcji color(x, y) dla x, y w 0..1."""
    small = Image.new('RGB', (96, 96))
    small.putdata([color(x / 95, y / 95) for y in range(96) for x in range(96)])
    return small.resize(size, Image.BILINEAR)


def pastel(x, y):
    return tuple(int(255 * v) for v in colorsys.hsv_to_rgb((x * 1.3 + y * 0.9) % 1, 0.55, 1))


def metal(dark, light):
    """Metaliczny błękitno-fiolet: skośne pasy światła i przejście w fiolet ku dołowi."""
    def color(x, y):
        shine = (0.5 + 0.5 * math.sin((x + y * 0.7) * 11)) ** 2
        return tuple(int(a + (b - a) * shine + violet * y) for a, b, violet in zip(dark, light, (16, -6, 4)))
    return color


def holo_frame(image, name):
    """Ramka Holo: czarne części, pasek typu i kółko many w ciemnym metalu, kolorowe pole w jasnym pryzmacie."""
    image = image.convert('RGBA')
    size = w, h = image.size
    evo, red = 'ewolucja' in name, name.endswith('czerwona')
    lum = image.convert('L')

    def box(left, top, right, bottom):
        return (round(w * left / 100), round(h * top / 100), round(w * right / 100), round(h * bottom / 100))

    def where(area, below=256):
        mask = Image.new('L', size)
        mask.paste(lum.crop(box(*area)).point(lambda v: 255 if v < below else 0), box(*area)[:2])
        return mask

    # Położenia paska i many jak --band-* i --mana-* w public/cards.css.
    band_top = 63.3 if red and not evo else 64.1 if red else 64.3 if evo and name.endswith('zolta') else 64.9 if name.endswith('zolta') else 64.7
    band_left = 13 if evo else 9.1 if red else 9.4
    band_end = 41.5 if red and not evo else 42 if red else 42.2
    mana_x = 49.8 if red and evo else 49.2 if red else 49.9
    mana_y = 93.8 if evo else 92.7 if red else 94.2
    art = (15.4, 14.9, 93.1, 61.8) if evo else (14.6, 14.1, 95.3, 62.8)

    dark = Image.new('L', size, 255)
    ImageDraw.Draw(dark).rectangle(box(4.8, 3.2, 95.2, 96.6), fill=0)
    for part in (where((0, 0, 19, 16), 20), where((band_left - 0.6, band_top - 0.5, band_end + 0.6, band_top + 3.4)),
                 ImageChops.subtract(where((art[0] - 1.4, art[1] - 1, art[2] + 1.4, art[3] + 1), 90), where(art))):
        dark = ImageChops.lighter(dark, part)
    if evo:  # klamra ewolucji razem ze srebrnymi skrzydełkami
        ImageDraw.Draw(dark).polygon([(w * x / 100, h * y / 100) for x, y in
                                      ((0, 57.5), (6, 60), (12.4, 62), (12.4, 69), (6, 71.5), (0, 73.8))], fill=255)

    shade = lum.point(lambda v: int(255 * (0.7 + 0.3 * v / 255)))
    field = ImageChops.multiply(gradient(size, pastel), Image.merge('RGB', (shade,) * 3))
    field = Image.composite(Image.new('RGB', size, 'white'), field, lum.point(lambda v: max(0, min(210, (v - 150) * 2))))

    detail = Image.merge('RGB', (lum.point(lambda v: int(v * 0.25)),) * 3)
    rim = ImageChops.subtract(dark, dark.filter(ImageFilter.MinFilter(5 if w > 600 else 3)))
    out = Image.composite(ImageChops.screen(gradient(size, metal((24, 30, 78), (78, 100, 182))), detail), field, dark)
    out.paste((160, 182, 250), mask=rim)

    # Kółko many: ten sam metal, ciemniejszy, z błyskiem u góry.
    circle = box(mana_x - 6.6, mana_y - 5, mana_x + 6.6, mana_y + 5)
    disc = Image.new('L', size)
    ImageDraw.Draw(disc).ellipse(circle, fill=255)
    out.paste(gradient(size, metal((8, 10, 36), (34, 46, 104))), mask=disc)
    ring = ImageDraw.Draw(out)
    ring.ellipse(circle, outline=(120, 146, 232), width=max(2, w // 200))
    cw, ch = circle[2] - circle[0], circle[3] - circle[1]
    glint = Image.new('L', size)
    ImageDraw.Draw(glint).ellipse((circle[0] + cw * 0.14, circle[1] + ch * 0.1, circle[0] + cw * 0.6, circle[1] + ch * 0.36), fill=200)
    out.paste((214, 228, 255), mask=glint.filter(ImageFilter.GaussianBlur(w / 220)))

    out.putalpha(image.getchannel('A'))
    return out


def build(source, target, frames=None):
    target.mkdir(parents=True, exist_ok=True)
    listing = source / 'LISTA.md'
    figures = layers(listing.read_text('utf-8')) if listing.exists() else {}
    files = {p.stem: p for p in source.glob('*.png') if re.fullmatch(r'[a-z0-9-]+', p.stem)}

    def convert(stem):
        save(files[stem], target / (stem + '.webp'), WIDTH)
        return int(files[stem].stat().st_mtime)

    manifest = {}
    for stem in sorted(files):
        if stem.endswith('-postac'):
            continue
        if stem.endswith('-tlo'):
            card = stem[:-4]
            if card + '-postac' not in files or card not in figures:
                print('POMINIĘTO', card, '- brak warstwy -postac albo wiersza w tabeli warstw', file=sys.stderr)
                continue
            manifest[card] = {'v': convert(stem) + convert(card + '-postac'), 'figure': figures[card]}
        elif stem == 'rewers':  # rewers zakrytej karty to nie karta, więc bez wpisu w manifeście
            convert(stem)
        else:
            manifest[stem] = {'v': convert(stem)}
    if frames and frames.is_dir():
        for src in [*frames.glob('ramka-*.png'), *(frames / (name + '.png') for name in BACKGROUNDS)]:
            if src.exists():
                save(src, target / (src.stem + '.webp'), 1344 if src.stem in BACKGROUNDS else CARD_W)
                if src.stem not in BACKGROUNDS:
                    holo = target / (src.stem + '-holo.webp')
                    with Image.open(target / (src.stem + '.webp')) as frame:
                        holo_frame(frame, src.stem).save(holo, 'WEBP', quality=86)
    else:
        print('BEZ RAMEK: brak folderu', frames, file=sys.stderr)
    (target / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), 'utf-8')
    return manifest


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp, 'in'), Path(tmp, 'out')
        source.mkdir()
        for name in ('a', 'b-tlo', 'b-postac', 'c-tlo', 'rewers'):
            Image.new('RGBA', (1200, 900)).save(source / (name + '.png'))
        (source / 'LISTA.md').write_text('| `b-tlo.png` | Be |\n| Be | 100, 100, 200, 100 | 0, 576, 432, 576 |\n', 'utf-8')
        Image.new('RGBA', (430, 608)).save(source / 'ramka-zolta.png')
        manifest = build(source, Path(tmp, 'frames-out'), source)
        assert Image.open(Path(tmp, 'frames-out', 'ramka-zolta.webp')).size == (430, 608)
        holo = holo_frame(Image.new('RGBA', (430, 608), (200, 200, 200, 255)), 'ramka-zolta')
        for point in ((4, 300), (100, 398), (215, 573)):  # brzeg, pasek typu, mana: ciemny błękit-fiolet
            r, g, b = holo.getpixel(point)[:3]
            assert b > r + 30 and r < 140, (point, r, g, b)
        assert min(holo.getpixel((200, 500))[:3]) > 150  # kolorowe pole jest jasne
        assert Image.open(Path(tmp, 'frames-out', 'ramka-zolta-holo.webp')).size == (430, 608)
        (source / 'ramka-zolta.png').unlink()
        manifest = build(source, target)
        assert set(manifest) == {'a', 'b'}, manifest
        assert (target / 'rewers.webp').exists()
        assert manifest['b']['figure'] == [0.0, 50.0, 50.0, 50.0], manifest
        assert Image.open(target / 'a.webp').size == (600, 450)
        Image.new('RGBA', (600, 600)).save(source / 'a.png')
        os.utime(source / 'a.png', (1000, 1000))
        assert build(source, target)['a']['v'] == 1000
        assert Image.open(target / 'a.webp').size == (600, 600)
    print('ok')


if __name__ == '__main__':
    if sys.argv[1:] == ['--selftest']:
        selftest()
    elif len(sys.argv) in (2, 3, 4):
        source = Path(sys.argv[1]).resolve()
        out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / 'assets' / 'cards'
        frames = Path(sys.argv[3]) if len(sys.argv) > 3 else source.parents[1] / 'docs' / 'karty' / 'grafiki'
        print(len(build(source, out, frames)), 'kart z ilustracją ->', out)
    else:
        sys.exit(__doc__)
