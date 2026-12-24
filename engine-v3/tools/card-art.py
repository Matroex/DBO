"""Ilustracje kart [57g]: folder PNG od grafika -> assets/cards/ (poza gitem).

  python tools/card-art.py <folder z PNG i LISTA.md> [folder wyjściowy]

Nazwa pliku to identyfikator karty. Super Rare: ID-tlo.png i ID-postac.png, a położenie
warstw z tabeli „Nakładanie warstw Super Rare” w LISTA.md. Wymaga Pillow.
"""
import json, re, sys, tempfile
from pathlib import Path
from PIL import Image

WIDTH = 600  # 2x szerokość okna w powiększeniu karty


def layers(text):
    """identyfikator -> położenie postaci [lewo, góra, szer., wys.] w % okna tła i proporcje tego okna."""
    ids = {name.strip(): stem for stem, name in re.findall(r'^\| `([a-z0-9-]+)-tlo\.png` \|([^|]+)\|', text, re.M)}
    out = {}
    for row in re.findall(r'^\| ([^|`]+?) \| ([\d, ]+) \| ([\d, ]+) \|\s*$', text, re.M):
        (bx, by, bw, bh), (fx, fy, fw, fh) = ([int(v) for v in part.split(',')] for part in row[1:])
        if row[0] in ids:
            out[ids[row[0]]] = {'figure': [round(v, 2) for v in (100 * (fx - bx) / bw, 100 * (fy - by) / bh, 100 * fw / bw, 100 * fh / bh)],
                                'ratio': round(bw / bh, 3)}
    return out


def build(source, target):
    target.mkdir(parents=True, exist_ok=True)
    listing = source / 'LISTA.md'
    figures = layers(listing.read_text('utf-8')) if listing.exists() else {}
    files = {p.stem: p for p in source.glob('*.png') if re.fullmatch(r'[a-z0-9-]+', p.stem)}

    def convert(stem):
        src, dst = files[stem], target / (stem + '.webp')
        stamp = int(src.stat().st_mtime)
        if not dst.exists() or dst.stat().st_mtime < stamp:
            image = Image.open(src)
            image.thumbnail((WIDTH, WIDTH * 2), Image.LANCZOS)
            image.save(dst, 'WEBP', quality=82)
        return stamp

    manifest = {}
    for stem in sorted(files):
        if stem.endswith('-postac'):
            continue
        if stem.endswith('-tlo'):
            card = stem[:-4]
            if card + '-postac' not in files or card not in figures:
                print('POMINIĘTO', card, '- brak warstwy -postac albo wiersza w tabeli warstw', file=sys.stderr)
                continue
            manifest[card] = {'v': max(convert(stem), convert(card + '-postac')), **figures[card]}
        else:
            manifest[stem] = {'v': convert(stem)}
    (target / 'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')), 'utf-8')
    return manifest


def selftest():
    with tempfile.TemporaryDirectory() as tmp:
        source, target = Path(tmp, 'in'), Path(tmp, 'out')
        source.mkdir()
        for name in ('a', 'b-tlo', 'b-postac', 'c-tlo'):
            Image.new('RGBA', (1200, 900)).save(source / (name + '.png'))
        (source / 'LISTA.md').write_text('| `b-tlo.png` | Be |\n| Be | 100, 100, 200, 100 | 80, 90, 220, 110 |\n', 'utf-8')
        manifest = build(source, target)
        assert set(manifest) == {'a', 'b'}, manifest
        assert manifest['b']['figure'] == [-10.0, -10.0, 110.0, 110.0] and manifest['b']['ratio'] == 2, manifest
        assert Image.open(target / 'a.webp').size == (600, 450)
    print('ok')


if __name__ == '__main__':
    if sys.argv[1:] == ['--selftest']:
        selftest()
    elif len(sys.argv) in (2, 3):
        out = Path(sys.argv[2]) if len(sys.argv) == 3 else Path(__file__).resolve().parents[2] / 'assets' / 'cards'
        print(len(build(Path(sys.argv[1]), out)), 'kart z ilustracją ->', out)
    else:
        sys.exit(__doc__)
