import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {inventoryHandler} from '../src/inventory/inventory-http.mjs';
import {markBagId,markItemId,markRemnantsId,markRemnantYield} from '../src/client/marks.mjs';
import {calculateWorldKill,createKillBatch} from '../src/battle/world-rewards.mjs';
import {loadChestRules,validateChestRules} from '../src/content/chest-rules.mjs';

const chestItem=id=>/^(szkatulka|klucz)-(skarbu|smoczego|smoka)/.test(id);

test('chest opens with its own key exactly once, and only the radar raises the hidden drop',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const rules=validateChestRules(await loadChestRules(pool,rev.id));
  assert.equal(rules.chests.length,4);
  for(const chest of rules.chests){
   const plus=chest.chestId.endsWith('-plus'),dragon=chest.chestId.includes('smoczego');
   const materials=chest.pool.filter(r=>r.weight===100);
   assert.equal(materials.length,100);assert.ok(materials.every(r=>r.itemId.endsWith('-plus')===plus));
   assert.deepEqual(chest.pool.filter(r=>r.qualityId==='mythic').map(r=>r.itemId),dragon?['zaczarowany-czarny-kij']:[]);
   // [T-004] Przy każdej z 4 części Saiyan poziomu 200 stoją trzy rasowe.
   assert.equal(chest.pool.filter(r=>/^pvp-(nameczanin|majin|demon-mrozu)-200-/.test(r.itemId)).length,12);
   assert.equal(chest.pool.length,dragon?138:137);
  }

  const account=await new AuthService(pool).register('chest_'+randomUUID().slice(0,8),'test-password');
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Chest '+randomUUID().slice(0,8),rev.id]);
  const id=hero.id;
  const give=async(definitionId,quantity,slot)=>(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',$3,$4) RETURNING id",[id,definitionId,quantity,slot])).rows[0].id;
  const count=async definitionId=>Number((await pool.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definitionId])).rows[0].n);
  const open=async(itemId,operationId=randomUUID())=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await openUsableItem(c,{characterId:id,itemId,operationId});await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};

  // Zły klucz: nic nie znika.
  const chest=await give('szkatulka-skarbu',2,200);await give('klucz-smoka',1,201);
  await assert.rejects(open(chest),/chest_key_missing/);
  assert.equal(await count('szkatulka-skarbu'),2);assert.equal(await count('klucz-smoka'),1);

  // Dwa równoległe kliknięcia i jeden klucz: jedna nagroda.
  await give('klucz-skarbu',1,202);
  const settled=await Promise.allSettled([open(chest),open(chest)]);
  assert.deepEqual(settled.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(settled.find(r=>r.status==='rejected').reason.message,/chest_key_missing/);
  assert.equal(await count('szkatulka-skarbu'),1);assert.equal(await count('klucz-skarbu'),0);
  const [reward]=settled.find(r=>r.status==='fulfilled').value.rewards;
  assert.ok(rules.chests.find(c=>c.chestId==='szkatulka-skarbu').pool.some(r=>r.itemId===reward.definitionId));
  assert.ok(await count(reward.definitionId)>=1);

  // To samo żądanie powtórzone nie losuje drugi raz.
  await give('klucz-skarbu',2,203);
  const operation=randomUUID(),first=await open(chest,operation),again=await open(chest,operation);
  assert.equal(again.replayed,true);assert.deepEqual(again.rewards,first.rewards);
  assert.equal(await count('szkatulka-skarbu'),0);assert.equal(await count('klucz-skarbu'),1);

  // Pełny plecak: odmowa niezależnie od tego, czy nagroda dołożyłaby się do stosu, i nic nie znika.
  await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);
  const full=await give('szkatulka-skarbu',2,0);await give('klucz-skarbu',2,1);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) SELECT $1,coalesce(($2::text[])[g-1],'malz'),'common',1,g FROM generate_series(2,5999) g",[id,rules.chests.find(c=>c.chestId==='szkatulka-skarbu').pool.map(r=>r.itemId)]);
  // Każda pozycja puli ma już stos, więc bez sprawdzenia z góry większość losowań by się udała.
  for(let i=0;i<5;i++)await assert.rejects(open(full),/Inventory full/);
  assert.equal(await count('szkatulka-skarbu'),2);assert.equal(await count('klucz-skarbu'),2);

  // Drop: rzut 0,19% jest powyżej szansy bazowej (0,18%), więc wypada tylko z radarem (×2).
  const row={character_id:id,revision_id:rev.id,state:{mode:'mob'}};
  const {rows:[boss]}=await pool.query("SELECT definition_id AS id,(data->>'level')::int AS level FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND data->>'mode'='boss' ORDER BY definition_id LIMIT 1",[rev.id]);
  const kills={
   mob:{state:{mode:'mob'},enemy:{id:'forest:mob:2',level:13}},
   boss:{state:{mode:'boss'},enemy:{id:boss.id,level:boss.level}},
   towerMob:{state:{mode:'tower'},enemy:{floor:1,towerBoss:false}},
   towerBoss:{state:{mode:'tower'},enemy:{floor:1,towerBoss:true}},
   dungeonCommander:{state:{mode:'dungeon'},enemy:{dungeonCommander:true}}
  };
  const dropped=async(name,roll=0.0019)=>{
   const {state,enemy}=kills[name];
   // Zwycięstwo z bossem Wieży zalicza piętro, więc przed każdym wracamy pod nie.
   await pool.query('INSERT INTO character_power_tower(character_id,floor) VALUES($1,0) ON CONFLICT(character_id) DO UPDATE SET floor=0',[id]);
   const result=await calculateWorldKill(pool,{...row,state},{at:Date.now(),enemy,playerLevel:1,batch:createKillBatch()},()=>roll);
   return result.items.map(i=>i.definitionId).filter(chestItem);
  };
  const effect=itemId=>pool.query("INSERT INTO character_shop_effects(character_id,item_id,starts_at,ends_at) VALUES($1,$2,now()-interval '1 minute',now()+interval '1 hour')",[id,itemId]);
  for(const name of Object.keys(kills))assert.deepEqual(await dropped(name,0.0017),['szkatulka-skarbu'],name+' drops at level 1');
  // Inne premie do dropu nie działają (w Wieży także premia do ukrytego dropu z bossa).
  await effect('wzmocniony-radar');
  for(const name of Object.keys(kills))assert.deepEqual(await dropped(name),[],name+' ignores other bonuses');
  await effect('smoczy-radar-precyzyjny');
  for(const name of Object.keys(kills))assert.deepEqual(await dropped(name),['szkatulka-skarbu','klucz-skarbu'],name+' with radar');
 }finally{await pool.end();}
});

