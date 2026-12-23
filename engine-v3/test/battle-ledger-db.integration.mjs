import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';

const serviceFor=pool=>new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now()-30000),buildContext:(c,s,r)=>buildWorldContext(c,s,r,()=>.99),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,()=>.99)});
async function character(db){
 const account=(await db.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['ledger_'+randomUUID(),'test'])).rows[0].id;
 const id=(await db.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'L'+randomUUID().slice(0,12)])).rows[0].id;
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await db.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100000)',[id,stat]);
 return {account,id};
}
const totals=async(db,id)=>(await db.query(`SELECT
 (SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold') AS gold,
 (SELECT value::text FROM character_dashboard_metrics WHERE character_id=$1 AND metric='battlePoints') AS points,
 (SELECT count(*)::int FROM wallet_ledger WHERE character_id=$1) AS ledger,
 (SELECT count(*)::int FROM character_dashboard_events WHERE character_id=$1) AS events`,[id])).rows[0];

test('a settlement adds gold and battle points without history rows, with and without existing totals',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  for(const existing of [false,true]){
   const {account,id}=await character(pool),service=serviceFor(pool);
   const battle=await service.start(account,id,'forest:mob:0');
   if(existing){
    await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',7)",[id]);
    await pool.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'battlePoints',5)",[id]);
   }
   const {state}=await service.settle(account,id,battle.id);
   assert.ok(state.kills>0&&BigInt(state.earnedGold)>0n);
   const after=await totals(pool,id);
   assert.equal(after.gold,String(BigInt(state.earnedGold)+(existing?7n:0n)));
   // Nowa postać bez premii dostaje 1 punkt walki za moba.
   assert.equal(after.points,String(state.kills+(existing?5:0)));
   assert.deepEqual([state.player.gold,state.player.battlePoints],[after.gold,after.points]);
   assert.deepEqual([after.ledger,after.events],[0,0]);
  }
 }finally{await pool.end();}
});

test('a kill settled without a batch adds battle points without a history row',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {id}=await character(c);
  const {rows:[{id:revisionId}]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  const row={id:randomUUID(),character_id:id,revision_id:revisionId,encounter_id:'forest:mob:0',state:{}};
  const kill={enemy:{id:'forest:mob:0'},playerLevel:1,at:Date.now(),pendingLoot:[]};
  await calculateWorldKill(c,row,kill,()=>.99);
  await calculateWorldKill(c,row,kill,()=>.99);
  const after=await totals(c,id);
  assert.deepEqual([after.points,after.events],['2',0]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('a failed settlement rolls back gold and battle points together with the battle',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const issued=[];
 const broken={query:(...args)=>pool.query(...args),connect:async()=>{
  const c=await pool.connect();
  return {release:()=>c.release(),query:(...args)=>{
   const sql=String(args[0]?.text??args[0]);issued.push(sql);
   // Ostatni zapis rozliczenia: złoto i punkty są już dopisane w transakcji.
   if(sql.startsWith('UPDATE active_world_battles SET state'))return Promise.reject(Error('injected'));
   return c.query(...args);
  }};
 }};
 try{
  const {account,id}=await character(pool);
  const battle=await serviceFor(pool).start(account,id,'forest:mob:0');
  await assert.rejects(serviceFor(broken).settle(account,id,battle.id),/injected/);
  assert.ok(issued.some(sql=>sql.startsWith('INSERT INTO wallets'))&&issued.some(sql=>sql.startsWith('INSERT INTO character_dashboard_metrics')),'both rewards were written before the failure');
  assert.deepEqual(await totals(pool,id),{gold:null,points:null,ledger:0,events:0});
  assert.equal((await pool.query('SELECT version::text FROM active_world_battles WHERE id=$1',[battle.id])).rows[0].version,String(battle.version));
 }finally{await pool.end();}
});

test('migration 201 removes only battle gold and battle point history rows',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {id}=await character(c);
  await c.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',500),($1,'dragon_coin',9)",[id]);
  for(const [currency,reason] of [['gold','world_battle_reward'],['gold','battle_reward'],['gold','shop_buy:x'],['gold','world_loot_sale'],['dragon_coin','tournament_win'],['dragon_coin','daily_activity:x']])
   await c.query('INSERT INTO wallet_ledger(character_id,currency_id,delta,operation_id,reason) VALUES($1,$2,1,$3,$4)',[id,currency,randomUUID(),reason]);
  for(const metric of ['battlePoints','fame','tournaments']){
   await c.query('INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,$2,3)',[id,metric]);
   await c.query('INSERT INTO character_dashboard_events(character_id,metric,operation_id,delta) VALUES($1,$2,$3,3)',[id,metric,randomUUID()]);
  }
  const snapshot=async()=>{
   const all=async table=>(await c.query(`SELECT to_jsonb(t) AS row FROM ${table} t WHERE character_id=$1 ORDER BY to_jsonb(t)::text`,[id])).rows.map(r=>r.row);
   return {wallets:await all('wallets'),ledger:await all('wallet_ledger'),metrics:await all('character_dashboard_metrics'),events:await all('character_dashboard_events')};
  };
  const before=await snapshot();
  await c.query(await readFile(new URL('../migrations/201_drop_battle_ledger_rows.sql',import.meta.url),'utf8'));
  assert.deepEqual(await snapshot(),{...before,ledger:before.ledger.filter(r=>r.reason!=='world_battle_reward'),events:before.events.filter(r=>r.metric!=='battlePoints')});
  assert.equal((await snapshot()).ledger.length,5);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
