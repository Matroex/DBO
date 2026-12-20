import pg from 'pg';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {materializeWorldLoot} from '../src/battle/world-rewards.mjs';
import {rollWorldMobLoot} from '../dist/domain/world-loot.js';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
const c=new pg.Client({connectionString:process.env.DATABASE_URL});
await c.connect();
try{
 await c.query('BEGIN');
 for(const table of ['inventory_items','character_item_operation_receipts','character_ki_particle_drops']){
  await c.query('CREATE TEMP TABLE '+table+' (LIKE public.'+table+' INCLUDING ALL)');
 }
 await c.query('CREATE TEMP TABLE characters(id uuid PRIMARY KEY)');
 const characterId=randomUUID(),other=randomUUID(),itemId=randomUUID();
 await c.query('INSERT INTO characters VALUES($1),($2)',[characterId,other]);
 const {revision_id,data:hidden}=(await c.query("SELECT revision_id,data FROM content_definitions JOIN content_revisions r ON revision_id=r.id WHERE status='published' AND definition_id='world_hidden'")).rows[0];
 const roll=(playerLevel,n)=>rollWorldMobLoot({common:{rows:[]},hidden},{playerLevel,smithBonusPct:0,bonuses:{gearPct:100,spiritPct:100,chipPct:100,doublePct:100,relativePct:100}},()=>n).filter(d=>d.itemId==='ki-particle');
 assert.equal(roll(99,0).length,0);
 assert.equal(roll(100,.0001).length,0);
 const drops=roll(100,.000099);
 assert.deepEqual(drops,[{itemId:'ki-particle',quantity:1}]);
 const hit=async(id,time)=> (await materializeWorldLoot(c,{revision_id,character_id:id},drops,time)).length;
 const now='2026-12-20T22:59:59Z';
 for(let i=1;i<=151;i++)assert.equal(await hit(characterId,now),i<=150?1:0);
 assert.equal(await hit(other,now),1);
 assert.equal(await hit(characterId,'2026-12-20T23:00:00Z'),1);
 await c.query("INSERT INTO inventory_items(id,character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'ki-particle','common',100,1)",[itemId,characterId]);
 for(let i=0;i<100;i++){
  const input={characterId,itemId,operationId:randomUUID()};
  const a=await openUsableItem(c,input);
  assert.equal(a.rewards.length,1);
  assert.deepEqual((await openUsableItem(c,input)).rewards,a.rewards);
 }
 const rows=(await c.query('SELECT * FROM inventory_items')).rows;
 assert.equal(rows.length,100);
 assert.ok(rows.every(r=>r.quality_id==='dormant'&&r.definition_id.startsWith('energia-ki-')&&Number(r.quantity)===1));
 console.log('OK: 99/100, 0.01%, 150/151, midnight, independent characters, 100 opens + retries, distinct KI:',new Set(rows.map(r=>r.definition_id)).size);
}finally{await c.query('ROLLBACK');await c.end()}