// [48] Otwieranie po kilka i niszczenie podanej ilości, przez to samo API co przeglądarka.
test('opening many and destroying a chosen quantity never exceed the stack',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const account=await new AuthService(pool).register('many_'+randomUUID().slice(0,8),'test-password');
  const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Many '+randomUUID().slice(0,8),rev.id]);
  const handle=inventoryHandler({authenticate:async()=>account},pool);
  const post=body=>handle({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}},'/api/v1/characters/'+id+'/inventory');
  const give=async(definitionId,quantity,slot)=>(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',$3,$4) RETURNING id",[id,definitionId,quantity,slot])).rows[0].id;
  const count=async definitionId=>Number((await pool.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definitionId])).rows[0].n);
  const open=(itemId,quantity,operationId=randomUUID())=>post({action:'open',itemId,quantity,operationId});
  const clear=()=>pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);

  // Więcej niż w stosie: nic nie znika.
  const chest=await give('szkatulka-skarbu',7,0);await give('klucz-skarbu',3,1);
  assert.equal((await open(chest,10)).body.error,'not_enough_items');
  assert.equal(await count('szkatulka-skarbu'),7);

  // Trzy klucze na pięć szkatułek: otwarte trzy, reszta zostaje; powtórka żądania nie otwiera drugi raz.
  const operation=randomUUID(),first=await open(chest,5,operation),again=await open(chest,5,operation);
  assert.deepEqual([first.status,first.body.receipt.opened,first.body.receipt.stopped],[200,3,'chest_key_missing']);
  assert.equal(again.body.receipt.replayed,true);
  assert.equal(await count('szkatulka-skarbu'),4);assert.equal(await count('klucz-skarbu'),0);

  // Jedno wolne pole: jedna skrzynia się otwiera, reszta czeka. Zapychacze różnią się, żeby porządkowanie ich nie połączyło.
  await clear();
  const box=await give('skrzynia-lesnego-wojownika',6,0);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) SELECT $1,'malz','common',1,g,jsonb_build_object('n',g) FROM generate_series(1,5999) g WHERE g<>182",[id]); // George to materiał, więc wolne pole musi być w IV–VI.
  const partial=(await open(box,5)).body.receipt;
  assert.deepEqual([partial.opened,partial.stopped,partial.rewards],[1,'inventory_full',[{definitionId:'george',quantity:1}]]);
  assert.equal(await count('skrzynia-lesnego-wojownika'),5);
  assert.equal((await open(box,5)).body.error,'inventory_full');

  // Dwa równoległe „Otwórz 5” na pięciu sztukach: tylko jedno przechodzi.
  await clear();
  const five=await give('skrzynia-lesnego-wojownika',5,0);
  const both=await Promise.all([open(five,5),open(five,5)]);
  assert.deepEqual(both.map(r=>r.status).sort(),[200,409]);
  assert.equal(await count('george'),5);

  // Fasolki nie dają przedmiotów, więc nie idą po kilka i nic się nie zużywa.
  const beans=await give('zen-bean-green',5,50);
  assert.equal((await open(beans,5)).body.error,'item_not_usable');
  assert.equal(await count('zen-bean-green'),5);

  // Niszczenie: za dużo i nieaktualny stos odrzucone, dwa równoległe kliknięcia niszczą raz, szczątki za każdą sztukę.
  await clear();
  const mark=await give(markItemId('zolw',1),10,0);
  const destroy=(quantity,expected)=>post({action:'destroy',itemId:mark,quantity,expected});
  assert.equal((await destroy('11','10')).body.error,'not_enough_items');
  const clicks=await Promise.all([destroy('4','10'),destroy('4','10')]);
  assert.deepEqual(clicks.map(r=>r.status).sort(),[200,409]);
  assert.equal(clicks.find(r=>r.status===409).body.error,'stack_changed');
  assert.equal(await count(markItemId('zolw',1)),6);
  assert.equal(await count(markRemnantsId),4*markRemnantYield[1]);
 }finally{await pool.end();}
});

