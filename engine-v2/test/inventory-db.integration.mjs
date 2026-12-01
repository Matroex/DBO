import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {grantItem,moveBagItem,listInventory} from '../src/inventory/repository.mjs';
test('grant distinct equipment, keep occupied cells in place and reject full bag',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});const c=await pool.connect();
 try{
 await c.query('BEGIN');
 const a=(await c.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['inv_'+randomUUID(),'test'])).rows[0].id;
 const id=(await c.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Inventory test','saiyan',0) RETURNING id",[a])).rows[0].id;
 const rev=(await c.query("INSERT INTO content_revisions(schema_version) VALUES(1) RETURNING id")).rows[0].id;
 await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','test-sword',$2)",[rev,JSON.stringify({qualityIds:['common'],stackable:false})]);
 const input={characterId:id,revisionId:rev,definitionId:'test-sword',qualityId:'common',quantity:2,capacity:2};
 const items=await grantItem(c,input);
 assert.equal(items.length,2);assert.notEqual(items[0].id,items[1].id);
 await assert.rejects(grantItem(c,{...input,quantity:1}),/Inventory full/);
 await assert.rejects(moveBagItem(c,{characterId:id,itemId:items[0].id,destination:1,capacity:2}),/Bag slot occupied/);
 const list=await listInventory(c,id);assert.equal(list[0].id,items[0].id);assert.equal(list[1].id,items[1].id);
 // Batch allocation preserves the first free slots and distinct item identities.
 await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','test-material',$2)",[rev,{qualityIds:['common'],stackable:true}]);
 const batch=await grantItem(c,{...input,quantity:100,capacity:103});
 assert.deepEqual(batch.map(item=>item.bag_slot),Array.from({length:100},(_,i)=>i+2));
 assert.equal(new Set(batch.map(item=>item.id)).size,100);
 assert.ok(batch.every(item=>item.quantity==='1'));
 const stack=await grantItem(c,{...input,definitionId:'test-material',quantity:1000000,capacity:103});
 assert.equal(stack.length,1);
 assert.equal(stack[0].bag_slot,102);
 assert.equal(stack[0].quantity,'1000000');
 await assert.rejects(grantItem(c,{...input,quantity:2,capacity:103}),/Inventory full/);
 assert.equal((await listInventory(c,id)).length,103);
 await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','test-tall',$2)",[rev,{qualityIds:['common'],stackable:false,slot:'bron'}]);
 const tall=(await grantItem(c,{...input,definitionId:'test-tall',quantity:1,capacity:120}))[0];
 assert.equal(tall.bag_slot,103);
 await assert.rejects(moveBagItem(c,{characterId:id,itemId:tall.id,destination:114,capacity:120,revisionId:rev}),/Bag slot occupied/);
 const moved=await grantItem(c,{...input,definitionId:'test-material',quantity:1,capacity:120});
 assert.equal(moved[0].bag_slot,104);
 await assert.rejects(moveBagItem(c,{characterId:id,itemId:moved[0].id,destination:109,capacity:120,revisionId:rev}),/Bag slot occupied/);
 await moveBagItem(c,{characterId:id,itemId:tall.id,destination:105,capacity:120,revisionId:rev});
 assert.equal((await listInventory(c,id)).find(item=>item.id===tall.id).bag_slot,105);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
