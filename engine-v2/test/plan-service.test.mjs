import test from 'node:test';
import assert from 'node:assert/strict';
import {applyInventoryPlan} from '../src/inventory/plan-service.mjs';
const sourceItemId='11111111-1111-4111-8111-111111111111',targetItemId='22222222-2222-4222-8222-222222222222',operationId='33333333-3333-4333-8333-333333333333';
const args={accountId:'account',characterId:'hero',sourceItemId,targetItemId,operationId};
function fixture({quantity=2,owned=true,fail=false}={}){
 let receipt,attrs={plans:[['critChance',2,0]],inheritance:{attack:20}};
 const calls=[];
 const c={release(){},async query(sql,params){
  calls.push(sql);
  if(sql.startsWith('SELECT id FROM characters'))return {rowCount:owned?1:0};
  if(sql.startsWith('SELECT source_item_id'))return {rows:receipt?[receipt]:[]};
  if(sql.includes('FROM content_revisions'))return {rows:[{id:'rev'}]};
  if(sql.startsWith('SELECT')&&sql.includes('FROM inventory_items'))return {rows:[{id:sourceItemId,definition_id:'reinforcement-plans',quantity,data:{}},{id:targetItemId,definition_id:'sword',quantity:1,bag_slot:7,attributes:attrs,data:{slot:'bron',stackable:false}}]};
  if(sql.startsWith('UPDATE inventory_items SET attributes'))attrs=JSON.parse(params[2]);
  if(sql.includes('quantity=quantity-1'))quantity--;
  if(sql.startsWith('DELETE FROM inventory_items'))quantity=0;
  if(sql.startsWith('INSERT INTO inventory_plan_operations')){
   if(fail)throw Error('write_failed');
   receipt={source_item_id:params[2],target_item_id:params[3],result:JSON.parse(params[5])};
  }
  return {rows:[]};
 }};
 return {pool:{connect:async()=>c},calls,quantity:()=>quantity,attrs:()=>attrs};
}
test('successful attempt consumes one material, preserves target slot and replays receipt',async()=>{
 const f=fixture();const result=await applyInventoryPlan(f.pool,args,()=>0);
 assert.equal(result.success,true);assert.equal(result.bagSlot,7);assert.equal(f.quantity(),1);
 assert.equal(f.attrs().plans.length,2);
 assert.deepEqual(await applyInventoryPlan(f.pool,args,()=>{throw Error('must not reroll');}),result);
 assert.equal(f.quantity(),1);
 await assert.rejects(applyInventoryPlan(f.pool,{...args,targetItemId:'44444444-4444-4444-8444-444444444444'}),/operation_conflict/);
});
test('failure consumes final material but does not update target',async()=>{
 const f=fixture({quantity:1});const result=await applyInventoryPlan(f.pool,args,()=>.99);
 assert.equal(result.success,false);assert.equal(f.quantity(),0);
 assert.equal(f.attrs().plans.length,1);
 assert.ok(!f.calls.some(s=>s.startsWith('UPDATE inventory_items SET attributes')));
});
test('unauthorized character cannot consume inventory',async()=>{
 const f=fixture({owned:false});await assert.rejects(applyInventoryPlan(f.pool,args),/character_missing/);
 assert.equal(f.quantity(),2);assert.equal(f.calls.at(-1),'ROLLBACK');
});
test('receipt write failure requests rollback rather than commit',async()=>{
 const f=fixture({fail:true});await assert.rejects(applyInventoryPlan(f.pool,args,()=>0),/write_failed/);
 assert.equal(f.calls.at(-1),'ROLLBACK');assert.ok(!f.calls.includes('COMMIT'));
});
