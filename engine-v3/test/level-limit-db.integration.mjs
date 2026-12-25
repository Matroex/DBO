import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {Readable} from 'node:stream';
import {grantReward} from '../src/content/quest-service.mjs';
import {gmCharacterToolsHandler} from '../src/character/gm-character-tools.mjs';
import {grantExperience} from '../src/character/progression.mjs';
import {requiredExperience,validateExperienceRules} from '../dist/domain/progression.js';

const published="SELECT r.id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='experience' WHERE r.status='published'";

test('[54] migration keeps level and bar, huge EXP is stored and read back',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('lim_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Lim '+suffix,raceId:'saiyan'});
  const {rows:[now]}=await pool.query(published);
  assert.equal(now.data.maxLevel,1000000);assert.equal(now.data.mobPenaltyLevel,200);
  const rules=validateExperienceRules(now.data);

  // Migracja jeszcze raz na starej krzywej, w wycofanej transakcji.
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SET LOCAL session_replication_role=replica');
   const old={...now.data,maxLevel:500,exponentialGrowth:1.05};delete old.mobPenaltyLevel;delete old.mobPenaltyMultiplier;
   await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='experience'",[now.id,old]);
   await c.query('SET LOCAL session_replication_role=origin');
   const sql=await readFile(new URL('../migrations/219_level_limit.sql',import.meta.url),'utf8');
   const oldRules=validateExperienceRules(old);
   const half=l=>requiredExperience(oldRules,l)/2n;
   const cases=[[150,777n,150,()=>777n],[200,325000n,200,()=>325000n],[300,half(300),300,()=>requiredExperience(rules,300)/2n],[500,0n,500,()=>0n]];
   for(const [level,experience,expected,after] of cases){
    await c.query('UPDATE characters SET level=$2,experience=$3 WHERE id=$1',[hero.id,level,experience.toString()]);
    await c.query('SAVEPOINT s');
    await c.query(sql);
    const {rows:[row]}=await c.query('SELECT level,experience::text FROM characters WHERE id=$1',[hero.id]);
    assert.equal(row.level,expected);
    const diff=BigInt(row.experience)-after();
    assert.ok(diff>=-1n&&diff<=1n,'level '+level+': '+row.experience);
    assert.equal((await c.query(published)).rows[0].data.exponentialGrowth,1.001);
    await c.query('ROLLBACK TO SAVEPOINT s');
   }
  }finally{await c.query('ROLLBACK');c.release();}

  // Ten sam boss (bez różnicy poziomów) przed i od 200. poziomu.
  const k=await pool.connect();
  try{
   await k.query('BEGIN');
   const {rows:[boss]}=await k.query("SELECT definition_id AS id FROM content_definitions WHERE revision_id=$1 AND kind='enemy' AND data->>'mode'='boss' AND (data->>'exp')::int>100 AND data->>'mapId'<>'kwatera' ORDER BY 1 LIMIT 1",[now.id]);
   const xp=async playerLevel=>{await k.query('UPDATE characters SET level=$2 WHERE id=$1',[hero.id,playerLevel]);await k.query('SAVEPOINT s');const plan=await calculateWorldKill(k,{character_id:hero.id,revision_id:now.id,state:{}},{enemy:{id:boss.id},playerLevel,pendingLoot:[],at:Date.now()},()=>.99);await k.query('ROLLBACK TO SAVEPOINT s');return plan.xp;};
   const before=await xp(199);
   assert.ok(before>100n);
   assert.equal(await xp(200),before/2n);
  }finally{await k.query('ROLLBACK');k.release();}

  const need=requiredExperience(rules,999998);
  await pool.query('UPDATE characters SET level=999998,experience=$2 WHERE id=$1',[hero.id,(need-10n).toString()]);
  const result=await grantExperience(pool,hero.id,now.id,25n);
  assert.deepEqual([result.level,result.experience],[999999,'15']);
  const top=requiredExperience(rules,999999);
  await pool.query('UPDATE characters SET experience=$2 WHERE id=$1',[hero.id,(top-1n).toString()]);
  const view=await chars.get(player.id,hero.id);
  assert.equal(view.experience,(top-1n).toString());
  assert.equal(view.progression.remaining,'1');

  // Quest rozpoczęty przed publikacją (przypięta stara rewizja), odebrany po: liczy nowa krzywa.
  const {rows:[before]}=await pool.query("SELECT r.id FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='experience' WHERE r.status='archived' AND d.data->>'maxLevel'='500' LIMIT 1");
  const quest={character_id:hero.id,revision_id:before.id};
  const reward=async(level,given)=>{
   await pool.query('UPDATE characters SET level=$2,experience=0 WHERE id=$1',[hero.id,level]);
   await grantReward(pool,quest,given);
   return (await pool.query('SELECT level,experience::text FROM characters WHERE id=$1',[hero.id])).rows[0];
  };
  for(const level of [300,500])assert.deepEqual(await reward(level,{type:'level-exp-pct',amount:50}),{level,experience:(requiredExperience(rules,level)/2n).toString()});
  assert.deepEqual(await reward(500,{type:'missing-exp-pct',amount:100}),{level:501,experience:'0'});
  assert.deepEqual(await reward(500,{type:'exp',amount:Number(requiredExperience(rules,500))}),{level:501,experience:'0'});

  // GM nie zapisze EXP ponad próg poziomu.
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[player.id]);
  const gm=gmCharacterToolsHandler({authenticate:async()=>({id:player.id,roles:['gm']})},pool);
  const set=(level,experience)=>gm(Object.assign(Readable.from([Buffer.from(JSON.stringify({characterId:hero.id,operationId:randomUUID(),level,experience}))]),{method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'}}),'/api/v1/gm/character-tools/progress');
  assert.deepEqual(await set(300,requiredExperience(rules,300).toString()),{status:409,body:{error:'character_experience_out_of_range'}});
  assert.equal((await set(1000000,'1')).status,409);
  assert.equal((await set(300,(requiredExperience(rules,300)-1n).toString())).status,200);
  await pool.query('UPDATE characters SET level=1,experience=0 WHERE id=$1',[hero.id]);
 }finally{await pool.end();}
});
