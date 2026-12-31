import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSpiritModifiers} from '../src/character/spirit-modifiers.mjs';
const scaling={qualityMultipliers:[1,1.1,1.2,1.3,1.5],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
test('spirit equipment uses the session revision even after another revision is published',async()=>{
 const calls=[];
 const db={query:async(sql,args)=>{calls.push({sql,args});
  if(sql.includes('FROM characters c WHERE'))return {rows:[{id:'hero'}]};
  if(sql.includes('SELECT status FROM content_revisions'))return {rows:[{status:'archived'}]};
  if(sql.includes('content_definitions'))return {rows:args[2].includes('item_scaling')?[{definition_id:'item_scaling',data:scaling},{definition_id:'sign_bonuses',data:{}}]:[]};
  throw Error('Unexpected query '+sql);}};
 const result=await loadSpiritModifiers(db,'hero','old-revision');
 assert.deepEqual(result,{signChancePct:0,earnChancePct:0,extraPointChancePct:0});
 const revisions=calls.filter(c=>c.sql.includes('content_')).map(c=>c.args[0]);
 assert.ok(revisions.length&&revisions.every(id=>id==='old-revision'));
 assert.ok(calls.every(c=>!c.sql.includes("status='published'")));
});
