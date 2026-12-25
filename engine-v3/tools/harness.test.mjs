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

// Two open pull requests can each take the next free number; the second one to land must fail.
test('migration and ADR numbers are unique',()=>{
 for(const folder of ['../migrations/','../../docs/adr/']){
  const numbers=readdirSync(new URL(folder,import.meta.url)).map(name=>Number.parseInt(name,10)).filter(Number.isFinite);
  assert.deepEqual(numbers.filter((number,index)=>numbers.indexOf(number)!==index),[],'duplicate numbers in '+folder);
 }
});

// Every agent reads AGENTS.md in full: replace or enforce a rule before adding one.
test('AGENTS.md stays short',()=>{
 const length=readFileSync(new URL('../../AGENTS.md',import.meta.url),'utf8').replace(/\r\n/g,'\n').length;
 assert.ok(length<=8000,`AGENTS.md has ${length} characters, limit 8000: turn a rule into a check or delete one`);
});

// Some GitHub runners listen on 127.0.0.2:443, so a port published on all addresses fails to bind there.
test('CI publishes the production proxy on loopback only',()=>{
 const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
 const ports=read('engine-v3/compose.online.yaml').match(/^\s*ports:.*$/m)[0].match(/"[^"]+"/g);
 assert.deepEqual(ports.filter(port=>!port.startsWith('"${DBO_PROXY_BIND:-}')),[]);
 assert.match(read('.github/workflows/engine-v3-db.yml'),/^ {6}DBO_PROXY_BIND: '127\.0\.0\.1:'\r?$/m);
});
