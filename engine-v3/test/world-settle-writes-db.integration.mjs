import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';

// [M48] Rozliczenie nie przepisuje stanu walki ani HP/KI, gdy nic się nie zmieniło, i daje te same wyniki.
test('settlement writes only what changed and ends with the same fight',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const realNow=Date.now;let clock=realNow();Date.now=()=>clock;
 try{
  const random=()=>.5;
  const service=new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,clock),buildContext:(c,s,r)=>buildWorldContext(c,s,r,random),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,random)});
  const start=async(stat,at)=>{
   const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['m48_'+randomUUID(),'test'])).rows[0].id;
   const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'M'+randomUUID().slice(0,12)])).rows[0].id;
   for(const s of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[id,s,stat]);
   clock=at;
   const battle=await service.start(account,id,'forest:mob:0');
   return {account,id,battle:battle.id,settle:when=>{clock=when;return service.settle(account,id,battle.id);}};
  };
  const vitals=async id=>(await pool.query('SELECT xmin::text AS version,updated_at,hp::float8 AS hp,ki::float8 AS ki FROM character_current_vitals WHERE character_id=$1',[id])).rows[0];
  const stored=async id=>(await pool.query('SELECT xmin::text AS xmin,version,state FROM active_world_battles WHERE id=$1',[id])).rows[0];
  const from=realNow()-60000;

  await t.test('a settlement with no event leaves the battle row alone',async()=>{
   const hero=await start(100000,from);
   await hero.settle(from+5000);
   const before=await stored(hero.battle);
   const row=await hero.settle(from+5001);
   assert.deepEqual(await stored(hero.battle),before);
   assert.equal(row.state.processedThrough,from+5001,'the caller still gets the current clock');
   assert.equal(String(row.version),String(before.version));
  });

  await t.test('frequent settlements end with the same fight as one',async()=>{
   const often=await start(40,from),once=await start(40,from);
   let many;for(let at=from+100;at<=from+20000;at+=100)many=await often.settle(at);
   const one=await once.settle(from+20000);
   assert.ok(one.state.log.length>0);
   assert.deepEqual(many.state,one.state);
   const kept=(await stored(often.battle)).state;
   assert.deepEqual({...kept,processedThrough:many.state.processedThrough},many.state,'every settlement with an event is stored');
   const [a,b]=[await vitals(often.id),await vitals(once.id)];
   assert.deepEqual([a.hp,a.ki],[b.hp,b.ki]);
   assert.deepEqual([a.hp,a.ki],[one.state.hero.hp,one.state.hero.ki],'changed HP and KI are saved');
  });

  await t.test('unchanged HP and KI are saved again only when the fight ends',async()=>{
   const hero=await start(100000,from);
   const first=await vitals(hero.id);
   const row=await hero.settle(from+10000);
   assert.ok(row.state.kills>0);
   assert.deepEqual(await vitals(hero.id),first);
   // Poza walką regeneracja liczy się od updated_at, więc koniec walki musi go przesunąć.
   clock=from+11000;
   const stopped=await service.stop(hero.account,hero.id,hero.battle);
   assert.equal(stopped.status,'finished');
   const last=await vitals(hero.id);
   assert.deepEqual([last.hp,last.ki],[first.hp,first.ki]);
   assert.ok(last.updated_at>first.updated_at);
  });
 }finally{Date.now=realNow;await pool.end();}
});
