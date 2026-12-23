import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {setTransformation} from '../src/character/transformation-state.mjs';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
import {addParticles,characterParticles} from '../src/character/particles.mjs';
import {TrainingService,loadTrainingModifiers} from '../src/character/training-service.mjs';
import {declareWar} from '../src/character/guild-wars.mjs';
import {fightOnMap} from '../src/battle/pvp-map.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {calculateWorldKill,playerLootBonuses} from '../src/battle/world-rewards.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {formBonusKinds} from '../src/client/form-pool.mjs';

const forms=['form-43a-test','form-43a-test-b'];
const level={costKi:0,costHpPct:0,statMultiplier:1,damagePct:0,durationMinutes:60,durationRounds:10,cooldownRounds:21,backlashMultiplier:1};
const definition=id=>({id,name:'Forma testowa',cost:0,baseDamage:0,kind:'transformation',formId:'ultra-instinct',poolCurrency:'boskie',levels:Array.from({length:5},()=>level)});

// Opublikowana treść nie przyjmuje zmian bez tego; definicje testowe usuwamy na końcu.
async function content(pool,sql,args){
 const c=await pool.connect();
 try{await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');await c.query(sql,args);await c.query('COMMIT');}
 finally{c.release();}
}

test('[43a] final form bonus pool: purchases, and every bonus works only while the form is on',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const suffix=Date.now().toString(36).slice(-5).toUpperCase();
 const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 try{
  for(const id of forms)await content(pool,"INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique',$2,$3::jsonb)",[rev.id,id,JSON.stringify(definition(id))]);
  const {rows:[rules]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='form_pool'",[rev.id]);
  validateStudioDefinition('combat_rules',rules.data,'form_pool');
  assert.deepEqual(rules.data.bonuses.map(b=>b.id),Object.keys(formBonusKinds));
  const auth=new AuthService(pool),chars=new CharacterService(pool);
  const make=async name=>{const account=await auth.register(name+suffix,'test-password');return {account:account.id,id:(await chars.create(account.id,{name:name+' '+suffix,raceId:'saiyan'})).id};};
  const hero=await make('fp'),foe=await make('fo');
  for(const id of forms)await pool.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,1)',[hero.id,id]);
  const view=()=>techniqueUpgradeService(pool,hero.account,hero.id);
  const poolOf=async id=>(await view()).transformations.find(t=>t.id===id).pool;
  const buy=(bonusId,expectedRank,techniqueId=forms[0])=>techniqueUpgradeService(pool,hero.account,hero.id,{techniqueId,bonusId,expectedRank,expectedRevisionId:rev.id});
  const balance=async()=>(await characterParticles(pool,hero.id,rev.id)).find(p=>p.id==='boskie');

  // Waluta formy: widoczna od posiadania formy ([40d]).
  assert.equal((await balance()).visible,true);
  await assert.rejects(buy('stats',0),/insufficient_particles/);
  await addParticles(pool,hero.id,'boskie',1000);
  await buy('stats',0);
  assert.equal((await balance()).amount,'990');
  // Dwa równoległe kliknięcia: jeden poziom, jedna opłata.
  const race=await Promise.allSettled([buy('stats',1),buy('stats',1)]);
  assert.deepEqual(race.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(race.find(r=>r.status==='rejected').reason.message,/technique_rank_conflict/);
  assert.equal((await balance()).amount,'980');
  assert.equal((await poolOf(forms[0])).bonuses[0].level,2);
  // Postęp osobny dla formy i bonusu.
  assert.equal((await poolOf(forms[1])).bonuses[0].level,0);
  await buy('expPct',0,forms[1]);
  assert.equal((await poolOf(forms[0])).bonuses.find(b=>b.id==='expPct').level,0);
  // Ceny: 11. poziom po 20, 21. po 30, po 30. koniec.
  const set=(bonusId,value,techniqueId=forms[0])=>pool.query('INSERT INTO character_form_bonuses(character_id,technique_id,bonus_id,level) VALUES($1,$2,$3,$4) ON CONFLICT(character_id,technique_id,bonus_id) DO UPDATE SET level=$4',[hero.id,techniqueId,bonusId,value]);
  for(const [from,cost] of [[9,10],[10,20],[20,30],[29,30]]){
   await set('goldPct',from);
   const before=BigInt((await balance()).amount);
   await buy('goldPct',from);
   assert.equal(before-BigInt((await balance()).amount),BigInt(cost),'poziom '+(from+1));
  }
  await assert.rejects(buy('goldPct',30),/technique_upgrade_unavailable/);
  for(const bonusId of ['zenkaiPowerChancePct','mergeChancePct'])await assert.rejects(buy(bonusId,0),/bonus_unavailable/);

  const activate=()=>setTransformation(pool,hero.account,hero.id,{techniqueId:forms[0],action:'activate'});
  const deactivate=()=>setTransformation(pool,hero.account,hero.id,{techniqueId:forms[0],action:'deactivate'});
  const only=async(...ids)=>{await pool.query('DELETE FROM character_form_bonuses WHERE character_id=$1',[hero.id]);for(const id of ids)await set(id,30);};
  const snapshot=options=>loadPlayerSnapshot(pool,hero.id,rev.id,options);
  const off=await snapshot();
  await only(...Object.keys(formBonusKinds));
  assert.equal((await snapshot()).formPool,undefined,'wyłączona forma nie daje nic');
  await activate();
  const on=await snapshot();
  assert.deepEqual(on.formPool,{stats:60,zenkaiBoostPct:30,zenkaiPowerPct:30,zenkaiBoostChancePct:30,mobDropPct:30,critDamagePct:30,techCritDamagePct:30,mobLevel:30,expPct:300,goldPct:300,divineKiPct:30,trainingBasePct:30,trainingResultPct:30,particleDropPct:100});
  // Wszystkie statystyki ×60, krytyki, poziom mobów i drop.
  for(const key of Object.keys(off.attributes))assert.ok(Math.abs(on.attributes[key]-off.attributes[key]*60)<1e-6,key);
  assert.equal(on.bonuses.critDamage,off.bonuses.critDamage+30);
  assert.equal(on.bonuses.techniqueCritDamage,off.bonuses.techniqueCritDamage+30);
  assert.equal(on.guild.mobLevel,(off.guild.mobLevel??0)+30);
  const buff={drop:0,premiumDrop:0};
  assert.equal(playerLootBonuses(on,buff).relativePct,30);
  assert.equal(playerLootBonuses(off,buff).relativePct,undefined);
  for(const options of [{mode:'pvp'},{squad:true}])assert.equal((await snapshot(options)).formPool,undefined);

  // Doświadczenie, złoto i poziom mobów w rozliczeniu walki.
  const row={character_id:hero.id,revision_id:rev.id,state:{},id:randomUUID()};
  // Rozliczenie walki działa w transakcji.
  const settle=async(battle,input,roll)=>{const c=await pool.connect();try{await c.query('BEGIN');const result=await calculateWorldKill(c,battle,input,()=>roll);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
  const kill=(roll=.999999)=>settle(row,{at:Date.now(),enemy:{id:'forest:mob:2',level:13},playerLevel:13,pendingLoot:[]},roll);
  await only();
  const plain=await kill();
  await only('expPct');assert.equal((await kill()).xp,plain.xp*4n);
  await only('goldPct');const rich=(await kill()).gold;assert.ok(rich>=plain.gold*4n-3n&&rich>plain.gold,String(rich));
  await only('mobLevel');const higher=await kill();assert.ok(higher.xp>plain.xp&&higher.gold>=plain.gold);
  // Cząsteczki: 0,1% → 0,2%, więc los 0,15% trafia tylko z bonusem.
  const particle=async()=>(await kill(.0015)).items.some(i=>i.definitionId==='particle:boskie');
  await only();assert.equal(await particle(),false);
  await only('particleDropPct');assert.equal(await particle(),true);
  await deactivate();assert.equal(await particle(),false);await activate();

  // Zenkai Power z Wieży Mocy: +30% do przyrostu za piętro.
  const floorGain=async()=>{
   await pool.query('INSERT INTO character_power_tower(character_id) VALUES($1) ON CONFLICT(character_id) DO UPDATE SET floor=0,zenkai_strength=0,zenkai_speed=0,zenkai_endurance=0,zenkai_intelligence=0,zenkai_ki=0',[hero.id]);
   await settle({...row,state:{mode:'tower'}},{at:Date.now(),enemy:{floor:1,towerBoss:true},playerLevel:100,pendingLoot:[]},.999999);
   return Number((await pool.query('SELECT zenkai_strength+zenkai_speed+zenkai_endurance+zenkai_intelligence+zenkai_ki AS n FROM character_power_tower WHERE character_id=$1',[hero.id])).rows[0].n);
  };
  await only();const gain=await floorGain();
  await only('zenkaiPowerPct');assert.equal(await floorGain(),gain*1.3);
  await pool.query('DELETE FROM character_power_tower WHERE character_id=$1',[hero.id]);

  // Trening: baza i rezultat z chwili startu.
  const training=new TrainingService(pool);
  const reward=async()=>(await training.preview(hero.account,hero.id,'strength',1)).reward;
  await pool.query('UPDATE characters SET level=200 WHERE id=$1',[hero.id]);
  await only();const basic=await reward();
  await only('trainingBasePct');assert.equal(await reward(),Math.floor(basic*1.3));
  await only('trainingResultPct');assert.equal(await reward(),Math.floor(basic*1.3));
  const job=await training.start(hero.account,hero.id,'strength',1);
  await deactivate();
  assert.equal((await training.status(hero.account,hero.id)).parameters.reward,job.parameters.reward);
  await activate();
  // Trening z kolejki startuje w przeszłości: forma włączona później się nie liczy.
  const earlier=await loadTrainingModifiers(pool,hero.id,rev.id,new Date(Date.now()-60000));
  assert.equal(earlier.skillResult+30,(await loadTrainingModifiers(pool,hero.id,rev.id)).skillResult);
  await pool.query("UPDATE training_jobs SET status='cancelled' WHERE character_id=$1",[hero.id]);

  // Zenkai Boost z wojny gildii: los 30 trafia dopiero przy szansie 20+30, siła +30%.
  await pool.query('UPDATE character_stats SET value=1000000 WHERE character_id=$1',[hero.id]);
  const tags=['P'+suffix.slice(1),'R'+suffix.slice(1)];
  for(const [i,h] of [hero,foe].entries()){
   const {rows:[g]}=await pool.query('INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id',['Gildia '+tags[i],tags[i],h.id]);
   await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2)',[g.id,h.id]);
   await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=164,position_y=228 WHERE character_id=$1",[h.id]);
  }
  await declareWar(pool,hero.account,hero.id,{tag:tags[1]});
  const boost=async(roll=30)=>{
   await pool.query('DELETE FROM pvp_map_fights WHERE attacker_id=$1',[hero.id]);
   const fight=await fightOnMap(pool,hero.account,hero.id,{opponentId:foe.id,operationId:randomUUID()},()=>roll);
   assert.equal(fight.outcome,'win');return fight.zenkai;
  };
  await only();assert.equal(await boost(),null);
  await only('zenkaiBoostChancePct');assert.equal((await boost()).amount,400);
  await only('zenkaiBoostChancePct','zenkaiBoostPct');assert.equal((await boost()).amount,520);
  // [45] Poziom 100 bez premii: +200; mnożnik zmieniony w kreatorze działa od następnej walki.
  await pool.query('UPDATE characters SET level=100 WHERE id=$1',[hero.id]);
  await only();assert.equal((await boost(0)).amount,200);
  const {rows:[{data:competitive}]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='competitive_rules'",[rev.id]);
  assert.equal(competitive.pvp.zenkaiBoostPerLevel,2);
  const save=data=>content(pool,"UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='competitive_rules'",[rev.id,JSON.stringify(data)]);
  try{
   await save({...competitive,pvp:{zenkaiBoostPerLevel:3}});
   assert.equal((await boost(0)).amount,300);
  }finally{await save(competitive);}
 }finally{
  // CI puszcza testy bazy na jednej bazie: definicje testowe nie mogą zostać w opublikowanej treści.
  await content(pool,"DELETE FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=ANY($2::text[])",[rev.id,forms]);
  await pool.end();
 }
});
