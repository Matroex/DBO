// Wymaga bazy po wszystkich migracjach (DATABASE_URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {grantItem,listInventory,destroyBagItem,defaultBagCapacity} from '../src/inventory/repository.mjs';
import {useOnItem,grantMarkRemnants} from '../src/inventory/marks.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {loadResolvedEquipment} from '../src/battle/player-snapshot.mjs';
import {itemTooltipView,loadItemViewRules} from '../src/inventory/item-view.mjs';
import {MarkTraderService} from '../src/character/mark-trader.mjs';
import {validateItemScalingRules} from '../dist/domain/item-scaling.js';
import {parseMarkItem} from '../src/client/marks.mjs';

test('marks: insert, break, clean, extract, destroy, bag, NPC, battle bonuses',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  const account=(await c.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['marks_'+randomUUID(),'test'])).rows[0].id;
  const id=(await c.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'Z'+randomUUID().slice(0,8)])).rows[0].id;
  const rev=(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const items=(await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item'",[rev])).rows;
  const weapon=items.find(i=>i.data.slot==='bron'&&i.data.stackable===false&&i.data.qualityIds.includes('common')&&i.data.category!=='pvp').definition_id;
  const grant=async(definitionId,quantity=1,bound=false)=>(await grantItem(c,{characterId:id,revisionId:rev,definitionId,qualityId:'common',quantity,capacity:defaultBagCapacity,bound}))[0].id;
  const row=async itemId=>(await c.query('SELECT definition_id,quantity,attributes,bag_slot FROM inventory_items WHERE id=$1',[itemId])).rows[0];
  const total=async definitionId=>Number((await c.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definitionId])).rows[0].n);
  const tx=async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const out=await fn(client);await client.query('COMMIT');return out;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}};
  const use=(itemId,targetId,roll,extra={})=>tx(client=>useOnItem(client,{characterId:id,itemId,targetId,operationId:randomUUID(),...extra},roll));

  const sword=await grant(weapon);
  const turtles=await grant('mark-zolw-5',3);
  const crow=await grant('mark-kruk-1');
  const strength=await grant('mark-sila-0');
  await assert.rejects(use(strength,sword),/mark_not_allowed/);
  assert.equal(await total('mark-sila-0'),1,'red target consumes nothing');

  // Dwa równoległe żądania z tym samym numerem operacji: jedna próba, jeden znak zużyty.
  const operationId=randomUUID();
  const twice=await Promise.all([0,1].map(()=>tx(client=>useOnItem(client,{characterId:id,itemId:turtles,targetId:sword,operationId},()=>0))));
  assert.deepEqual(twice.map(r=>r.replayed).sort(),[false,true]);
  assert.equal(await total('mark-zolw-5'),2);
  assert.deepEqual((await row(sword)).attributes.marks,[{type:'zolw',level:5}]);
  await assert.rejects(use(turtles,sword,()=>0),/mark_not_allowed/,'same type twice');

  assert.equal((await use(crow,sword,()=>99)).success,false);
  assert.deepEqual((await row(sword)).attributes.marks,[{type:'zolw',level:5},{broken:true}]);

  // Bonus w walce liczy się z wersji zawartości walki; bez reguł znaków nie ma bonusu.
  await c.query("UPDATE inventory_items SET bag_slot=NULL,equipment_slot='main:bron' WHERE id=$1",[sword]);
  const scaling=validateItemScalingRules((await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND definition_id='item_scaling'",[rev])).rows[0].data);
  const bonus=async revision=>(await loadResolvedEquipment(c,id,revision,scaling,{})).filter(e=>e.resolved.attackValuePct===10).length;
  assert.equal(await bonus(rev),1);
  const old=(await c.query("INSERT INTO content_revisions(schema_version) VALUES(1) RETURNING id")).rows[0].id;
  await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND definition_id<>'mark_rules'",[old,rev]);
  assert.equal(await bonus(old),0);
  const view=itemTooltipView(await loadItemViewRules(c),{definition_id:weapon,quality_id:'common',upgrade_level:0,attributes:(await row(sword)).attributes},items.find(i=>i.definition_id===weapon).data);
  assert.deepEqual(view.marks.map(m=>m.broken?'x':m.percent),[10,'x']);

  // Oczyszczacz usuwa tylko zniszczone; Zaciągnięcie oddaje wybrany znak, także z założonego przedmiotu.
  const cleaner=await grant('oczyszczacz-ekwipunku');
  assert.equal((await use(cleaner,sword)).cleaned,1);
  assert.equal(await total('oczyszczacz-ekwipunku'),0);
  const siphon=await grant('zaciagniecie-energii');
  await assert.rejects(use(siphon,sword,undefined,{index:1}),/mark_not_allowed/);
  await use(siphon,sword,undefined,{index:0});
  assert.equal((await row(sword)).attributes.marks,undefined);
  assert.equal(await total('mark-zolw-5'),3);

  // Zniszczenie znaku daje szczątki według poziomu.
  const [turtle]=(await listInventory(c,id)).filter(i=>i.definition_id==='mark-zolw-5');
  await tx(async client=>{const gone=await destroyBagItem(client,{characterId:id,itemId:turtle.id});await grantMarkRemnants(client,id,gone.definition_id,false);});
  assert.equal(await total('szczatki-znakow'),25);

  // NPC: 100 szczątków = sakwa; dwa równoległe kliknięcia nie dublują.
  const {rows:[map]}=await c.query('SELECT map_id FROM character_world_location LIMIT 1');
  await c.query('INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,10,10,now())',[id,map?.map_id??'test']);
  const service=new MarkTraderService(pool,{loadMap:async()=>({npc:[{markTraderId:'mistrz-znakow',x:10,y:10}]})});
  const exchange=operation=>service.exchange(account,id,'mistrz-znakow',{quantity:1,cost:100,operationId:operation});
  await assert.rejects(exchange(randomUUID()),/not_enough_remnants/);
  await grant('szczatki-znakow',175);
  const results=await Promise.allSettled([exchange(randomUUID()),exchange(randomUUID()),exchange(randomUUID())]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,2);
  assert.equal(await total('szczatki-znakow'),0);
  assert.equal(await total('sakwa-znakow'),2);
  await assert.rejects(service.buy(account,id,'mistrz-znakow',{itemId:'oczyszczacz-ekwipunku',quantity:1,price:1,operationId:randomUUID()}),/price_changed/);
  await assert.rejects(service.buy(account,id,'mistrz-znakow',{itemId:'oczyszczacz-ekwipunku',quantity:1,price:1000000,operationId:randomUUID()}),/Insufficient funds/);

  const bag=(await listInventory(c,id)).find(i=>i.definition_id==='sakwa-znakow');
  const opened=await tx(client=>openUsableItem(client,{characterId:id,itemId:bag.id,operationId:randomUUID()}));
  assert.ok(parseMarkItem(opened.rewards[0].definitionId));
  assert.equal(await total('sakwa-znakow'),1);
 }finally{c.release();await pool.end();}
});
