import test from 'node:test';
import assert from 'node:assert/strict';
import {StudioPublication} from '../src/content/studio-publication.mjs';
// Wersja, na której da się walczyć: bez zasad statystyk mobów przegląd ją odrzuca i przykryłby sprawdzaną przyczynę.
const mobRules=Object.fromEntries('goldPerLevel trainingsPerLevel mobHits mobStatPct bossStatPct mobMinDamagePct bossMinDamagePct strengthPerLevel lagunaStrengthPerLevel speedPerLevel endurancePerLevel attackPerStrength defensePerEndurance hpPerLevel hpBonusThreshold hpBonus'.split(' ').map(k=>[k,1]));
const playable=sql=>sql.includes('FROM content_definitions WHERE revision_id=$1 ORDER BY')?[{kind:'combat_rules',id:'world_mob_stats',data:mobRules}]:[];
test('review cannot approve a nonexistent content revision as an empty catalog',async()=>{
 let mapCalls=0,queries=0;
 const studio=new StudioPublication({query:async()=>{queries++;return {rows:[]};}});
 await assert.rejects(studio.review('missing',async()=>{mapCalls++;return [];}),/content_revision_missing/);
 assert.equal(queries,1);assert.equal(mapCalls,0);
});
test('review returns a fingerprint for an existing revision',async()=>{
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'existing'}]:playable(sql)})});
 const result=await studio.review('existing',async()=>[]);
 assert.equal(result.ok,true);assert.match(result.fingerprint,/^[a-f0-9]{64}$/);
});

test('publication without a current published revision fails with a controlled conflict',async()=>{
 const queries=[];
 const client={query:async(sql)=>{queries.push(sql);return {rows:[]};},release:()=>{queries.push('RELEASE');}};
 const studio=new StudioPublication({connect:async()=>client});
 await assert.rejects(studio.activate({revisionId:'draft',actorAccountId:'actor',expectedFingerprint:'a'.repeat(64),loadMaps:async()=>{throw Error('unexpected map read');}}),/content_revision_conflict/);
 assert.ok(queries.includes('ROLLBACK'));assert.equal(queries.at(-1),'RELEASE');
});

test('activation rejects missing or malformed review fingerprints before opening a transaction',async()=>{
 let connections=0;
 const studio=new StudioPublication({connect:async()=>{connections++;throw Error('unexpected connection');}});
 for(const expectedFingerprint of [undefined,null,'','invalid','a'.repeat(63),123])await assert.rejects(studio.activate({revisionId:'draft',actorAccountId:'actor',expectedFingerprint}),/content_review_conflict/);
 assert.equal(connections,0);
});

test('publication fingerprint ignores object key order but detects array order and value changes',async()=>{
 let data={a:1,b:[2,3]};
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'existing'}]:[{kind:'other',id:'example',data}]})});
 const read=async()=>(await studio.review('existing',async()=>[])).fingerprint;
 const original=await read();data={b:[2,3],a:1};assert.equal(await read(),original);
 data={b:[3,2],a:1};assert.notEqual(await read(),original);
 data={b:[2,3],a:2};assert.notEqual(await read(),original);
});

test('identical content in different revisions has distinct review fingerprints',async()=>{
 const studio=new StudioPublication({query:async(sql,args)=>({rows:sql.includes('FROM content_revisions')?[{id:args[0]}]:[]})});
 const a=await studio.review('revision-a',async()=>[]);
 const b=await studio.review('revision-b',async()=>[]);
 assert.notEqual(a.fingerprint,b.fingerprint);
});

test('review fingerprint ignores map catalog order but detects map geometry changes',async()=>{
 const studio=new StudioPublication({query:async()=>({rows:[]})});
 studio.pool.query=async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'existing'}]:[]});
 const a={id:'a',sizeX:10,sizeY:10},b={id:'b',sizeX:20,sizeY:20};
 const read=async(maps)=>(await studio.review('existing',async()=>maps)).fingerprint;
 assert.equal(await read([a,b]),await read([b,a]));
 assert.notEqual(await read([a,b]),await read([a,{...b,sizeX:21}]));
});

test('review fingerprint preserves timestamp values returned by database map loaders',async()=>{
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'existing'}]:[]})});
 const read=async(updatedAt)=>(await studio.review('existing',async()=>[{id:'map',updatedAt}])).fingerprint;
 const date=new Date('2026-01-01T00:00:00Z');
 assert.equal(await read(date),await read(date.toJSON()));
 assert.notEqual(await read(date),await read(new Date('2026-01-02T00:00:00Z')));
});

