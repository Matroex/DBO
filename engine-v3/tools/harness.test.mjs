import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {countByFile,regressions,syntaxErrors} from './typecheck.mjs';
import {databaseTests,ownStack} from './db-tests.mjs';

test('type ratchet flags only files that got worse',()=>{
 const counts=countByFile('src/a.mjs(1,2): error TS2339: x\nsrc/a.mjs(3,4): error TS2345: y\n  detail\nsrc/b.mjs(1,1): error TS2339: z\n');
 assert.deepEqual(counts,{'src/a.mjs':2,'src/b.mjs':1});
 assert.deepEqual(regressions(counts,{'src/a.mjs':1,'src/b.mjs':1}),['src/a.mjs']);
});

test('syntax diagnostics are never baseline debt',()=>{
 assert.equal(syntaxErrors('src/a.mjs(1,9): error TS8010: x\nsrc/a.mjs(2,1): error TS1005: y\nsrc/a.mjs(3,1): error TS2339: z\nsrc/a.mjs(4,1): error TS18047: n').length,2);
});

// test-db.mjs picks up database tests by itself; only those that need the workflow's own stack are listed by hand.
test('the database workflow runs every database test',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/engine-v3-db.yml',import.meta.url),'utf8')
  .replace(/(^|\s)#.*$/gm,'');
 assert.match(workflow,/^ {6}- run: npm run test:db\r?$/m,'the run without arguments is what runs new tests');
 const all=databaseTests();
 for(const name of ownStack){
  assert.ok(all.includes(name),name+' is in ownStack but not in test/');
  assert.ok(workflow.includes('node --test test/'+name),'add '+name+' to .github/workflows/engine-v3-db.yml');
 }
});

// .sql tests are piped to psql by hand, so a missing one would never run.
test('every SQL test is run by the database workflow',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/engine-v3-db.yml',import.meta.url),'utf8');
 const missing=readdirSync(new URL('../test/',import.meta.url)).filter(name=>name.endsWith('.sql')&&!workflow.includes('< test/'+name));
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

// .claude/skills is outside lint and check:syntax, and its scripts run by hand: a broken one or a renamed export would go unnoticed.
test('skill scripts parse and import names that exist',async()=>{
 const skills=new URL('../../.claude/skills/',import.meta.url);
 for(const name of readdirSync(skills,{recursive:true}).filter(path=>path.endsWith('.mjs'))){
  const file=new URL(name.replaceAll('\\','/'),skills);
  assert.equal(spawnSync(process.execPath,['--check',fileURLToPath(file)]).status,0,'syntax error in '+name);
  for(const [,list,path] of readFileSync(file,'utf8').matchAll(/^import(?:[\w\s]+,)?\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/gm)){
   const exported=await import(new URL(path,file));
   const missing=list.split(',').map(item=>item.trim().split(/\s+as\s+/)[0]).filter(item=>item&&!(item in exported));
   assert.deepEqual(missing,[],name+' imports names that '+path+' does not export');
  }
 }
});
