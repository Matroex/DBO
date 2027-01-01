import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {pruneDailyRows,pruneSmithAttempts,pruneOrbOpponents} from '../src/db/history-retention.mjs';
import {recordOrbDuel} from '../src/inventory/ki-orb.mjs';
import {attemptCraft,finishCraft,listCrafts} from '../src/inventory/craft.mjs';
import {upgradeBagItem,listBagUpgrades} from '../src/inventory/upgrade.mjs';
import {grantItem,defaultBagCapacity} from '../src/inventory/repository.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';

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

const day=86400;
const age=(pool,table,column,characterId,days)=>pool.query(`UPDATE ${table} SET ${column}=now()-make_interval(secs=>$2) WHERE character_id=$1`,[characterId,days*day]);

test('[L27] do 90 dni ponowienie kowala dostaje zapisany wynik i nic nie płaci drugi raz; potem historia znika, oczekująca rzecz zostaje',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const account=await new AuthService(pool).register('smith_'+randomUUID().slice(0,8),'test-password');
  const {id:characterId}=await new CharacterService(pool).create(account.id,{name:'Smith '+randomUUID().slice(0,8),raceId:'saiyan'});
  const owner={accountId:account.id,characterId};
  const {rows:[{id:revisionId}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',10000000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=10000000",[characterId]);
  const give=async materials=>{const c=await pool.connect();try{for(const m of materials)await grantItem(c,{characterId,revisionId,definitionId:m.id,qualityId:'common',quantity:m.count,capacity:defaultBagCapacity,bound:false});}finally{c.release();}};
  // Wszystko, co mogłaby zmienić powtórnie wykonana próba.
  const snapshot=async()=>(await pool.query(`SELECT (SELECT json_agg(w.balance::text) FROM wallets w WHERE character_id=$1) AS gold,
   (SELECT json_agg(json_build_array(definition_id,quantity::text,upgrade_level) ORDER BY id) FROM inventory_items WHERE character_id=$1) AS items,
   (SELECT experience FROM character_smith_progress WHERE character_id=$1) AS experience`,[characterId])).rows[0];
  const count=async table=>Number((await pool.query(`SELECT count(*) FROM ${table} WHERE character_id=$1`,[characterId])).rows[0].count);
  const counts=async()=>[await count('upgrade_attempts'),await count('craft_attempts'),await count('smith_experience_awards')];

  // Ulepszenie.
  await give([{id:'starter-red-staff',count:1}]);
  const entry=(await listBagUpgrades(pool,owner)).items[0];
  await give(entry.quote.materials);
  const upgrade={...owner,itemId:entry.id,operationId:randomUUID(),bonuses:{smithRank:1,smithChanceBonus:130}};
  const upgraded=await upgradeBagItem(pool,upgrade);
  // Kowalstwo: próbujemy, aż rzecz czeka na odbiór (szansa 90%).
  let craft,crafted;
  do{
   const {recipes}=await listCrafts(pool,owner),recipe=recipes.find(r=>r.id==='symbol');
   await give(recipe.materials);
   craft={...owner,operationId:randomUUID(),recipeId:'symbol',expectedQuote:recipe.quoteKey};
   crafted=await attemptCraft(pool,craft);
  }while(!crafted.success);
  const attempts=await count('craft_attempts');

  await age(pool,'upgrade_attempts','created_at',characterId,89);
  await age(pool,'craft_attempts','created_at',characterId,89);
  await age(pool,'smith_experience_awards','created_at',characterId,89);
  assert.deepEqual(await pruneSmithAttempts(pool),{upgrades:0,crafts:0,awards:0});
  let before=await snapshot();
  assert.deepEqual(await upgradeBagItem(pool,upgrade),upgraded);
  assert.deepEqual(await attemptCraft(pool,craft),crafted);
  assert.deepEqual(await snapshot(),before,'ponowienie po 89 dniach niczego nie zmienia');

  // Po terminie: nieudane i ulepszenia znikają, oczekująca rzecz czeka dalej.
  await age(pool,'upgrade_attempts','created_at',characterId,91);
  await age(pool,'craft_attempts','created_at',characterId,200);
  await age(pool,'smith_experience_awards','created_at',characterId,91);
  assert.deepEqual(await pruneSmithAttempts(pool),{upgrades:1,crafts:attempts-1,awards:attempts});
  assert.deepEqual(await counts(),[0,1,0]);
  const claim={...owner,operationId:craft.operationId,action:'claim'};
  const claimed=await finishCraft(pool,claim);
  assert.equal(claimed.status,'claimed');
  // Odbiór po pół roku: jego ponowienie ma własne 90 dni.
  assert.deepEqual(await pruneSmithAttempts(pool),{upgrades:0,crafts:0,awards:0});
  before=await snapshot();
  assert.deepEqual(await finishCraft(pool,claim),claimed);
  assert.deepEqual(await snapshot(),before);
  await age(pool,'craft_attempts','resolved_at',characterId,91);
  assert.deepEqual(await pruneSmithAttempts(pool),{upgrades:0,crafts:1,awards:0});
  assert.deepEqual(await counts(),[0,0,0]);
  assert.deepEqual(await snapshot(),before,'sprzątanie nie rusza rzeczy, złota ani doświadczenia');
  assert.ok((await pool.query("SELECT count(*)::int AS n FROM wallet_ledger WHERE character_id=$1",[characterId])).rows[0].n>=1+attempts,'księga portfela zostaje');
 }finally{await pool.end();}
});