// [48] po review: odmowa z braku miejsca nie zależy od losu, a udana dziesiątka zużywa dokładnie dziesięć.
test('random bags check for room before drawing and ten chests open in one go',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const account=await new AuthService(pool).register('room_'+randomUUID().slice(0,8),'test-password');
  const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Room '+randomUUID().slice(0,8),rev.id]);
  const handle=inventoryHandler({authenticate:async()=>account},pool);
  const open=(itemId,quantity)=>handle({method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({action:'open',itemId,quantity,operationId:randomUUID()}));}},'/api/v1/characters/'+id+'/inventory');
  const give=async(definitionId,quantity,slot)=>(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',$3,$4) RETURNING id",[id,definitionId,quantity,slot])).rows[0].id;
  const count=async pattern=>Number((await pool.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id LIKE $2',[id,pattern])).rows[0].n);
  const clear=()=>pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);

  const chest=await give('szkatulka-skarbu',10,0);await give('klucz-skarbu',10,1);
  const chests=(await open(chest,10)).body;
  assert.deepEqual([chests.receipt.opened,chests.receipt.stopped],[10,undefined]);
  assert.equal(await count('szkatulka-skarbu'),0);assert.equal(await count('klucz-skarbu'),0);

  // Sakwa znaków: w każdym wolnym polu coś leży, a stos sakw zostaje, więc odmowa za każdym razem.
  await clear();
  const bags=await give(markBagId,5,0);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) SELECT $1,'malz','common',1,g,jsonb_build_object('n',g) FROM generate_series(1,5999) g",[id]);
  for(let i=0;i<5;i++)assert.equal((await open(bags,5)).body.error,'inventory_full');
  assert.equal(await count(markBagId),5);assert.equal(await count('mark-%'),0);

  // Jedna karta energii pełna: cząstka odmawia przy każdej próbie, niezależnie od wylosowanego rodzaju.
  await clear();
  const particles=await give('ki-particle',10,0);
  const {rows:[{quality}]}=await pool.query("SELECT data->'qualityIds'->>0 AS quality FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id='energia-ki-boga'",[rev.id]);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,attributes) SELECT $1,'energia-ki-boga',$2,1,'{\"bonuses\":[\"raceReduction\"]}'::jsonb FROM generate_series(1,60)",[id,quality]);
  for(let i=0;i<5;i++)assert.equal((await open(particles,5)).body.error,'ki_store_full');
  assert.equal(await count('ki-particle'),10);assert.equal(await count('energia-ki-%'),60);
 }finally{await pool.end();}
});
