import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {settleStaleWorldBattles,idleMs} from '../src/battle/world-worker.mjs';

const seeded=seed=>()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=(t+Math.imul(t^t>>>7,61|t))^t;return((t^t>>>14)>>>0)/4294967296;};
// Południe sprzed dwóch dni: daleko od północy, która przywraca częste rozliczanie.
const start=Math.floor(Date.now()/86400000-2)*86400000+43200000;

test('a battle of an idle account is settled less often and ends with the same result',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let clock=start;t.mock.method(Date,'now',()=>clock);
 try{
  const rolls=new Map();
  const service=new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,start),
   buildContext:(c,s,r)=>buildWorldContext(c,s,r,rolls.get(r.character_id)),
   calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,rolls.get(r.character_id))});
  const hero=async(stats,seed)=>{
   const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['idle_'+randomUUID(),'test'])).rows[0].id;
   const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'W'+randomUUID().slice(0,10)])).rows[0].id;
   for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[id,stat,stats[stat]??stats.all]);
   rolls.set(id,seeded(seed));
   const battle=await service.start(account,id,'forest:mob:0');
   return {account,id,battle:battle.id,settles:0};
  };
  const pair=async(stats,seed)=>{
   const watched=await hero(stats,seed),idle=await hero(stats,seed);
   await pool.query("UPDATE characters SET last_seen_at=now()+interval '1 day' WHERE id=$1",[watched.id]);
   return [watched,idle];
  };
  const strong=await pair({all:100000},1),weak=await pair({all:12,endurance:40},2);
  const all=[...strong,...weak],settle=service.settle.bind(service);
  service.settle=(account,id,battle)=>{all.find(h=>h.id===id).settles++;return settle(account,id,battle);};
  const minutes=20;
  for(clock=start;clock<=start+minutes*60000;clock+=5000){
   while(await settleStaleWorldBattles(pool,service,{onError:e=>{throw e;}}));
   const lag=(await pool.query("SELECT max($2::numeric-(state->>'processedThrough')::numeric)::float8 AS lag FROM active_world_battles WHERE character_id=$1 AND status='running'",[strong[1].id,clock])).rows[0].lag;
   assert.ok(lag<=idleMs,'idle battle lags '+lag);
  }
  clock=start+minutes*60000;
  const result=async h=>{
   const {state}=await settle(h.account,h.id,h.battle);
   const rows=async sql=>(await pool.query(sql,[h.id])).rows;
   const {player,inventoryVersion,orbVersion,questVersion,enemies,...fight}=state;
   return {fight:{...fight,enemies:enemies.map(e=>e.hp)},
    vitals:await rows('SELECT hp,ki FROM character_current_vitals WHERE character_id=$1'),
    hero:await rows('SELECT level,experience FROM characters WHERE id=$1'),
    wallet:await rows('SELECT currency_id,balance FROM wallets WHERE character_id=$1 ORDER BY currency_id'),
    medals:await rows('SELECT metric,value FROM medal_counters WHERE character_id=$1 ORDER BY metric')};
  };
  const [[a,b],[c,d]]=[[await result(strong[0]),await result(strong[1])],[await result(weak[0]),await result(weak[1])]];
  assert.ok(a.fight.kills>100);
  assert.deepEqual(b,a);
  assert.ok(strong[0].settles>=30&&strong[1].settles<=8,strong.map(h=>h.settles).join('/'));
  assert.equal(c.fight.outcome,'loss');
  const damage=x=>Number(x.medals.find(m=>m.metric==='damage_taken')?.value??0);
  const {medals:cm,...rest}=c,{medals:dm,...idleRest}=d;
  assert.deepEqual(idleRest,rest);
  assert.ok(c.fight.processedThrough-start>60000,'the weak hero should outlive one idle batch boundary');
  assert.ok(Math.abs(damage(d)-damage(c))<=c.fight.damageTaken*35000/(c.fight.processedThrough-start),damage(c)+'/'+damage(d));

  // Przemiana sięgająca poza rozliczony czas i konto, które wróciło, wracają do częstego rozliczania.
  const lagging=async h=>{
   const before=h.settles;clock+=60000;
   await settleStaleWorldBattles(pool,service,{onError:e=>{throw e;}});
   return h.settles-before;
  };
  const back=strong[1];
  await pool.query("UPDATE active_world_battles SET state=jsonb_set(state,'{processedThrough}',to_jsonb($2::bigint)) WHERE id=$1",[back.battle,clock]);
  assert.equal(await lagging(back),0);
  await pool.query('UPDATE characters SET last_seen_at=now() WHERE id=$1',[back.id]);
  assert.equal(await lagging(back),1);
  await pool.query('UPDATE characters SET last_seen_at=NULL WHERE id=$1',[back.id]);
  await pool.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,'kaioken',to_timestamp($2))",[back.id,(clock+3600000)/1000]);
  assert.equal(await lagging(back),1);
  await pool.query('DELETE FROM character_transformation_state WHERE character_id=$1',[back.id]);
  // World Boss ma wspólne HP, więc jego walka nie czeka 5 minut nawet bez właściciela przy grze.
  await pool.query("UPDATE active_world_battles SET state=jsonb_set(state,'{processedThrough}',to_jsonb($2::bigint)) WHERE id=$1",[back.battle,clock-60000]);
  const due=async()=>{let seen=0;await settleStaleWorldBattles(pool,{settle:async(account,character)=>{if(character===back.id)seen++;return {status:'finished'};}});return seen;};
  assert.equal(await due(),0);
  await pool.query("UPDATE active_world_battles SET state=jsonb_set(state,'{worldBoss}','{}') WHERE id=$1",[back.battle]);
  assert.equal(await due(),1);
 }finally{await pool.end();}
});