test('[L38] przeciwnicy kuli: dzisiejsi i wczorajsi zostają, starsi znikają, doba liczona po polsku',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {characterId}=await hero(pool);
  const add=(day,opponent=randomUUID())=>pool.query('INSERT INTO character_ki_orb_opponents(character_id,opponent_id,day,uses) VALUES($1,$2,$3::date,1)',[characterId,opponent,day]);
  const days=async()=>(await pool.query('SELECT day::text FROM character_ki_orb_opponents WHERE character_id=$1 ORDER BY day',[characterId])).rows.map(r=>r.day);

  // Granica doby przy podanym zegarze: o północy czasu polskiego (22:00 UTC) przedwczorajszy staje się zbędny.
  for(const day of ['2001-06-12','2001-06-13','2001-06-14','2001-06-15'])await add(day);
  assert.equal((await pruneOrbOpponents(pool,{limit:1,now:'2001-06-15T23:59:59.999+02:00'})),1,'partia nie przekracza limitu');
  await pruneOrbOpponents(pool,{now:'2001-06-15T23:59:59.999+02:00'});
  assert.deepEqual(await days(),['2001-06-14','2001-06-15']);
  await pruneOrbOpponents(pool,{now:'2001-06-16T00:00:00+02:00'});
  assert.deepEqual(await days(),['2001-06-15']);

  // Prawdziwy zegar: dzień zapisuje sama gra, a strefa sesji bazy niczego nie zmienia.
  await pool.query('DELETE FROM character_ki_orb_opponents WHERE character_id=$1',[characterId]);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,'energia-ki-czerwona','common',1,'main:energia')",[characterId]);
  for(const zone of ['Etc/GMT+12','Pacific/Kiritimati']){
   const c=await pool.connect();
   try{
    await c.query('BEGIN');
    await c.query("SELECT set_config('TimeZone',$1,true)",[zone]);
    await recordOrbDuel(c,characterId,{opponentId:randomUUID(),won:true,damage:{fight:randomUUID(),total:1}});
    await c.query('COMMIT');
    const today=(await pool.query('SELECT max(day)::text AS day FROM character_ki_orb_opponents WHERE character_id=$1',[characterId])).rows[0].day;
    for(const age of [1,2,30])await pool.query('INSERT INTO character_ki_orb_opponents(character_id,opponent_id,day,uses) VALUES($1,$2,$3::date-$4::int,1)',[characterId,randomUUID(),today,age]);
    await c.query("SELECT set_config('TimeZone',$1,false)",[zone]);
    await pruneOrbOpponents(c);
    await c.query('RESET TimeZone');
    const left=(await pool.query('SELECT DISTINCT $2::date-day AS age FROM character_ki_orb_opponents WHERE character_id=$1 ORDER BY 1',[characterId,today])).rows.map(r=>r.age);
    assert.deepEqual(left,[0,1],zone);
   }finally{c.release();}
  }
 }finally{await pool.end();}
});
