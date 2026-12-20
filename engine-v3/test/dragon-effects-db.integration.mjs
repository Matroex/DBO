import {timedBonuses} from '../src/character/timed-bonuses.mjs';
import {grantReward} from '../src/content/quest-service.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {DailyActivityService,recordDailyActivity} from '../src/character/daily-activities.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {applyInventoryPlan} from '../src/inventory/plan-service.mjs';
import {calculateWorldKill,createKillBatch} from '../src/battle/world-rewards.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {loadTrainingModifiers} from '../src/character/training-service.mjs';
import {listBagUpgrades} from '../src/inventory/upgrade.mjs';
test('real shop deliveries, effects at kill time and streak rewards',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
 const accountId=(await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['buff_'+randomUUID()])).rows[0].id;
 const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,creation_revision_id) SELECT $1,$2,'saiyan',0,13,id FROM content_revisions WHERE status='published' RETURNING id,creation_revision_id",[accountId,'Buff '+randomUUID().slice(0,8)]);
 const id=hero.id,revision=hero.creation_revision_id,row={character_id:id,revision_id:revision,state:{mode:'mob'}};
 const query=(sql,...args)=>pool.query(sql,[id,...args]);
 await query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'dragon_coin',2000)");
 await query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'strength',1000),($1,'endurance',1000)");
 await query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'kowalstwo',1)");
 const daily=new DailyActivityService(pool),status=()=>daily.status(accountId,id);
 const buy=async key=>{
  const o=(await status()).shop.offers.find(x=>x.key===key);
  await daily.buy(accountId,id,randomUUID(),o.price,key);
 };
 const item=async key=>(await query('SELECT id,quantity FROM inventory_items WHERE character_id=$1 AND definition_id=$2',key)).rows[0];
 const open=async key=>{
  const r=await item(key);
  const receipt=await daily.access(accountId,id,c=>openUsableItem(c,{characterId:id,itemId:r.id,operationId:randomUUID()}));
  assert.equal(Number((await item(key))?.quantity??0),Number(r.quantity)-1);
  return receipt;
 };
 const add=async(key,slot,level=0)=>(await query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) VALUES($1,$2,'common',1,$3,$4) RETURNING id",key,slot,level)).rows[0].id;
 for(const [key,expected] of Object.entries({
  'senzu-bean-bag':[600,100,50,50],'sakiewka-pylu':[50,40,30,20],'zapas-kowala':[1,1],
  'szkatulka-wojownika':[1,1,1],'warsztat-bulmy':[4,4,4,4],'legendarna-szkatulka':Array(13).fill(1)
 })){
  await buy(key);assert.deepEqual((await open(key)).rewards.map(x=>x.quantity),expected);
 }
 const staff=await add('starter-red-staff',100),scouter=await add('smith-scouter-1',101);
 await buy('change-scroll');await buy('updating-chip');
 for(const [key,targetItemId] of [['reinforcement-plans',staff],['change-scroll',staff],['addition-chip',scouter],['updating-chip',scouter]]){
  const source=await item(key);
  const r=await applyInventoryPlan(pool,{accountId,characterId:id,sourceItemId:source.id,targetItemId,operationId:randomUUID()},()=>0);
  assert.ok(r.success,key);assert.equal(Number((await item(key)).quantity),Number(source.quantity)-1);
 }
 const kill=(at,roll=.99,batch=createKillBatch())=>calculateWorldKill(pool,row,{at,enemy:{id:'forest:mob:2',level:13},playerLevel:13,batch},()=>roll);
 const training=async()=>trainingReward('strength',6,13,await loadTrainingModifiers(pool,id,revision));
 const before=Date.now()-1000,base=await kill(before),train=await training();
 for(const key of ['podreczny-smoczy-radar','esencja-zenkai','sakiewka-mr-satana','kadzidlo-mistrza-roshi','wzmocniony-radar']){
  await buy(key);assert.ok((await open(key)).effect.end);
 }
 const readPanel=()=>timedBonuses(pool,id,revision);
 const panel=await readPanel();
 assert.equal(panel.bonuses.length,5);
 assert.deepEqual(Object.fromEntries(panel.bonuses.map(b=>[b.key,b.value])),{mini:100,drop:20,gold:25,xp:20,training:10});
 const now=Date.now()+1000,after=await kill(now),trained=await training();
 t.diagnostic(JSON.stringify({xp:[Number(base.xp),Number(after.xp)],gold:[Number(base.gold),Number(after.gold)],training:[train,trained]}));
 assert.equal(after.xp,base.xp*120n/100n);assert.ok(after.gold>base.gold);assert.ok(trained>train);
 const batch=createKillBatch(),hasMini=async at=>(await kill(at,.00015,batch)).items.some(i=>i.definitionId==='miniaturowe-smocze-kule');
 assert.equal(await hasMini(before),false);assert.equal(await hasMini(now),true);assert.equal(await hasMini(now+86400000),false);
 const dust=async(at,roll)=>(await kill(at,roll)).items.some(i=>i.definitionId==='dragon-ball-dust');
 assert.equal(await dust(before,.011),false);
 assert.equal(await dust(now,.011),true);
 assert.equal(await dust(now,.0121),false);
 assert.equal(await dust(now+7200000,.011),false);
 assert.deepEqual(await kill(now+86400000),base);
 const expiry=panel.bonuses.find(b=>b.key==='xp').expiresAt;
 await open('esencja-zenkai');
 const extended=await readPanel();
 assert.equal(extended.bonuses.length,5);
 assert.equal(extended.bonuses.find(b=>b.key==='xp').expiresAt,expiry+7200000);
 await query("UPDATE character_shop_effects SET starts_at=starts_at-interval '2 days',ends_at=ends_at-interval '2 days' WHERE character_id=$1");
 assert.deepEqual((await readPanel()).bonuses,[]);
 const probe=await add('starter-red-staff',103,8);
 const stats=async days=>{
  await query("INSERT INTO character_streaks(character_id,checked_day,days) VALUES($1,(now() AT TIME ZONE 'Europe/Warsaw')::date-1,$2) ON CONFLICT(character_id) DO UPDATE SET days=$2",days);
  const state={hero:{hp:1,ki:1}};
  const {snapshot}=await refreshWorldPlayer(pool,state,row);
  const smith=await listBagUpgrades(pool,{accountId,characterId:id});
  return {attack:state.hero.attack,armor:snapshot.armor,boss:state.hero.bossDamagePct,chance:smith.items.find(i=>i.id===probe).quote.chance};
 };
 const six=await stats(6),seven=await stats(7),thirteen=await stats(13),fourteen=await stats(14);
 t.diagnostic(JSON.stringify({six,seven,thirteen,fourteen}));
 assert.equal(seven.boss,six.boss+10);assert.ok(seven.attack>six.attack);assert.deepEqual(seven,thirteen);
 assert.equal(fourteen.chance,thirteen.chance+1);assert.ok(Math.abs(fourteen.armor-thirteen.armor*1.01)<1e-6);
 for(const days of [29,30]){
  await stats(days);
  await query('DELETE FROM character_daily_activities WHERE character_id=$1');
  await daily.access(accountId,id,c=>recordDailyActivity(c,{characterId:id,kind:'kills',amount:20}));
  const s=await status(),paid=await daily.claim(accountId,id,s.day,0);
  assert.equal(Number(paid.coins)-Number(s.coins),days===30?2:1);
  await daily.access(accountId,id,c=>grantReward(c,{character_id:id},{type:'dragon-coins',amount:3}));
  assert.equal(Number((await status()).coins)-Number(paid.coins),days===30?4:3);
 }
 }finally{await pool.end();}
});
