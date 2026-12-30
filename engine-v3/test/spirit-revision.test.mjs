import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSpiritModifiers} from '../src/character/spirit-modifiers.mjs';
const scaling={qualityMultipliers:[1,1.1,1.2,1.3,1.5],flatGrowth:1.5,percentTarget:5,percentTargetLevel:9,maxUpgrade:10};
test('spirit equipment uses the session revision even after another revision is published',async()=>{
 const calls=[];
 const db={query:async(sql,args)=>{calls.push({sql,args});if(sql.includes('content_definitions')&&sql.includes('sign_bonuses'))return {rows:[{definition_id:'item_scaling',data:scaling},{definition_id:'sign_bonuses',data:{}}]};if(sql.includes('character_stats'))return {rows:[]};if(sql.includes('inventory_items'))return {rows:[]};if(sql.includes('FROM guild_members')){assert.deepEqual(args,['hero','old-revision']);return {rows:[]};}if((sql.includes('FROM character_streaks')||sql.includes('FROM character_titles')||sql.includes('FROM character_medals')||sql.includes('character_transformation_state')||sql.includes('FROM character_rebirth')))return {rows:[]};throw Error('Unexpected query '+sql);}};
 const result=await loadSpiritModifiers(db,'hero','old-revision');
 assert.deepEqual(result,{signChancePct:0,earnChancePct:0,extraPointChancePct:0});
 assert.equal(calls[0].args[0],'old-revision');
 assert.ok(calls.every(c=>!c.sql.includes("status='published'")));
});
