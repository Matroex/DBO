import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {validateParticleRules,applyParticleBonus,characterParticles,addParticles} from '../src/character/particles.mjs';
import {claimWorldLoot} from '../src/battle/world-loot-claim.mjs';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
import {rollWorldMobLoot} from '../dist/domain/world-loot.js';
import {materializeWorldLoot} from '../src/battle/world-rewards.mjs';
import {enrichWorldLoot} from '../src/battle/world-status-http.mjs';
test('particle rules, drops and bonuses',()=>{
 validateParticleRules({particles:[{id:'zenkai',name:'Zenkai',visible:true}]});
 assert.throws(()=>validateParticleRules({particles:[{id:'Zenkai',name:'Z',visible:true}]}),/invalid_content_definition/);
 assert.throws(()=>validateParticleRules({particles:[{id:'a',name:'A',visible:true},{id:'a',name:'B',visible:false}]}),/invalid_content_definition/);
 const roll=values=>()=>values.shift();
 assert.equal(applyParticleBonus([{itemId:'particle:zenkai',quantity:2}],0,100,roll([0.5]))[0].quantity,6);
 assert.equal(applyParticleBonus([{itemId:'particle:zenkai',quantity:2}],100,0,roll([0.5,0.5]))[0].quantity,4);
 assert.equal(applyParticleBonus([{itemId:'sword',quantity:2}],100,100,roll([0]))[0].quantity,2);
 const table=rows=>({rows});
 const drops=rollWorldMobLoot({hidden:table([]),common:table([]),particles:table([{itemId:'particle:zenkai',quantity:1,chancePct:100}])},{mapId:'x',name:'y',playerLevel:1,smithBonusPct:0,bonuses:{gearPct:0,chipPct:0,spiritPct:0,doublePct:0}},()=>0);
 assert.deepEqual(drops,[{itemId:'particle:zenkai',quantity:1}]);
});
test('particles go to the counter at claim, never the bag, and pay for technique upgrades',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('prt_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Prt '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const defs=await characterParticles(pool,hero.id,rev.id);
  assert.ok(defs.every(p=>!p.visible),'bez technik nie widać żadnej cząsteczki');
  const {rows:[table]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='loot_table' AND definition_id='world_particles'",[rev.id]);
  assert.deepEqual(defs.map(p=>table.data.rows.find(r=>r.itemId==='particle:'+p.id)?.chancePct),defs.map(()=>0.1));
  const row={character_id:hero.id,revision_id:rev.id},every=table.data.rows.map(r=>({itemId:r.itemId,quantity:1}));
  const dropped=async()=>(await materializeWorldLoot(pool,row,every)).map(i=>i.definitionId.slice(9)).sort();
  assert.deepEqual(await dropped(),[]);
  // Technika otwiera dokładnie te cząsteczki, których wymaga do ulepszeń.
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'fala_uderzeniowa',1)",[hero.id]);
  assert.deepEqual(await dropped(),['zenkai']);
  assert.deepEqual((await characterParticles(pool,hero.id,rev.id)).filter(p=>p.visible).map(p=>p.id),['zenkai']);
  // Wpis łupu z cząsteczką: bez definicji przedmiotu, z nazwą w podsumowaniu, nieznane cząsteczki są pomijane.
  const loot=await materializeWorldLoot(pool,row,[{itemId:'particle:zenkai',quantity:3},{itemId:'particle:nope',quantity:1}]);
  assert.deepEqual(loot,[{definitionId:'particle:zenkai',qualityId:'particle',quantity:3}]);
  const shown=await enrichWorldLoot(pool,{revision_id:rev.id},{pendingLoot:[{index:0,...loot[0]}]});
  assert.equal(shown.pendingLoot[0].name,'Cząsteczki Zenkai');assert.equal(shown.pendingLoot[0].sellable,false);assert.equal(shown.pendingLoot[0].particle,true);
  const battle=(await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state,status) VALUES($1,$2,'x',$3::jsonb,'finished') RETURNING id",[hero.id,rev.id,JSON.stringify({pendingLoot:[{definitionId:'particle:zenkai',qualityId:'particle',quantity:7}]})])).rows[0].id;
  await assert.rejects(claimWorldLoot(pool,{characterId:hero.id,battleId:battle,sell:[0],accountId:player.id}),/cannot be sold/);
  await claimWorldLoot(pool,{characterId:hero.id,battleId:battle,accountId:player.id});
  await claimWorldLoot(pool,{characterId:hero.id,battleId:battle,accountId:player.id});
  assert.equal((await characterParticles(pool,hero.id,rev.id)).find(p=>p.id==='zenkai').amount,'7');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id LIKE $2',[hero.id,'particle:%'])).rows[0].n,0);
  // Ulepszanie techniki: 500 Zenkai na poziom 2.
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'fala_uderzeniowa',1) ON CONFLICT DO NOTHING",[hero.id]);
  // Licznik zostaje widoczny i dalej dropi, nawet gdy postać nie ma już techniki.
  const other=await chars.create((await auth.register('prk_'+suffix,'test-password')).id,{name:'Prk '+suffix,raceId:'saiyan'});
  await addParticles(pool,other.id,'smocze',2);
  assert.deepEqual((await characterParticles(pool,other.id,rev.id)).filter(p=>p.visible).map(p=>[p.id,p.amount]),[['smocze','2']]);
  assert.equal((await materializeWorldLoot(pool,{...row,character_id:other.id},[{itemId:'particle:smocze',quantity:1}])).length,1);
  await pool.query('UPDATE characters SET level=250 WHERE id=$1',[hero.id]);
  await pool.query("UPDATE character_stats SET value=1000 WHERE character_id=$1 AND stat_id='ki'",[hero.id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',100000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=100000",[hero.id]);
  const before=await techniqueUpgradeService(pool,player.id,hero.id);
  const fala=before.techniques.find(t=>t.id==='fala_uderzeniowa');
  assert.equal(fala.upgrade.particles.zenkai,500);assert.equal(fala.upgrade.reason,'insufficient_particles');
  await assert.rejects(techniqueUpgradeService(pool,player.id,hero.id,{techniqueId:'fala_uderzeniowa',expectedRank:1,expectedRevisionId:rev.id}),/insufficient_particles/);
  await addParticles(pool,hero.id,'zenkai',493);
  await techniqueUpgradeService(pool,player.id,hero.id,{techniqueId:'fala_uderzeniowa',expectedRank:1,expectedRevisionId:rev.id});
  assert.equal((await characterParticles(pool,hero.id,rev.id)).find(p=>p.id==='zenkai').amount,'0');
  assert.equal((await pool.query("SELECT level FROM character_techniques WHERE character_id=$1 AND technique_id='fala_uderzeniowa'",[hero.id])).rows[0].level,2);
 }finally{await pool.end();}
});
