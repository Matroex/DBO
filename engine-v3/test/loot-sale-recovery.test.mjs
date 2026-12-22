import test from 'node:test';
import assert from 'node:assert/strict';
import {receiveBattleLoot} from '../src/client/loot-receipt.mjs';
import {enrichWorldLoot} from '../src/battle/world-status-http.mjs';
test('loot claim forwards the selected indices without modifying selection',async()=>{
 const sell=[2,0];let sent;
 const api={claimBattle:async(...args)=>{sent=args;return {replayed:false,items:[],soldGold:'100'};}};
 const receipt=await receiveBattleLoot(api,'hero','battle',sell);
 assert.deepEqual(sent,['hero','battle',[2,0]]);
 assert.notEqual(sent[2],sell);assert.equal(receipt.soldGold,'100');
});
test('sale metadata uses pinned revision and excludes forbidden items',async()=>{
 const pool={query:async(sql,args)=>{if(sql.includes('content_revisions'))return {rows:[]};assert.deepEqual(args,['revision','item',['normal','quest-turtle-stone','protected']]);return {rows:[{definition_id:'normal',data:{name:'Normal',sell:5}},{definition_id:'quest-turtle-stone',data:{sell:50}},{definition_id:'protected',data:{sell:10,sellable:false}}]};}};
 const pendingLoot=['normal','quest-turtle-stone','protected'].map((definitionId,index)=>({definitionId,index,quantity:3}));
 const result=await enrichWorldLoot(pool,{revision_id:'revision'},{pendingLoot});
 assert.deepEqual(result.pendingLoot.map(i=>[i.sellable,i.saleGold]),[[true,'15'],[false,'0'],[false,'0']]);
});
