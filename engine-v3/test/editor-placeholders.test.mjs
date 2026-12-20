import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {PNG} from 'pngjs';
import {extraProps,extraNpcs} from '../public/world-editor-extra.mjs';
import {npcAssets} from '../public/world-editor-npcs.mjs';

const repo=new URL('../../',import.meta.url);
const all=[...extraProps,...extraNpcs];

test('every placeholder in the map editor catalog has a PNG of exactly the declared size',()=>{
 assert.ok(extraProps.length>=30&&extraNpcs.length>=60);
 for(const a of all){
  const file=new URL(a.art,repo);
  assert.ok(existsSync(file),a.art);
  const png=PNG.sync.read(readFileSync(file));
  assert.deepEqual([png.width,png.height],[a.width,a.height],a.art);
 }
});

test('placeholder keys are unique and do not clash with the existing NPC catalog',()=>{
 const keys=[...all.map(a=>a.key),...npcAssets.map(a=>a.key)];
 assert.equal(new Set(keys).size,keys.length);
 assert.ok(extraProps.some(a=>a.name==='Góra z piorunami'));
 assert.ok(extraNpcs.some(a=>a.series.startsWith('Grupy ludzi')));
});

test('the to-do list for the graphic artist names every placeholder file',()=>{
 const doc=readFileSync(new URL('docs/grafiki-do-zrobienia.md',new URL('../',import.meta.url)),'utf8');
 for(const a of all)assert.ok(doc.includes('`'+a.art+'` | '+a.width+' × '+a.height),a.art);
});
