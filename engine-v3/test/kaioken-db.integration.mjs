import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {setTransformation} from '../src/character/transformation-state.mjs';
import {characterParticles,addParticles} from '../src/character/particles.mjs';
import {materializeWorldLoot} from '../src/battle/world-rewards.mjs';
import {saveCombatLayout} from '../src/battle/combat-layout.mjs';
import {loadDuelTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
test('Kaioken: PvM stat multiplier, PvP move, Kaio particle unlock and upgrade cost',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const make=async name=>{const a=await auth.register(name+suffix,'test-password');return {account:a,hero:await chars.create(a.id,{name:name+' '+suffix,raceId:'saiyan'})};};
  const {account,hero}=await make('kai'),other=await make('nok');
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  // Bez techniki: Kaio nie dropi i nie jest widoczne.
  const kaio=(list)=>list.find(p=>p.id==='kaio');
  assert.equal(kaio(await characterParticles(pool,hero.id,rev.id)).visible,false);
  assert.deepEqual(await materializeWorldLoot(pool,{revision_id:rev.id,character_id:hero.id},[{itemId:'particle:kaio',quantity:1}]),[]);
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'kaioken',1)",[hero.id]);
  assert.equal(kaio(await characterParticles(pool,hero.id,rev.id)).visible,true);
  assert.equal((await materializeWorldLoot(pool,{revision_id:rev.id,character_id:hero.id},[{itemId:'particle:kaio',quantity:1}])).length,1);
  assert.equal(kaio(await characterParticles(pool,other.hero.id,rev.id)).visible,false);
  // PvM: włączona przemiana mnoży pięć statystyk x1,5 (poziom 1), wyłączona wraca.
  const base=(await loadPlayerSnapshot(pool,hero.id,rev.id)).attributes;
  const on=await setTransformation(pool,account.id,hero.id,{techniqueId:'kaioken',action:'activate'});
  assert.equal(on.activeId,'kaioken');
  const boosted=(await loadPlayerSnapshot(pool,hero.id,rev.id)).attributes;
  for(const k of Object.keys(base))assert.ok(Math.abs(boosted[k]-base[k]*1.5)<1e-6,k);
  const pvp=(await loadPlayerSnapshot(pool,hero.id,rev.id,{mode:'pvp'})).attributes;
  assert.deepEqual(pvp,base,'w PvP statystyki się nie mnożą');
  // [42a] Walki gildyjne: mnożnik PvM nie działa (PvM i PvP).
  for(const mode of ['pvm','pvp'])assert.deepEqual((await loadPlayerSnapshot(pool,hero.id,rev.id,{mode,squad:true})).attributes,base,mode);
  await assert.rejects(setTransformation(pool,account.id,other.hero.id,{techniqueId:'kaioken',action:'activate'}),/not_found/);
  await setTransformation(pool,account.id,hero.id,{techniqueId:'kaioken',action:'deactivate'});
  assert.deepEqual((await loadPlayerSnapshot(pool,hero.id,rev.id)).attributes,base);
  // [42a] Premia do statystyk i maks. HP z efektów PvM.
  const level={costKi:0,costHpPct:0,statMultiplier:2,damagePct:0,durationMinutes:60,durationRounds:1,cooldownRounds:0,backlashMultiplier:1,pvmEffects:{statsAll:{pct:50},maxHp:{pct:20}}};
  try{
   const writer=await pool.connect();
   try{
    await writer.query('BEGIN');await writer.query('SET LOCAL session_replication_role=replica');
    await writer.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique','form-42a-test',$2::jsonb) ON CONFLICT DO NOTHING",[rev.id,JSON.stringify({id:'form-42a-test',name:'Test',cost:0,baseDamage:0,kind:'transformation',formId:'ssj',levels:Array.from({length:5},()=>level)})]);
    await writer.query('COMMIT');
   }finally{writer.release();}
   await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'form-42a-test',1)",[hero.id]);
   const plain=await loadPlayerSnapshot(pool,hero.id,rev.id);
   await setTransformation(pool,account.id,hero.id,{techniqueId:'form-42a-test',action:'activate'});
   const formed=await loadPlayerSnapshot(pool,hero.id,rev.id);
   for(const k of Object.keys(base))assert.ok(Math.abs(formed.attributes[k]-base[k]*3)<1e-6,k);
   // HP liczone z wytrzymałości po premii, potem +20%.
   assert.ok(formed.maxHp>plain.maxHp*1.2);
   assert.equal((await loadPlayerSnapshot(pool,hero.id,rev.id,{squad:true})).maxHp,plain.maxHp);
   await setTransformation(pool,account.id,hero.id,{techniqueId:'form-42a-test',action:'deactivate'});
   await pool.query("DELETE FROM character_techniques WHERE character_id=$1 AND technique_id='form-42a-test'",[hero.id]);
  }finally{
   // CI puszcza testy bazy na jednej bazie: definicja testowa nie może zostać w opublikowanej treści.
   const cleaner=await pool.connect();
   try{
    await cleaner.query('BEGIN');await cleaner.query('SET LOCAL session_replication_role=replica');
    await cleaner.query("DELETE FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id='form-42a-test'",[rev.id]);
    await cleaner.query('COMMIT');
   }finally{cleaner.release();}
  }
  // PvP: ruch w układzie PvP (nie w fabularnym), wartości z poziomu techniki.
  const slots=Array(21).fill(null);slots[0]='tech:kaioken';
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   await saveCombatLayout(c,hero.id,rev.id,'pvp',slots);
   await assert.rejects(saveCombatLayout(c,hero.id,rev.id,'story',slots),/technique_locked/);
   await c.query('COMMIT');
  }finally{c.release();}
  const [move]=await loadDuelTechniqueMoves(pool,hero.id,rev.id,[{kind:'technique',id:'kaioken'}]);
  assert.deepEqual(move,{kind:'transformation',id:'kaioken',costKi:500,costHpPct:10,damagePct:10,durationTurns:5,cooldownRounds:10,backlash:2});
  // Ulepszenie 1 → 2: 20 000 KI, poziom 150, 20 000 złota i 1000 cząsteczek Kaio.
  await pool.query('UPDATE characters SET level=150 WHERE id=$1',[hero.id]);
  await pool.query("UPDATE character_stats SET value=20000 WHERE character_id=$1 AND stat_id='ki'",[hero.id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',20000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=20000",[hero.id]);
  const before=await techniqueUpgradeService(pool,account.id,hero.id);
  assert.equal(before.transformations[0].upgrade.reason,'insufficient_particles');
  await addParticles(pool,hero.id,'kaio',1000);
  const after=await techniqueUpgradeService(pool,account.id,hero.id,{techniqueId:'kaioken',expectedRank:1,expectedRevisionId:rev.id});
  assert.equal(after.transformations[0].level,2);assert.equal(after.transformations[0].current.costKi,1000);
  assert.equal(kaio(await characterParticles(pool,hero.id,rev.id)).amount,'0');
 }finally{await pool.end();}
});