test('activation refuses incompatible persisted items before updating published content',async()=>{
 const queries=[];
 const client={query:async(sql,args)=>{
  queries.push(sql);
  if(sql.includes("status='published' FOR NO KEY UPDATE"))return {rows:[{id:'base'}]};
  if(sql.includes('status,parent_revision_id'))return {rows:[{id:'draft',status:'draft',parent_revision_id:'base'}]};
  if(sql.includes('WITH used AS'))return {rows:[{source:'inventory',definition_id:'missing-item',quality_id:'common',reason:'missing_definition',affected:'1'}]};
  return {rows:playable(sql)};
 },release:()=>queries.push('RELEASE')};
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'draft'}]:playable(sql)}),connect:async()=>client});
 const loadMaps=async()=>[];
 const review=await studio.review('draft',loadMaps);
 await assert.rejects(studio.activate({revisionId:'draft',expectedPublishedId:'base',expectedFingerprint:review.fingerprint,actorAccountId:'admin',loadMaps}),/content_runtime_conflict/);
 assert.ok(queries.some(sql=>sql.includes('WITH used AS')));
 assert.ok(!queries.some(sql=>sql.startsWith('UPDATE content_revisions')));
 assert.ok(queries.includes('ROLLBACK'));
 assert.equal(queries.at(-1),'RELEASE');
});

test('review exposes incompatible player items and identities without changing the content fingerprint',async()=>{
 let incompatible=false;
 const studio=new StudioPublication({query:async(sql)=>{
  if(sql.includes('FROM content_revisions'))return {rows:[{id:'draft'}]};
  if(incompatible&&sql.includes('FROM inventory_items'))return {rows:[{source:'mail',definition_id:'lost-item',quality_id:'common',reason:'missing_definition',affected:'2'}]};
  if(incompatible&&sql.includes('FROM character_techniques'))return {rows:[{kind:'technique',definition_id:'lost-technique',affected:'1'}]};
  return {rows:playable(sql)};
 }});
 const clean=await studio.review('draft',async()=>[]);
 assert.equal(clean.ok,true);
 assert.deepEqual(clean.runtimeIssues,[]);
 incompatible=true;
 const conflict=await studio.review('draft',async()=>[]);
 assert.equal(conflict.ok,false);
 assert.equal(conflict.fingerprint,clean.fingerprint);
 assert.equal(conflict.runtimeIssues.length,2);
 assert.equal(conflict.runtimeIssues[0].source,'mail');
 assert.equal(conflict.runtimeIssues[1].kind,'technique');
});
test('activation refuses missing learned techniques even when all persisted items are compatible',async()=>{
 const queries=[];
 const client={query:async(sql)=>{
  queries.push(sql);
  if(sql.includes("status='published' FOR NO KEY UPDATE"))return {rows:[{id:'base'}]};
  if(sql.includes('status,parent_revision_id'))return {rows:[{id:'draft',status:'draft',parent_revision_id:'base'}]};
  if(sql.includes('FROM character_techniques'))return {rows:[{kind:'technique',definition_id:'lost-technique',affected:'1'}]};
  return {rows:playable(sql)};
 },release:()=>queries.push('RELEASE')};
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'draft'}]:playable(sql)}),connect:async()=>client});
 const loadMaps=async()=>[];
 const review=await studio.review('draft',loadMaps);
 await assert.rejects(studio.activate({revisionId:'draft',expectedPublishedId:'base',expectedFingerprint:review.fingerprint,actorAccountId:'admin',loadMaps}),/content_runtime_conflict/);
 assert.ok(!queries.some(sql=>sql.startsWith('UPDATE content_revisions')));
 assert.ok(queries.includes('ROLLBACK'));
 assert.equal(queries.at(-1),'RELEASE');
});

test('publication rolls back immediately when audited gameplay tables are busy',async()=>{
 const queries=[];
 const client={query:async(sql)=>{
  queries.push(sql);
  if(sql.includes("status='published' FOR NO KEY UPDATE"))return {rows:[{id:'base'}]};
  if(sql.includes('status,parent_revision_id'))return {rows:[{id:'draft',status:'draft',parent_revision_id:'base'}]};
  if(sql.startsWith('LOCK TABLE'))throw Object.assign(Error('lock unavailable'),{code:'55P03'});
  return {rows:[]};
 },release:()=>queries.push('RELEASE')};
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'draft'}]:[]}),connect:async()=>client});
 const loadMaps=async()=>[];
 const review=await studio.review('draft',loadMaps);
 await assert.rejects(studio.activate({revisionId:'draft',expectedPublishedId:'base',expectedFingerprint:review.fingerprint,actorAccountId:'admin',loadMaps}),/content_runtime_busy/);
 assert.ok(queries.some(sql=>sql.includes('IN SHARE MODE NOWAIT')));
 assert.ok(!queries.some(sql=>sql.startsWith('UPDATE content_revisions')));
 assert.deepEqual(queries.slice(-2),['ROLLBACK','RELEASE']);
});
