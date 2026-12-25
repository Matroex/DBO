import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {transformationForms} from '../src/character/transformations.mjs';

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
