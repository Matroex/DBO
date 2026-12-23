import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {creatorSections} from '../public/creator-sections.mjs';
test('every creator form with its own save button is on the shared section list',()=>{
 const html=readFileSync(new URL('../public/content-studio.html',import.meta.url),'utf8');
 const buttons=[...html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)].filter(([,,text])=>text.includes('Zapisz')).map(([,attributes])=>/\bid="([^"]+)"/.exec(attributes)?.[1]);
 assert.ok(buttons.length>10,'save buttons not found in content-studio.html');
 const listed=new Set(creatorSections(new Proxy({},{get:()=>()=>false})).map(s=>s.button));
 // „saveAll” to sam przycisk zbiorczy.
 assert.deepEqual(buttons.filter(id=>id!=='saveAll'&&!listed.has(id)),[]);
});
