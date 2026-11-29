import test from 'node:test';
import assert from 'node:assert/strict';
import {StudioPublication} from '../src/content/studio-publication.mjs';
test('review cannot approve a nonexistent content revision as an empty catalog',async()=>{
 let mapCalls=0,queries=0;
 const studio=new StudioPublication({query:async()=>{queries++;return {rows:[]};}});
 await assert.rejects(studio.review('missing',async()=>{mapCalls++;return [];}),/content_revision_missing/);
 assert.equal(queries,1);assert.equal(mapCalls,0);
});
test('review returns a fingerprint for an existing revision',async()=>{
 const studio=new StudioPublication({query:async(sql)=>({rows:sql.includes('FROM content_revisions')?[{id:'existing'}]:[]})});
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
