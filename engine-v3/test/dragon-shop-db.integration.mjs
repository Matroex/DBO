import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {DailyActivityService,recordDailyActivity} from '../src/character/daily-activities.mjs';
import {characterTitles,chooseTitle} from '../src/character/titles.mjs';
import {loadWorldMoveSpeedPct} from '../src/battle/world-travel-policy.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {dragonReward} from '../src/character/streak.mjs';
test('dragon shop limits, bound rewards, title, shields and streak',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {id:a}=await new AuthService(pool).register('dragon_'+randomUUID().slice(0,8),'test-password');
  const daily=new DailyActivityService(pool);
  const create=async slot=>{
   const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) SELECT $1,$2,'saiyan',$3,1,0,id FROM content_revisions WHERE status='published' RETURNING id",[a,'Shop '+randomUUID().slice(0,8),slot]);
   await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'dragon_coin',2000)",[hero.id]);return hero.id;
  };
  const id=await create(0),other=await create(1);
  const status=()=>daily.status(a,id),buy=(key,price,hero=id)=>daily.buy(a,hero,randomUUID(),price,key);
  const open=async key=>{
   const {rows:[r]}=await pool.query('SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,key]);
   return daily.access(a,id,c=>openUsableItem(c,{characterId:id,itemId:r.id,operationId:randomUUID()}));
  };
  const {shop}=await status();
  assert.equal(shop.offers.length,16);
  for(const o of shop.offers)assert.ok(o.available&&o.image,o.key);
  const title='kolekcjoner-gwiazd';
  await buy(title,90);await assert.rejects(buy(title,90),/shop_limit/);
  assert.equal((await characterTitles(pool,a,id)).titles.length,0);
  await open(title);await assert.rejects(buy(title,90),/shop_limit/);
  const speed=await loadWorldMoveSpeedPct(pool,id);
  await chooseTitle(pool,a,id,title);assert.equal(await loadWorldMoveSpeedPct(pool,id),speed+50);
  await chooseTitle(pool,a,id,null);assert.equal(await loadWorldMoveSpeedPct(pool,id),speed);
  await buy(title,90,other);
  const box='legendarna-szkatulka';
  const results=await Promise.allSettled([buy(box,349),buy(box,349)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal((await open(box)).rewards.length,13);
  assert.deepEqual((await open('sakiewka-pylu')).rewards.map(x=>x.quantity),[50,40,30,20]);
  assert.equal((await open('warsztat-bulmy')).rewards[0].definitionId,'reinforcement-plans');
  assert.equal((await pool.query("SELECT count(*) FROM inventory_items WHERE character_id=$1 AND attributes->>'dragonBound' IS NULL",[id])).rows[0].count,'0');
  await open('podreczny-smoczy-radar');assert.equal((await status()).shop.effects.length,1);
  await buy('tarcza-serii',10);await buy('tarcza-serii',10);await assert.rejects(buy('tarcza-serii',10),/shop_limit/);
  await pool.query("UPDATE character_streaks SET days=29,checked_day=(now() AT TIME ZONE 'Europe/Warsaw')::date-2 WHERE character_id=$1",[id]);
  for(const kind of ['kills','bosses','quests'])await daily.access(a,id,c=>recordDailyActivity(c,{characterId:id,kind,amount:100000}));
  const day=(await status()).day;
  for(const i of [0,1,2,2])await daily.claim(a,id,day,i);
  assert.deepEqual((await status()).shop.streak,{days:30,shields:1,completed:true});
  assert.equal(await dragonReward(pool,id,2),3n);
  assert.equal(await dragonReward(pool,other,2),2n);
 }finally{await pool.end();}
});
