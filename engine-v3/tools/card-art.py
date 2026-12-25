"""Ilustracje kart [57g]: folder PNG od grafika -> assets/cards/ (poza gitem).

  python tools/card-art.py <folder z PNG i LISTA.md> [folder wyjściowy] [folder z ramkami]

Ramki (ramka-*.png), tło albumu i tło stołu bierze domyślnie z docs/karty/grafiki obok folderu grafik.

Nazwa pliku to identyfikator karty. Super Rare: ID-tlo.png i ID-postac.png, a położenie
warstw z tabeli „Nakładanie warstw Super Rare” w LISTA.md. Wymaga Pillow.
Folder ze stołem i guzikiem [57k] (ma stol-poziom.png) zamienia tylko te pliki i nie rusza spisu kart.
Nakładka Holo (animowany WebP z alfą) jest kopiowana bez przetwarzania, a jej pierwsza klatka
trafia osobno dla ograniczonego ruchu.
"""
import json, os, re, shutil, sys, tempfile
from pathlib import Path
from PIL import Image

WIDTH = 600  # 2x szerokość okna w powiększeniu karty
CARD_W, CARD_H = 864, 1152  # makieta, w której LISTA.md podaje położenie warstw
BACKGROUNDS = ('album-ksiega', 'pole-bitwy')
ITEMS = ('karta-dbo', 'booster-dbo', 'booster-holo-dbo')  # ikony przedmiotów
HOLO = 'holo-gwiezdny-pyl.webp'
# Stół A i stany guzika [57k]: nazwa -> szerokość.
TABLE = {'stol-poziom': 1920, 'stol-pion': 1080, **{'guzik-' + s: 256 for s in ('przygaszony', 'gotowy', 'atak', 'blok', 'uzycie', 'wcisniety')}}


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


def build(source, target, frames=None):
    target.mkdir(parents=True, exist_ok=True)
    if (source / 'stol-poziom.png').exists():
        for name, width in TABLE.items():
            save(source / (name + '.png'), target / (name + '.webp'), width)
        return TABLE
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
        elif stem in ITEMS:
            save(files[stem], target / (stem + '.webp'), 256)
        else:
            manifest[stem] = {'v': convert(stem)}
    if (source / HOLO).exists():
        shutil.copyfile(source / HOLO, target / 'holo.webp')  # ponowne kodowanie mogłoby zgubić klatki albo alfę
        with Image.open(source / HOLO) as dust:
            dust.convert('RGBA').save(target / 'holo-klatka.webp', 'WEBP', quality=90)
    if frames and frames.is_dir():
        for src in [*frames.glob('ramka-*.png'), *(frames / (name + '.png') for name in BACKGROUNDS)]:
            if src.exists():
                save(src, target / (src.stem + '.webp'), 1344 if src.stem in BACKGROUNDS else CARD_W)
    else:
        print('BEZ RAMEK: brak folderu', frames, file=sys.stderr)
    (target / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), 'utf-8')
    return manifest


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp, 'in'), Path(tmp, 'out')
        source.mkdir()
        for name in ('a', 'b-tlo', 'b-postac', 'c-tlo', 'rewers', 'booster-dbo'):
            Image.new('RGBA', (1200, 900)).save(source / (name + '.png'))
        (source / 'LISTA.md').write_text('| `b-tlo.png` | Be |\n| Be | 100, 100, 200, 100 | 0, 576, 432, 576 |\n', 'utf-8')
        Image.new('RGBA', (430, 608)).save(source / 'ramka-zolta.png')
        manifest = build(source, Path(tmp, 'frames-out'), source)
        assert Image.open(Path(tmp, 'frames-out', 'ramka-zolta.webp')).size == (430, 608)
        (source / 'ramka-zolta.png').unlink()
        dust = [Image.new('RGBA', (30, 40), (255, 255, 255, alpha)) for alpha in (0, 128)]
        dust[0].save(source / HOLO, save_all=True, append_images=dust[1:], duration=50, loop=0)
        manifest = build(source, target)
        assert set(manifest) == {'a', 'b'}, manifest
        assert (target / 'rewers.webp').exists()
        assert Image.open(target / 'booster-dbo.webp').size == (256, 192)
        assert (target / 'holo.webp').read_bytes() == (source / HOLO).read_bytes()
        with Image.open(target / 'holo-klatka.webp') as still:
            assert not getattr(still, 'is_animated', False) and still.convert('RGBA').getpixel((0, 0))[3] == 0
        assert manifest['b']['figure'] == [0.0, 50.0, 50.0, 50.0], manifest
        assert Image.open(target / 'a.webp').size == (600, 450)
        Image.new('RGBA', (600, 600)).save(source / 'a.png')
        os.utime(source / 'a.png', (1000, 1000))
        assert build(source, target)['a']['v'] == 1000
        assert Image.open(target / 'a.webp').size == (600, 600)
        table = Path(tmp, 'table')
        table.mkdir()
        for name in TABLE:
            Image.new('RGBA', (512, 512)).save(table / (name + '.png'))
        build(table, target)
        assert all((target / (name + '.webp')).exists() for name in TABLE)
        assert 'a' in json.loads((target / 'manifest.json').read_text('utf-8'))
    print('ok')


if __name__ == '__main__':
    if sys.argv[1:] == ['--selftest']:
        selftest()
    elif len(sys.argv) in (2, 3, 4):
        source = Path(sys.argv[1]).resolve()
        out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / 'assets' / 'cards'
        frames = Path(sys.argv[3]) if len(sys.argv) > 3 else source.parents[1] / 'docs' / 'karty' / 'grafiki'
        built = build(source, out, frames)
        print(len(built), 'plików stołu i guzika ->' if built is TABLE else 'kart z ilustracją ->', out)
    else:
        sys.exit(__doc__)
