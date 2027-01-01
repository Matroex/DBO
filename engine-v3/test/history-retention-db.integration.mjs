import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {pruneDailyRows} from '../src/db/history-retention.mjs';

async function hero(pool){
 const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['his_'+randomUUID()]);
 const {rows:[character]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account.id,'H'+randomUUID().slice(0,8)]);
 return {accountId:account.id,characterId:character.id};
}

test('[L26] po 30 dniach znikają nieodebrane dni i zadania łowcy; młodsze, odebrane, seria i punkty zostają',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {characterId}=await hero(pool);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const today="(now() AT TIME ZONE 'Europe/Warsaw')::date";
  // Wiek w dniach i maska odebranych nagród.
  for(const [age,mask] of [[0,0],[30,0],[31,0],[200,0],[32,1],[33,7]])
   await pool.query(`INSERT INTO character_daily_activities(character_id,activity_day,kills,claimed_mask,reward_revision_id) VALUES($1,${today}-$2::int,1,$3,$4)`,[characterId,age,mask,revision.id]);
  for(const [age,claimed] of [[0,false],[30,true],[31,false],[31,true]])
   await pool.query(`INSERT INTO character_hunter_quests(character_id,day,quest_id,data,accepted,claimed) VALUES($1,${today}-$2::int,$3,'{}',$4,$4)`,[characterId,age,'q'+claimed,claimed]);
  await pool.query(`INSERT INTO character_streaks(character_id,checked_day,completed_day,days,shields) VALUES($1,${today}-100,${today}-100,44,2)`,[characterId]);
  await pool.query('INSERT INTO character_daily_activity_totals(character_id,points) VALUES($1,17)',[characterId]);

  const left=async()=>({
   activities:(await pool.query(`SELECT ${today}-activity_day AS age,claimed_mask AS mask FROM character_daily_activities WHERE character_id=$1 ORDER BY 1,2`,[characterId])).rows.map(r=>[r.age,r.mask]),
   quests:(await pool.query(`SELECT ${today}-day AS age,claimed FROM character_hunter_quests WHERE character_id=$1 ORDER BY 1,2`,[characterId])).rows.map(r=>[r.age,r.claimed])});
  assert.deepEqual(await pruneDailyRows(pool,{limit:1}),{activities:1,quests:1},'partia nie przekracza limitu');
  await pruneDailyRows(pool);
  assert.deepEqual(await pruneDailyRows(pool),{activities:0,quests:0});
  assert.deepEqual(await left(),{activities:[[0,0],[30,0],[32,1],[33,7]],quests:[[0,false],[30,true]]});
  assert.deepEqual((await pool.query('SELECT days,shields FROM character_streaks WHERE character_id=$1',[characterId])).rows,[{days:44,shields:2}]);
  assert.deepEqual((await pool.query('SELECT points::text FROM character_daily_activity_totals WHERE character_id=$1',[characterId])).rows,[{points:'17'}]);
 }finally{await pool.end();}
});
