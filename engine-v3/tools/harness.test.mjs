import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {countByFile,regressions,syntaxErrors} from './typecheck.mjs';
import {databaseTests,ownStack} from './db-tests.mjs';
import {legalSettings} from '../src/legal.mjs';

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

// merge-gate waits for the check named `schema`: a part it does not need could fail after the merge.
test('the schema check needs every other job of the database workflow and cannot be skipped',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/engine-v3-db.yml',import.meta.url),'utf8').replaceAll('\r','');
 const jobs=workflow.split(/^jobs:\n/m)[1];
 const names=[...jobs.matchAll(/^ {2}([\w-]+):$/gm)].map(match=>match[1]);
 const schema=jobs.split(/^ {2}schema:\n/m)[1].split(/^ {2}[\w-]+:$/m)[0];
 const needs=(schema.match(/^ {4}needs: \[(.*)\]$/m)?.[1]??'').split(',').map(name=>name.trim());
 assert.deepEqual(needs.toSorted(),names.filter(name=>name!=='schema').toSorted());
 assert.match(schema,/^ {4}if: always\(\)$/m);
 assert.match(schema,/all\(\.\[\]; \.result == "success"\)/);
 assert.doesNotMatch(jobs,/continue-on-error/);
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

// The browser check runs the game without Docker, so it has to copy what the image sets; with 4 threads instead of 8
// measurements and reviews did not match production (PR 198).
test('the verification server starts with the libuv pool of the engine image',()=>{
 const size=readFileSync(new URL('../Dockerfile',import.meta.url),'utf8').match(/^ENV UV_THREADPOOL_SIZE=(\d+)/m)[1];
 // Windows also has a WSL bash on PATH, which does not see this checkout the same way: take the one that ships with git.
 const bash=process.platform==='win32'?join(spawnSync('git',['--exec-path'],{encoding:'utf8'}).stdout.trim(),'../../../bin/bash.exe'):'bash';
 const script=fileURLToPath(new URL('../../.claude/skills/verify-dbo-engine/scripts/serve.sh',import.meta.url)).replaceAll('\\','/');
 const env={...process.env};delete env.UV_THREADPOOL_SIZE;
 // A shell function stands in for node and prints what the server would have been given.
 const run=spawnSync(bash,['-c','node(){ echo "pool=$UV_THREADPOOL_SIZE"; }; export -f node; exec "$BASH" "$1"','_',script],{env,encoding:'utf8',timeout:60000});
 assert.equal(run.status,0,run.stderr);
 assert.equal(run.stdout.trim(),'pool='+size);
});

// A variable that .env sets but Compose does not pass is silently ignored ([M10]: "off" did not reach the game and history was deleted; T-055: DBO_DB_POOL and DBO_PUBLIC_URL).
// A new DBO_* read by the game is a setting by default: both Compose files pass it from .env and .env.example names it.
test('every DBO_ variable the game reads reaches it through Compose',()=>{
 const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8').replaceAll('\r','');
 const sources=readdirSync(new URL('../src/',import.meta.url),{recursive:true}).map(name=>String(name).replaceAll('\\','/')).filter(name=>/\.(mjs|cjs|js|ts)$/.test(name));
 // A name built at run time would be invisible here; legal.mjs exports its list instead.
 assert.deepEqual(sources.filter(name=>/['"`]DBO_(['"`]|\$\{)/.test(read('src/'+name))),['legal.mjs']);
 const names=new Set([...legalSettings,...sources.flatMap(name=>read('src/'+name).match(/\bDBO_[A-Z0-9_]+/g)??[])]);
 assert.ok(sources.includes('server.mjs'),'the scan found the game sources');

 // Compose writes these values itself; every other variable the game reads comes from .env.
 const fixed={
  'compose.yaml':['DBO_BIND_HOST','DBO_LOCAL_DOCKER','DBO_WORLD_RUNTIME','DBO_WORLD_LAB'],
  'compose.online.yaml':['DBO_BIND_HOST','DBO_WORLD_RUNTIME','DBO_TRUST_PROXY','DBO_ADMIN_EDITORS']
 };
 // Read by the game but handled in the other file: fixed there, or an online-only setting.
 const elsewhere={
  'compose.yaml':['DBO_TRUST_PROXY','DBO_ADMIN_EDITORS','DBO_PUBLIC_HOST','DBO_MAIL_API_KEY','DBO_MAIL_FROM','DBO_REGISTRATION'],
  'compose.online.yaml':['DBO_LOCAL_DOCKER','DBO_WORLD_LAB']
 };
 const settings=[...names].filter(name=>!Object.values(fixed).flat().includes(name));
 assert.ok(settings.includes('DBO_BATTLE_RETENTION_DAYS')&&settings.includes('DBO_TERMS_DATE')&&settings.includes('DBO_DB_POOL')&&settings.includes('DBO_PUBLIC_URL'),'the scan found the known settings');

 for(const [file,literal] of Object.entries(fixed)){
  const engine=read(file).split(/^ {2}engine:\n/m)[1].split(/^ {2}\w[\w-]*:\n/m)[0];
  const missing=[
   // A fixed value must not come from .env: ${...} there would let an empty .env switch it off.
   ...literal.filter(name=>!new RegExp(`^ {6}${name}: [^$\n]+$`,'m').test(engine)),
   ...[...names].filter(name=>!literal.includes(name)&&!elsewhere[file].includes(name)&&!new RegExp(`^ {6}${name}: \\$\\{${name}[:}]`,'m').test(engine))
  ];
  assert.deepEqual(missing,[],`${file}: add these to the engine environment`);
 }
 assert.deepEqual(settings.filter(name=>!new RegExp(`^${name}=`,'m').test(read('.env.example'))),[],'add these to .env.example');
});

// The documented backup copy lands next to the code and holds account data; the repository is public.
test('database dumps are ignored by git',()=>{
 for(const path of ['przed-224.dump','dboidle.dump','../dboidle.dump']){
  assert.equal(spawnSync('git',['check-ignore','-q','--no-index',path],{cwd:fileURLToPath(new URL('../',import.meta.url))}).status,0,path+' is not ignored');
 }
});

// GitHub's default limit is six hours, and a hung checkout held a run for 64 minutes (harness, 2026-12-29).
// A job key may carry quotes, a trailing space or a comment; missing one would merge it with the job above.
const unlimitedJobs=text=>{
 const jobs=text.replaceAll('\r','').split(/^jobs:[ \t]*(?:#.*)?\n/m)[1];
 const bodies=jobs.split(/^ {2}(?:"[^"\n]*"|'[^'\n]*'|[\w-]+)[ \t]*:[ \t]*(?:#.*)?\n/m).slice(1);
 return {jobs:bodies.length,unlimited:bodies.filter(body=>{
  const limit=Number(body.match(/^ {4}timeout-minutes: (\d+)[ \t]*(?:#.*)?$/m)?.[1]);
  return !(limit>0&&limit<=20);
 }).length};
};
test('every CI job gives up after at most 20 minutes',()=>{
 const folder=new URL('../../.github/workflows/',import.meta.url);
 for(const file of readdirSync(folder)){
  const found=unlimitedJobs(readFileSync(new URL(file,folder),'utf8'));
  assert.ok(found.jobs,file+': no jobs found');
  assert.equal(found.unlimited,0,file+': give every job timeout-minutes of at most 20');
 }
 const limited='  a:\n    timeout-minutes: 5 # short\n';
 for(const key of ['b: # new','b: ','"b":'])assert.deepEqual(unlimitedJobs('jobs:\n'+limited+'  '+key+'\n    runs-on: x\n'),{jobs:2,unlimited:1},key);
});
