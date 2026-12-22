import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {countByFile,regressions,syntaxErrors} from './typecheck.mjs';

test('type ratchet flags only files that got worse',()=>{
 const counts=countByFile('src/a.mjs(1,2): error TS2339: x\nsrc/a.mjs(3,4): error TS2345: y\n  detail\nsrc/b.mjs(1,1): error TS2339: z\n');
 assert.deepEqual(counts,{'src/a.mjs':2,'src/b.mjs':1});
 assert.deepEqual(regressions(counts,{'src/a.mjs':1,'src/b.mjs':1}),['src/a.mjs']);
});

test('syntax diagnostics are never baseline debt',()=>{
 assert.equal(syntaxErrors('src/a.mjs(1,9): error TS8010: x\nsrc/a.mjs(2,1): error TS1005: y\nsrc/a.mjs(3,1): error TS2339: z\nsrc/a.mjs(4,1): error TS18047: n').length,2);
});

// CI lists database tests by hand; a test missing from the list never runs.
test('every database test is run by the database workflow',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/engine-v3-db.yml',import.meta.url),'utf8')
  .replace(/(^|\s)#.*$/gm,'');
 const tests=new URL('../test/',import.meta.url);
 const usesDatabase=name=>name.endsWith('.integration.mjs')||name.endsWith('.sql')||(name.endsWith('.test.mjs')&&readFileSync(new URL(name,tests),'utf8').includes('DATABASE_URL'));
 const missing=readdirSync(tests)
  .filter(name=>usesDatabase(name)&&!new RegExp('test/'+name.replaceAll('.','\\.')+'(?![\\w.-])').test(workflow));
 assert.deepEqual(missing,[],'add these to .github/workflows/engine-v3-db.yml');
});
