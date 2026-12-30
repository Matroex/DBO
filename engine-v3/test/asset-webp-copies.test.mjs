import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {transformationForms} from '../src/character/transformations.mjs';

const assetsRoot = fileURLToPath(new URL('../../assets/', import.meta.url));
const limit = 300 * 1024;
// A bag or shop shows dozens of item icons at once, so their budget is much smaller.
const itemLimit = 30 * 1024;

// Width and height from the header of a lossy (VP8), lossless (VP8L) or extended (VP8X) WebP.
function webpSize(data) {
  const kind = data.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [data.readUInt16LE(26) & 0x3fff, data.readUInt16LE(28) & 0x3fff];
  assert.equal(kind, 'VP8L');
  const bits = data.readUInt32LE(21);
  return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
}

// The same file is the bag icon and the Orb window art, so its weight is paid on every bag view.
test('each of the 25 animated KI energy orbs weighs under 1.2 MB', () => {
  const orbs = readdirSync(join(assetsRoot, 'items')).filter(name => /^energia-ki-.+-0[1-5]\.webp$/.test(name));
  assert.equal(orbs.length, 25);
  assert.deepEqual(orbs.filter(name => statSync(join(assetsRoot, 'items', name)).size >= 1_200_000), []);
});

// preferWebp in src/server.mjs serves NAME.png.webp only if it sits next to the original.
test('every PNG/JPG over 300 KB in assets/ (30 KB in assets/items/) has a NAME.ext.webp copy', () => {
  const missing = readdirSync(assetsRoot, {recursive: true})
    .filter(name => /\.(png|jpe?g)$/i.test(name))
    .map(name => name.replaceAll('\\', '/'))
    .filter(name => statSync(join(assetsRoot, name)).size > (name.startsWith('items/') ? itemLimit : limit)
      && !existsSync(join(assetsRoot, name + '.webp')))
    .sort();
  assert.deepEqual(missing, [], `Missing .webp copies (convert with cwebp -q 90; items: resize first, see the next test):\n${missing.join('\n')}`);
});

// 256 px on the longer side (384 px for tall art) covers the largest places that show an item on a 2x screen:
// equipment slots and the knowledge base preview. Copies that already weigh little may keep their size.
test('an item icon copy is either scaled down or under 30 KB', () => {
  const items = join(assetsRoot, 'items');
  const bad = readdirSync(items).filter(name => /\.png\.webp$/i.test(name)).filter(name => {
    const data = readFileSync(join(items, name));
    if (data.length <= itemLimit) return false;
    const [width, height] = webpSize(data);
    return Math.max(width, height) > (height > width * 1.2 ? 384 : 256);
  });
  assert.deepEqual(bad, []);
});

// [44] Every battle technique and form has its own art per level; final forms (no levels) only level 1.
test('technique art: a file per technique level, each PNG within the 420 KB budget', () => {
  const battle = [...readFileSync(new URL('../migrations/197_race_battle_techniques.sql', import.meta.url), 'utf8')
    .matchAll(/^ {2}\('([a-z_]+)','/gm)].map(match => match[1]);
  assert.equal(battle.length, 29);
  const finals = ['ssjb-kaioken', 'ssjb-perfect', 'ultra-instinct', 'ultra-ego', 'beast', 'frost5', 'namek-pakt-smoka', 'buu-ssj'];
  const files = [...battle, ...transformationForms.map(form => form.id)]
    .flatMap(id => (finals.includes(id) ? [1] : [1, 2, 3, 4, 5]).map(level => `${id}_${level}.png`));
  const bad = files.filter(name => {
    const path = join(assetsRoot, 'techniques', name);
    return !existsSync(path) || !existsSync(path + '.webp') || statSync(path).size > 420 * 1024;
  });
  assert.deepEqual(bad, []);
});
