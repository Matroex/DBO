import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {access} from 'node:fs/promises';
import pg from 'pg';
import {applyInventoryPlan,listInventoryPlans} from '../src/inventory/plan-service.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {equipItem} from '../src/inventory/equipment.mjs';
import {bossAvailability,bossLimitBonus} from '../src/battle/boss-availability.mjs';
import {loadItemViewRules,itemTooltipView} from '../src/inventory/item-view.mjs';
const pvmOnly=['expBonusPct','bossDailyLimit','doublePvmExpPct'];
test('Zagubiony Zwój wzmocnienia i kamień zmiany na prawdziwej zawartości i bazie',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const def=async key=>(await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[revisionId,key])).rows[0]?.data;
  for(const [key,name,image] of [['lost-enhancement-scroll','Zagubiony Zwój wzmocnienia','zagubiony-zwoj-wzmocnienia.png'],['lost-change-stone','Zagubiony kamień zmiany','zagubiony-kamien-zmiany.png']]){
   const d=await def(key);assert.equal(d.name,name);assert.equal(d.image,'assets/items/'+image);assert.equal(d.tradeable,false);assert.equal(d.sellable,false);assert.equal(d.stackable,true);
   await access(new URL('../../assets/items/'+image,import.meta.url));
  }
  // Saiyan jest w opublikowanych pulach PvM.
  const rules=(await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='plan_rules'",[revisionId])).rows[0].data;
  for(const [slot,pool] of Object.entries(rules.plans))for(const k of pool)if(k.endsWith('_majin'))assert.ok(pool.includes(k.replace('majin','saiyan')),slot+' '+k);
  assert.ok(rules.plans.bron.includes('raceDamage_saiyan'));assert.ok(rules.plans.opaska.includes('raceReduction_saiyan'));assert.ok(rules.plans.pierscien.includes('fixed_raceDamage_saiyan'));
  assert.equal(rules.plans.bron.filter(k=>k==='raceDamage_saiyan').length,1);

  const accountId=(await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['lost_'+randomUUID()])).rows[0].id;
  const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,500) RETURNING id",[accountId,'Lost'+randomUUID().slice(0,8)])).rows[0].id;
  const q=(sql,...a)=>pool.query(sql,[id,...a]);
  const add=async(key,slot,attributes={},qty=1)=>(await q("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,$2,'common',$3,$4,$5::jsonb) RETURNING id",key,qty,slot,JSON.stringify(attributes))).rows[0].id;
  const scroll=await add('lost-enhancement-scroll',1,{},5),stone=await add('lost-change-stone',2,{},3);
  const ring=await add('pvp-500-pierscien',3),shirt=await add('starter-blue-kimono',4),chi=await add('smith-chi-1',5);
  const run=(source,target,random=()=>0)=>applyInventoryPlan(pool,{accountId,characterId:id,operationId:randomUUID(),sourceItemId:source,targetItemId:target},random);
  const attrs=async item=>(await q('SELECT attributes FROM inventory_items WHERE character_id=$1 AND id=$2',item)).rows[0].attributes;

  // Lista celów pokazuje oba przedmioty tylko tam, gdzie mogą działać.
  let listing=await listInventoryPlans(pool,{accountId,characterId:id});
  assert.ok(listing.sources.some(s=>s.definitionId==='lost-enhancement-scroll'&&s.quantity==='5'));
  const ops=itemId=>listing.targets.find(t=>t.id===itemId)?.operations.map(o=>o.sourceId)??[];
  assert.ok(ops(ring).includes('lost-enhancement-scroll'));assert.ok(!ops(ring).includes('lost-change-stone'));
  assert.ok(!ops(chi).includes('lost-enhancement-scroll'));

  await assert.rejects(run(stone,ring),/plan_unavailable/);
  assert.equal(Number((await q('SELECT quantity FROM inventory_items WHERE character_id=$1 AND id=$2',stone)).rows[0].quantity),3);
  const picked=new Set();
  for(let n=1;n<=3;n++){
   // Losowanie 0.999 nie może nigdy zakończyć się porażką: szansa zawsze 100%.
   const r=await run(scroll,ring,()=>.999999);
   assert.equal(r.success,true);assert.equal(r.chance,100);assert.equal(r.attributes.lost.length,n);
   const a=await attrs(ring);assert.equal(a.lost.length,n);for(const [k] of a.lost){assert.ok(!pvmOnly.includes(k));picked.add(k);}
  }
  assert.equal(picked.size,3);
  await assert.rejects(run(scroll,ring),/plan_unavailable/);
  assert.equal(Number((await q('SELECT quantity FROM inventory_items WHERE character_id=$1 AND id=$2',scroll)).rows[0].quantity),2);
  // Zwykły zwój wzmocnienia nadal ma własny limit czterech i osobne bonusy.
  const plans=await add('reinforcement-plans',6,{},1);
  const normal=await run(plans,ring,()=>0);assert.equal(normal.attributes.plans.length,1);assert.equal(normal.attributes.lost.length,3);
  // Kamień zmiany losuje od nowa dokładnie 3 bonusy i nie rusza zwykłych.
  const before=(await attrs(ring));
  const changed=await run(stone,ring,()=>.5);
  assert.equal(changed.attributes.lost.length,3);assert.deepEqual(changed.attributes.plans,before.plans);
  assert.notDeepEqual(changed.attributes.lost,before.lost);
  assert.equal(Number((await q('SELECT quantity FROM inventory_items WHERE character_id=$1 AND id=$2',stone)).rows[0].quantity),2);
  // Zwykły zwój zmiany nie dotyka bonusów 5-7.
  const change=await add('change-scroll',7,{},1);
  assert.deepEqual((await run(change,ring,()=>.3)).attributes.lost,changed.attributes.lost);
  // Kamień na przedmiocie bez bonusów 5-7 nie działa.
  await assert.rejects(run(stone,shirt),/plan_unavailable/);
  // PvM dostaje także bonusy PvM-only.
  const seen=new Set();
  for(let i=0;i<25;i++){
   await q("UPDATE inventory_items SET attributes='{}'::jsonb WHERE character_id=$1 AND id=$2",shirt);
   const s=await add('lost-enhancement-scroll',100+i);
   seen.add((await run(s,shirt,(i=>()=>(i*0.137)%1)(i+1))).attributes.lost[0][0]);}
  assert.ok(seen.size>5);

  // Efekty w walce: PvP pierścień z bonusami 5-7 trafia do migawki i do uczestnika pojedynku.
  await q("UPDATE inventory_items SET attributes=$3::jsonb WHERE character_id=$1 AND id=$2",ring,JSON.stringify({lost:[['hp',10000,0],['raceDamage_saiyan',15,0],['enemyAttackReductionPct',20,0]]}));
  const bare=await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'});
  const equipRing=async(itemId,slot,set)=>{const c=await pool.connect();try{await c.query('BEGIN');await equipItem(c,{characterId:id,itemId,revisionId,set,slot});await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
  await equipRing(ring,'pierscien','pvp');
  const worn=await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'});
  await q("UPDATE inventory_items SET attributes='{}'::jsonb WHERE character_id=$1 AND id=$2",ring);
  // +10000 HP z bonusu 5-7, mnożone procentami HP z pozostałego sprzętu.
  const gain=worn.maxHp-(await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'})).maxHp;
  assert.ok(gain>=10000&&gain<=11500,String(gain));
  assert.ok(worn.maxHp>bare.maxHp);
  const foe={...worn,character:{race_id:'saiyan'},bonuses:worn.bonuses,equipment:[{raceReduction_saiyan:4,enemyAttackReductionPct:25}]};
  const mine=buildDuelParticipant(worn,foe,[]);
  assert.equal(mine.fighter.normal.outgoingRacePct,15);assert.equal(mine.fighter.normal.incomingRacePct,4);
  assert.equal(mine.fighter.attack,worn.competitiveAttack*.75);

  // Limit walk z bossami: PvM-only bonus z założonego zestawu PvM.
  const bossId='centralforest:boss';
  const base=(await bossAvailability(pool,{characterId:id,bossId,revisionId})).maxWins;
  await q("UPDATE inventory_items SET attributes=$3::jsonb WHERE character_id=$1 AND id=$2",shirt,JSON.stringify({lost:[['bossDailyLimit',5,0],['expBonusPct',100,0],['doublePvmExpPct',20,0]]}));
  await equipRing(shirt,'zbroja','main');
  assert.equal(await bossLimitBonus(pool,id,revisionId),5);
  const withLimit=await bossAvailability(pool,{characterId:id,bossId,revisionId});
  assert.equal(withLimit.maxWins,base+5);assert.equal(withLimit.remaining,base+5);
  const pvm=await loadPlayerSnapshot(pool,id,revisionId);
  assert.equal(pvm.equipment.reduce((n,i)=>n+(i.expBonusPct??0),0),100);
  assert.equal(pvm.equipment.reduce((n,i)=>n+(i.doublePvmExpPct??0),0),20);

  // Dymek: bonusy 5-7 w widoku przedmiotu.
  const view=itemTooltipView(await loadItemViewRules(pool),{definition_id:'starter-blue-kimono',quality_id:'common',upgrade_level:0,attributes:{plans:[['critChance',2,0]],lost:[['averageDamagePct',15,0],['hp',10000,0]]}},await def('starter-blue-kimono'));
  assert.deepEqual(view.planBonuses,[['critChance',2,0]]);assert.deepEqual(view.lostBonuses,[['averageDamagePct',15,0],['hp',10000,0]]);
 }finally{await pool.end();}
});
