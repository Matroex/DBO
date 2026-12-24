"""Ilustracje kart [57g]: folder PNG od grafika -> assets/cards/ (poza gitem).

  python tools/card-art.py <folder z PNG i LISTA.md> [folder wyjściowy] [folder z ramkami]

Ramki (ramka-*.png), tło albumu i tło stołu bierze domyślnie z docs/karty/grafiki obok folderu grafik.

Nazwa pliku to identyfikator karty. Super Rare: ID-tlo.png i ID-postac.png, a położenie
warstw z tabeli „Nakładanie warstw Super Rare” w LISTA.md. Wymaga Pillow.
"""
import json, os, re, sys, tempfile
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

WIDTH = 600  # 2x szerokość okna w powiększeniu karty
CARD_W, CARD_H = 864, 1152  # makieta, w której LISTA.md podaje położenie warstw
BACKGROUNDS = ('album-ksiega', 'pole-bitwy')
DARK = 42  # piksel ramki ciemniejszy niż to (w każdym kanale) jest „czarny”
GOLD = ((0, '#8a6414'), (.14, '#e9c45c'), (.24, '#fff4bd'), (.36, '#b8891f'), (.52, '#f6d878'),
        (.62, '#fffbe0'), (.74, '#a5760f'), (.88, '#f0cc66'), (1, '#8a6414'))


