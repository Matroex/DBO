import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {validateItemScalingRules,scaleItem} from '../dist/domain/item-scaling.js';
import {reforge} from '../dist/domain/reforge.js';
import {qualityRecipeTier} from '../dist/domain/quality-upgrade.js';
// Cały łańcuch przekuć (biały → 100 → 250 → 500) na zawartości z bazy: bonusy za przekucie, dziedziczenie i skalowanie.
test('set bonuses, percent-only inheritance and growth follow the design on real content',async()=>{
 const c=new pg.Client({connectionString:process.env.DATABASE_URL});await c.connect();
 try{
  const rows=(await c.query("SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND (d.kind='item' OR d.definition_id='item_scaling')")).rows;
  const items=new Map(rows.filter(r=>r.kind==='item').map(r=>[r.id,r.data]));
  const scaling=validateItemScalingRules(rows.find(r=>r.id==='item_scaling').data);
  const def=id=>{const d=items.get(id);assert.ok(d,id);return {id,slot:d.slot,quality:qualityRecipeTier(d.defaultQualityId??d.qualityIds[0]),base:d.base??{},growth:d.growth,requiredRaces:d.requiredRaces,requiredRace:d.requiredRace};};
  const walk=(race,white,ids)=>{
   let inst={id:'x',definitionId:white,quality:def(white).quality,level:9,bagSlot:0,inheritance:{},attributes:{}};
   return ids.map(id=>{
    const tgt=def(id);inst=reforge(scaling,{...inst,level:9},def(inst.definitionId),tgt,race,id);
    const endless=/^(royal|earth)-500-/.test(id),inheritance=inst.inheritance;
    return {id,inheritance,at:l=>scaleItem(scaling,tgt.base,tgt.quality,l,true,true,inheritance,endless,tgt.growth)};
   });
  };
  for(const race of ['saiyan','ziemianin']){
   const e=race==='saiyan';
   const sword=walk(race,'starter-red-staff',e?['sayan-50-miecz','sayan-250-miecz','royal-500-miecz-krola-saiyan']:['earth-100-bron','earth-250-bron','earth-500-bron']);
   assert.equal(sword[0].at(0).techniqueAttackMin,10);assert.equal(sword[0].at(9).attackSpeedPct,20);
   assert.deepEqual(sword[1].inheritance,{attackSpeedPct:10});assert.equal(sword[1].at(9).attackValuePct,10);assert.equal(sword[1].at(9).averageDamagePct,10);
   assert.equal(sword[2].at(10).expBonusPct,20);assert.equal(sword[2].at(10).attackSpeedPct,15);
   const belt=walk(race,'starter-white-belt',e?['sayan-50-pas','sayan-250-pas','royal-500-pas-krola-saiyan']:['earth-100-pas','earth-250-pas','earth-500-pas']);
   assert.equal(belt[0].at(0).critChance,1);assert.equal(belt[0].at(9).critChance,10);
   assert.equal(belt[1].inheritance.critChance,5);assert.equal(belt[1].at(9).critChance,15);
   assert.equal(belt[2].inheritance.critChance,7.5);assert.equal(belt[2].at(0).particleTripleChancePct,10);
   const armor=walk(race,'starter-blue-kimono',e?['sayan-50-zbroja','sayan-250-zbroja','royal-500-pancerz-krola-saiyan']:['earth-100-zbroja','earth-250-zbroja','earth-500-zbroja']);
   assert.equal(armor[0].at(9).moveSpeedPct,-10);assert.equal(armor[1].at(9).moveSpeedPct,-15);assert.equal(armor[1].at(0).criticalDamageReduction,1);
   assert.equal(armor[2].at(0).moveSpeedPct,-10);assert.equal(armor[2].at(5).moveSpeedPct,-5);assert.equal(armor[2].at(15).moveSpeedPct,5);
   const boots=walk(race,'starter-black-boots',e?['sayan-50-buty','sayan-250-buty','royal-500-buty-krola-saiyan']:['earth-100-buty','earth-250-buty','earth-500-buty']);
   assert.equal(boots[0].inheritance.moveSpeedPct,2.5);assert.equal(boots[0].at(9).moveSpeedPct,10);
   assert.equal(boots[1].inheritance.moveSpeedPct,5);assert.equal(boots[1].at(9).moveSpeedPct,20);assert.equal(boots[1].at(0).allStatsPct,1);
   assert.equal(boots[2].at(0).techniqueValuePct,10);assert.equal(boots[2].inheritance.moveSpeedPct,10);
   // Zestawy 250 i 500 nie dziedziczą stałych wartości.
   for(const step of [sword[1],sword[2],belt[1],armor[1]])assert.ok(!Object.keys(step.inheritance).some(k=>['attack','defense','hp','maxHp'].includes(k)));
  }
 }finally{await c.end();}
});
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {loadItemViewRules,itemTooltipView} from '../src/inventory/item-view.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {resetContentCache} from '../src/content/content-cache.mjs';
// Już przekute przedmioty biorą bonusy z historii przekuć i aktualnej zawartości, więc zmiany w kreatorze też je odświeżają.
test('reforged items recompute inherited bonuses from their lineage when content changes',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('lin_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Lin '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  // Przedmiot przekuty jeszcze według starych zasad: zapisana kopia ma stałe wartości, ale ma historię przekuć.
  const item={definition_id:'sayan-250-buty',quality_id:'common',upgrade_level:0,quantity:1,attributes:{inheritance:{defense:999,moveSpeedPct:99},lineage:[{id:'starter-black-boots',q:0},{id:'sayan-50-buty',q:0}]}};
  const view=async()=>{const rules=await loadItemViewRules(pool);const d=(await pool.query("SELECT d.data FROM content_definitions d WHERE d.revision_id=$1 AND d.kind='item' AND d.definition_id='sayan-250-buty'",[rev.id])).rows[0].data;return itemTooltipView(rules,item,d).stats;};
  let stats=await view();
  assert.equal(stats.moveSpeedPct,5);assert.equal(stats.defense,undefined,'stałe wartości nie są dziedziczone od 250');
  // Zmiana zawartości źródła (zestaw 100): cel skalowania ruchu 10 → 20 zmienia też odziedziczone bonusy już przekutego przedmiotu.
  const c=await pool.connect();
  try{
   await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');
   await c.query("UPDATE content_definitions SET data=jsonb_set(data,'{growth,keys,moveSpeedPct,target}','40') WHERE revision_id=$1 AND kind='item' AND definition_id='sayan-50-buty'",[rev.id]);
   await c.query('COMMIT');
  }finally{c.release();}
  resetContentCache(); // zmiana w miejscu, bez nowej rewizji: pamięć po id rewizji by jej nie zobaczyła
  stats=await view();
  assert.equal(stats.moveSpeedPct,20,'połowa z nowych 40% ruchu, nie ze starej kopii 99');
  // Ten sam wynik w statystykach walki (snapshot): założony przedmiot z historią.
  await pool.query("INSERT INTO inventory_items(id,character_id,definition_id,quality_id,upgrade_level,quantity,equipment_slot,attributes) VALUES($1,$2,'sayan-250-buty','common',0,1,'main:buty',$3::jsonb)",[randomUUID(),hero.id,JSON.stringify(item.attributes)]);
  const snapshot=await loadPlayerSnapshot(pool,hero.id,rev.id);
  assert.ok(snapshot.equipment.some(i=>(i.resolved??i).moveSpeedPct===20));
 }finally{
  // Przywracamy zawartość, żeby kolejne testy widziały oryginalne wartości.
  const r=await pool.connect();
  try{await r.query('BEGIN');await r.query('SET LOCAL session_replication_role=replica');await r.query("UPDATE content_definitions SET data=jsonb_set(data,'{growth,keys,moveSpeedPct,target}','10') WHERE kind='item' AND definition_id='sayan-50-buty' AND revision_id=(SELECT id FROM content_revisions WHERE status='published')");await r.query('COMMIT');}finally{r.release();}
  await pool.end();
 }
});
