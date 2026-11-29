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
