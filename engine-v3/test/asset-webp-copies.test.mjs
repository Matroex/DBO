import assert from 'node:assert/strict';
import {existsSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const assetsRoot = fileURLToPath(new URL('../../assets/', import.meta.url));
const limit = 300 * 1024;

// The same file is the bag icon and the Orb window art, so its weight is paid on every bag view.
test('each of the 25 animated KI energy orbs weighs under 1.2 MB', () => {
  const orbs = readdirSync(join(assetsRoot, 'items')).filter(name => /^energia-ki-.+-0[1-5]\.webp$/.test(name));
  assert.equal(orbs.length, 25);
  assert.deepEqual(orbs.filter(name => statSync(join(assetsRoot, 'items', name)).size >= 1_200_000), []);
});

// preferWebp in src/server.mjs serves NAME.png.webp only if it sits next to the original.
test('every PNG/JPG over 300 KB in assets/ has a NAME.ext.webp copy', () => {
  const missing = readdirSync(assetsRoot, {recursive: true})
    .filter(name => /\.(png|jpe?g)$/i.test(name))
    .filter(name => statSync(join(assetsRoot, name)).size > limit && !existsSync(join(assetsRoot, name + '.webp')))
    .map(name => name.replaceAll('\\', '/'))
    .sort();
  assert.deepEqual(missing, [], `Missing .webp copies (convert with cwebp -q 80):\n${missing.join('\n')}`);
});