def gold(image, name=''):
    """Warstwa Holo: czerń ramki połączona z jej brzegiem (tło, wycięcie, obwódka many, klamra) jako złoto."""
    image = image.convert('RGBA')
    r, g, b, alpha = image.split()
    value = ImageChops.lighter(r, ImageChops.lighter(g, b))
    w, h = image.size
    # W czarnej ramce pole koloru samo jest ciemne, więc złoto bierze tylko prawdziwą czerń.
    limit = 24 if 'czarna' in name else DARK
    dark = value.point(lambda v: 255 if v < limit else 0)
    # Przy samym brzegu złotem staje się też ciemny kolor (czerwona ramka nie ma tam czystej czerni).
    edge = round(w * (.052 if 'ewolucja' in name or 'czerwona' in name else .04))
    rim = value.point(lambda v: 255 if v < 110 else 0)
    ImageDraw.Draw(rim).rectangle((edge, edge, w - edge - 1, h - edge - 1), fill=0)
    # Zwężenie i rozszerzenie odcina cienkie „nitki”, którymi złoto wchodziło w ciemny wzór ramki.
    core = ImageOps.expand(ImageChops.lighter(dark, rim), 1, 255).filter(ImageFilter.MinFilter(5))
    # Sam brzeg zawsze się łączy, także gdy plik ma na krawędzi jasną linię.
    ImageDraw.Draw(core).rectangle((0, 0, w + 1, h + 1), outline=255, width=8)
    core.paste(255, (0, 0, w + 2, 2))
    core.paste(255, (0, h, w + 2, h + 2))
    core.paste(255, (0, 0, 2, h + 2))
    core.paste(255, (w, 0, w + 2, h + 2))
    ImageDraw.floodfill(core, (0, 0), 128)
    mask = core.crop((1, 1, w + 1, h + 1)).point(lambda v: 255 if v == 128 else 0)
    mask = ImageChops.multiply(mask.filter(ImageFilter.MaxFilter(5)), ImageChops.lighter(dark, rim))
    # Obwódka kółka many bywa odcięta od brzegu ozdobną linią, więc dostaje złoto osobno.
    ring = Image.new('L', (w, h), 0)
    cx, cy, radius = w * .497, h * .937, w * .09
    ImageDraw.Draw(ring).ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=255)
    mask = ImageChops.lighter(mask, ImageChops.multiply(ring, dark))
    if 'ewolucja' in name:
        # Klamra ewolucji jest zamknięta w srebrnej obwódce, więc zalewanie od brzegu do niej nie sięga.
        box = (0, round(h * .575), round(w * .125), round(h * .745))
        mask.paste(ImageChops.lighter(mask.crop(box), dark.crop(box)), box)
    mask = ImageChops.multiply(mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6)), alpha)
    # Ukośny gradient: każdy wiersz to ten sam pasek przesunięty o kawałek.
    length = image.width + image.height // 2
    strip = Image.new('RGB', (length, 1))
    for (start, first), (end, second) in zip(GOLD, GOLD[1:]):
        left, right = round(start * length), round(end * length)
        for x in range(left, right):
            part = (x - left) / max(1, right - left)
            strip.putpixel((x, 0), tuple(round(int(first[i:i + 2], 16) * (1 - part) + int(second[i:i + 2], 16) * part) for i in (1, 3, 5)))
    out = Image.new('RGB', image.size)
    for y in range(image.height):
        out.paste(strip.crop((y // 2, 0, y // 2 + image.width, 1)), (0, y))
    out.putalpha(mask)
    return out


def layers(text):
    """identyfikator -> położenie postaci [lewo, góra, szer., wys.] w % karty."""
    ids = {name.strip(): stem for stem, name in re.findall(r'^\| `([a-z0-9-]+)-tlo\.png` \|([^|]+)\|', text, re.M)}
    out = {}
    for row in re.findall(r'^\| ([^|`]+?) \| [\d, ]+ \| ([\d, ]+) \|\s*$', text, re.M):
        x, y, w, h = (int(v) for v in row[1].split(','))
        if row[0] in ids:
            out[ids[row[0]]] = [round(v, 2) for v in (100 * x / CARD_W, 100 * y / CARD_H, 100 * w / CARD_W, 100 * h / CARD_H)]
    return out


def save(src, dst, width, change=None):
    # webp dostaje datę źródła, więc każda podmiana (też na starszy plik) jest widoczna.
    stamp = src.stat().st_mtime_ns
    if dst.exists() and dst.stat().st_mtime_ns == stamp:
        return
    image = Image.open(src)
    image.thumbnail((width, width * 2), Image.LANCZOS)
    if change:
        image = change(image)
    image.save(dst, 'WEBP', quality=82)
    os.utime(dst, ns=(stamp, stamp))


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
        else:
            manifest[stem] = {'v': convert(stem)}
    if frames and frames.is_dir():
        for src in [*frames.glob('ramka-*.png'), *(frames / (name + '.png') for name in BACKGROUNDS)]:
            if src.exists():
                save(src, target / (src.stem + '.webp'), 1344 if src.stem in BACKGROUNDS else CARD_W)
                if src.stem not in BACKGROUNDS:
                    save(src, target / (src.stem + '-zloto.webp'), CARD_W, lambda image: gold(image, src.stem))
    else:
        print('BEZ RAMEK: brak folderu', frames, file=sys.stderr)
    (target / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), 'utf-8')
    return manifest


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp, 'in'), Path(tmp, 'out')
        source.mkdir()
        for name in ('a', 'b-tlo', 'b-postac', 'c-tlo'):
            Image.new('RGBA', (1200, 900)).save(source / (name + '.png'))
        (source / 'LISTA.md').write_text('| `b-tlo.png` | Be |\n| Be | 100, 100, 200, 100 | 0, 576, 432, 576 |\n', 'utf-8')
        Image.new('RGBA', (430, 608)).save(source / 'ramka-zolta.png')
        manifest = build(source, Path(tmp, 'frames-out'), source)
        assert Image.open(Path(tmp, 'frames-out', 'ramka-zolta.webp')).size == (430, 608)
        # Czarny brzeg robi się złoty, jasny środek i czerń w nim zamknięta nie.
        frame = Image.new('RGBA', (60, 80), 'black')
        ImageDraw.Draw(frame).rectangle((10, 10, 49, 69), fill='white')
        ImageDraw.Draw(frame).rectangle((25, 35, 34, 44), fill='black')
        layer = gold(frame).getchannel('A')
        assert (layer.getpixel((2, 40)), layer.getpixel((15, 20)), layer.getpixel((30, 40))) == (255, 0, 0)
        (source / 'ramka-zolta.png').unlink()
        manifest = build(source, target)
        assert set(manifest) == {'a', 'b'}, manifest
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
