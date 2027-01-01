import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {grantItem,listInventory} from '../src/inventory/repository.mjs';
import {equipItem,unequipItem} from '../src/inventory/equipment.mjs';
import {collectOrbProgress,recordOrbDuel,changeOrb} from '../src/inventory/ki-orb.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {grant} from '../src/content/quest-service.mjs';

test('Kula KI: wspólne miejsce, atrybut +20%, limit przeciwnika i przekazanie punktów',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const account=(await c.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['orb_'+randomUUID(),'test'])).rows[0].id;
  const id=(await c.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'Orb'+randomUUID().slice(0,8)])).rows[0].id;
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=100',[id,stat]);
  const revisionId=(await c.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const before=await loadPlayerSnapshot(c,id,revisionId);
  const [orb,other]=await grantItem(c,{characterId:id,revisionId,definitionId:'energia-ki-czerwona',qualityId:'common',quantity:2,capacity:60});
  // Założona w zestawie PvP trafia na jedno wspólne miejsce, więc drugiej nie da się założyć w PvM.
  await equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'pvp',slot:'energia'});
  await assert.rejects(equipItem(c,{characterId:id,itemId:other.id,revisionId,set:'main',slot:'energia'}),/occupied/);
  for(const mode of ['pvm','pvp']){
   const p=await loadPlayerSnapshot(c,id,revisionId,{mode});
   assert.equal(p.orbAttribute,'strength');
   assert.equal(p.attributes.strength,before.attributes.strength*1.2);
   assert.equal(p.attributes.speed,before.attributes.speed);
  }
  const foe=randomUUID();
  for(let i=0;i<12;i++)await recordOrbDuel(c,id,{opponentId:foe,won:true,frag:true,damage:{fight:randomUUID(),total:100}});
  const read=async()=>(await listInventory(c,id)).find(i=>i.id===orb.id);
  assert.deepEqual([(await read()).attributes.orb.players,(await read()).attributes.orb.frags,(await read()).attributes.orb.bars.pvp.v],[10,10,10]);
  await assert.rejects(changeOrb(c,{characterId:id,itemId:orb.id,action:'orbTransfer',bar:'mob',fame:500}),/orb_bar_not_full/);
  await changeOrb(c,{characterId:id,itemId:orb.id,action:'orbTransfer',bar:'pvp',fame:500});
  assert.equal((await read()).attributes.orb.level,3); // 400 EXP = 100 + 200 i 100 zapasu
  assert.equal((await read()).attributes.orb.exp,100);
  await unequipItem(c,{characterId:id,set:'main',slot:'energia',capacity:60,revisionId});
  await collectOrbProgress(c,id,{mob:10});
  assert.equal((await read()).attributes.orb.bars.mob.v,0,'zdjęta kula nie zbiera postępu i zachowuje stary');
  assert.equal((await read()).attributes.orb.bars.pvp.v,5);
  // Walka, która niczego nie poprawia, czyta kulę pod blokadą, ale jej nie zapisuje.
  await equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'main',slot:'energia'});
  const statements=async run=>{const log=[],counted={query:(sql,values)=>{log.push(String(sql));return c.query(sql,values);}};const result=await run(counted);return {result,log};};
  const fight=randomUUID(),hit=total=>statements(q=>collectOrbProgress(q,id,{damage:{fight,total}}));
  const better=await hit(5000);
  assert.deepEqual([better.result,better.log.length],[true,2]);
  const worse=await hit(40);
  t.diagnostic('słabsza walka: zapytań '+worse.log.length);
  assert.deepEqual([worse.result,worse.log.length],[false,1],worse.log.join('\n'));
  const lost=await statements(q=>recordOrbDuel(q,id,{opponentId:foe,won:false,damage:{fight:randomUUID(),total:40}}));
  assert.equal(lost.log.length,1,lost.log.join('\n'));
  // Wygrana ponad dzienny limit: upsert przeciwnika zostaje, zapis kuli odpada.
  const capped=await statements(q=>recordOrbDuel(q,id,{opponentId:foe,won:true,damage:{fight,total:40}}));
  assert.equal(capped.log.length,2,capped.log.join('\n'));
  assert.equal((await read()).attributes.orb.bars.damage.v,5000);
  await unequipItem(c,{characterId:id,set:'main',slot:'energia',capacity:60,revisionId});
  // Nagroda „Losowa kula”: jedna z pięciu, Pospolita.
  await grant(c,{character_id:id,revision_id:revisionId},{type:'random-orb',amount:1});
  const orbs=(await listInventory(c,id)).filter(i=>i.definition_id.startsWith('energia-ki-'));
  assert.equal(orbs.length,3);assert.ok(orbs.every(i=>orbs.length&&(i.id===orb.id||i.quality_id==='common')));
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