// Który wiersz i w jakiej kolejności: zaległość liczy się od processedThrough, nie od updated_at (odświeża go też porcja nadrabiania i odbiór łupu).
test('the worker picks overdue battles oldest first, whatever updated_at says',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const at=Date.parse('2030-01-01T12:00:00Z'),mine=new Map();
 try{
  const {rows:[{id:revision}]}=await pool.query('SELECT id FROM content_revisions LIMIT 1');
  const battle=async(name,behind,{state={},seen=false,status='running',deleted=false}={})=>{
   const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['pick_'+randomUUID(),'test'])).rows[0].id;
   const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,last_seen_at) VALUES($1,$2,'saiyan',0,CASE WHEN $3::boolean THEN now()+interval '1 day' END) RETURNING id",[account,'P'+randomUUID().slice(0,10),seen])).rows[0].id;
   if(deleted)await pool.query('UPDATE characters SET deleted_at=now(),account_id=NULL WHERE id=$1',[id]);
   await pool.query('INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,updated_at) VALUES($1,$2,$3,$4,$5,now())',[id,revision,'forest:mob:0',status,{started:at-3600000,processedThrough:at-behind,...state}]);
   mine.set(id,name);
  };
  await battle('watched 31 s',31000,{seen:true});
  await battle('watched 30 s',30000,{seen:true});
  await battle('idle 299 s',299000);
  await battle('idle 301 s',301000);
  await battle('offline catch-up',7200000,{state:{started:at-86400000}});
  await battle('world boss',40000,{state:{worldBoss:{id:1}}});
  await battle('past the time limit',41000,{state:{clockRules:{maxDurationMs:60000}}});
  await battle('manual tower',600000,{state:{manualTower:{v:2}}});
  await battle('finished',600000,{status:'finished'});
  await battle('deleted hero',600000,{deleted:true});
  const picked=[];
  await settleStaleWorldBattles(pool,{settle:async(account,character)=>{if(mine.has(character))picked.push(mine.get(character));return {status:'finished'};}},{now:()=>at});
  // Po 4 walki rozliczamy równolegle, ale pobierane są z listy po kolei.
  assert.deepEqual(picked,['offline catch-up','idle 301 s','past the time limit','world boss','watched 31 s']);
 }finally{
  await pool.query('DELETE FROM active_world_battles WHERE character_id=ANY($1)',[[...mine.keys()]]);
  await pool.end();
 }
});
