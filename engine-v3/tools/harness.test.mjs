import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {countByFile,regressions} from './typecheck.mjs';

test('type ratchet flags only files that got worse',()=>{
 const counts=countByFile('src/a.mjs(1,2): error TS2339: x\nsrc/a.mjs(3,4): error TS2345: y\n  detail\nsrc/b.mjs(1,1): error TS2339: z\n');
 assert.deepEqual(counts,{'src/a.mjs':2,'src/b.mjs':1});
 assert.deepEqual(regressions(counts,{'src/a.mjs':1,'src/b.mjs':1}),['src/a.mjs']);
});

// CI lists database tests by hand; a test missing from the list never runs.
test('every database test is run by the database workflow',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/engine-v3-db.yml',import.meta.url),'utf8')
  .replace(/(^|\s)#.*$/gm,'');
 const missing=readdirSync(new URL('../test/',import.meta.url))
  .filter(name=>(name.endsWith('.integration.mjs')||name.endsWith('.sql'))&&!new RegExp('test/'+name.replaceAll('.','\\.')+'(?![\\w.-])').test(workflow));
 assert.deepEqual(missing,[],'add these to .github/workflows/engine-v3-db.yml');
});
