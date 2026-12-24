import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {newSession} from '../src/auth/credentials.mjs';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {worldCommandHandler} from '../src/battle/world-command-http.mjs';
import {loadDungeonWaves} from '../src/battle/high-tower-dungeon.mjs';
import {legacyWorldClockRules} from '../dist/domain/world-clock.js';
import {loadWorldEnemy} from '../src/battle/world-enemy.mjs';
import {publicWorldStatus} from '../src/battle/world-status-http.mjs';
import {combatStatsHandler} from '../src/character/combat-stats-http.mjs';
import {grantItem} from '../src/inventory/repository.mjs';
import {equipItem} from '../src/inventory/equipment.mjs';

const serviceFor=pool=>new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now()-4000),buildContext:(c,s,r)=>buildWorldContext(c,s,r,()=>.5),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,()=>.99)});
async function hero(pool,stats){
 const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['settle_'+randomUUID(),'test'])).rows[0].id;
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'Q'+randomUUID().slice(0,12)])).rows[0].id;
 for(const [stat,value] of Object.entries(stats))await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[id,stat,value]);
 return {account,id};
}
// Siła 1 i ogromna wytrzymałość: przeciwnik bije, ale w tych sekundach nikt nie ginie.
const stats={strength:1,speed:1,endurance:100000,intelligence:1,ki:1};

test('a warmed-up ordinary settlement costs at most 12 queries, counting auth, BEGIN and COMMIT',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let counting=false;const log=[];
 const count=text=>{if(counting)log.push(String(text?.text??text).trim().slice(0,90));};
 const counted={query:(...args)=>{count(args[0]);return pool.query(...args);},connect:async()=>{
  const c=await pool.connect();
  return {query:(...args)=>{count(args[0]);return c.query(...args);},release:()=>c.release()};
 }};
 try{
  const {account,id}=await hero(pool,stats);
  const session=newSession();
  await pool.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[session.hash,account]);
  const service=serviceFor(counted);
  const handler=worldCommandHandler(new AuthService(counted),service,counted);
  const settle=async battleId=>{
   const req={method:'POST',headers:{authorization:'Bearer '+session.token,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify({battleId}));}};
   const response=await handler(req,'/api/v1/characters/'+id+'/world-battle/settle');
   assert.equal(response.status,200);return response.body.battle;
  };
  const battle=await service.start(account,id,'forest:mob:0');
  // Jest łup w trakcie walki: odpowiedź dokłada mu nazwę i obrazek.
  await pool.query(`UPDATE active_world_battles SET state=jsonb_set(state,'{pendingLoot}','[{"definitionId":"zen-bean-red","qualityId":"common","quantity":1}]') WHERE id=$1`,[battle.id]);
  await settle(battle.id);
  await new Promise(resolve=>setTimeout(resolve,3100));
  counting=true;
  const view=await settle(battle.id);
  counting=false;
  assert.equal(view.status,'running');assert.equal(view.kills,0);assert.equal(view.droppedLoot.length,1);assert.ok(view.droppedLoot[0].name);
  assert.ok(view.log.some(event=>event.side==='enemy'),'the settlement had blows to resolve');
  console.log('queries per ordinary settlement: '+log.length);
  assert.ok(log.length<=12,log.length+' queries:\n'+log.join('\n'));
 }finally{await pool.end();}
});

test('equipment, stat and level changes reach the very next settlement',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {account,id}=await hero(pool,stats),service=serviceFor(pool);
  const seen=[],build=service.buildContext;
  service.buildContext=async(...args)=>{const context=await build(...args);seen.push(context);return context;};
  const battle=await service.start(account,id,'forest:mob:0');
  const before=(await service.settle(account,id,battle.id)).state.hero;
  await pool.query("UPDATE character_stats SET value=2000 WHERE character_id=$1 AND stat_id='strength'",[id]);
  const stronger=(await service.settle(account,id,battle.id)).state.hero;
  assert.ok(stronger.attack>before.attack);
  const {rows:[weapon]}=await pool.query("SELECT d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='item' AND d.data->>'slot'='bron' AND d.data->>'category' IS DISTINCT FROM 'pvp' AND (d.data->'base'->>'attackValuePct')::numeric>0 ORDER BY d.definition_id LIMIT 1");
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,equipment_slot) VALUES($1,$2,$3,1,'main:bron')",[id,weapon.id,weapon.data.qualityIds[0]]);
  const armed=(await service.settle(account,id,battle.id)).state.hero;
  assert.ok(armed.attack>stronger.attack);
  const guild=(await pool.query('INSERT INTO guilds(name,level) VALUES($1,10) RETURNING id',['Set'+randomUUID().slice(0,8)])).rows[0].id;
  await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[id,guild]);
  await pool.query('UPDATE characters SET level=1000 WHERE id=$1',[id]);
  const joined=(await service.settle(account,id,battle.id)).state.hero;
  assert.ok(joined.maxHp>armed.maxHp);
  assert.equal(seen.at(-1).snapshot.character.level,1000);
  assert.ok(seen.at(-1).regen.hp>seen.at(-2).regen.hp);
 }finally{await pool.end();}
});

test('a publication reaches new battles only; running ones keep their revision and drafts stay invisible',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const published=async()=>(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0];
 const old=await published();
 const switchTo=async(from,to)=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[from]);await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[to]);await c.query('COMMIT');}
  finally{c.release();}
 };
 let next=null;
 try{
  const service=serviceFor(pool),first=await hero(pool,stats),second=await hero(pool,stats),third=await hero(pool,stats);
  const running=await service.start(first.account,first.id,'forest:mob:0');
  await service.settle(first.account,first.id,running.id);
  next=(await pool.query("INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id",[old.id])).rows[0].id;
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old.id,next]);
  const setHp=hp=>pool.query("UPDATE content_definitions SET data=jsonb_set(data,'{combat}',COALESCE(data->'combat','{}'::jsonb)||jsonb_build_object('hp',$2::int)) WHERE revision_id=$1 AND kind='enemy' AND definition_id='forest:mob:0'",[next,hp]);
  await setHp(111111);
  assert.equal((await loadWorldEnemy(pool,next,'forest:mob:0')).stats.hp,111111);
  await setHp(222222);
  assert.equal((await loadWorldEnemy(pool,next,'forest:mob:0')).stats.hp,222222,'a draft must not be remembered');
  const beforePublish=await service.start(second.account,second.id,'forest:mob:0');
  assert.equal(beforePublish.revision_id,old.id);
  await switchTo(old.id,next);
  const fresh=await service.start(third.account,third.id,'forest:mob:0');
  assert.equal(fresh.revision_id,next);
  assert.equal(fresh.state.enemies[0].max,222222);
  const kept=await service.settle(first.account,first.id,running.id);
  assert.equal(kept.revision_id,old.id);
  assert.equal(kept.state.enemies[0].max,running.state.enemies[0].max);
 }finally{
  if(next&&(await published()).id===next)await switchTo(next,old.id);
  await pool.end();
 }
});

test('settlement markers report kills, quest progress, level-ups and used beans, and loot alone changes no inventory',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {account,id}=await hero(pool,{...stats,strength:100000,speed:100000}); // wolniejszą postać mob unikałby do 90% ciosów [46c]
  const service=serviceFor(pool);
  // Założona Kula KI zbiera postęp z każdym zabójstwem.
  const c=await pool.connect();
  try{
   const {rows:[{id:revisionId}]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   await c.query('BEGIN');
   const [orb]=await grantItem(c,{characterId:id,revisionId,definitionId:'energia-ki-czerwona',qualityId:'common',quantity:1,capacity:60});
   await equipItem(c,{characterId:id,itemId:orb.id,revisionId,set:'main',slot:'energia'});
   await c.query('COMMIT');
  }finally{c.release();}
  const start=await service.start(account,id,'forest:mob:0');
  await pool.query('UPDATE characters SET experience=999 WHERE id=$1',[id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',7)",[id]);
  const view=async()=>publicWorldStatus(await service.settle(account,id,start.id));
  // Cel questa na tym mobie: pierwszy z opublikowanych etapów zabijania na tej mapie.
  const enemy=await loadWorldEnemy(pool,start.revision_id,'forest:mob:0');
  const {rows:[quest]}=await pool.query("SELECT d.definition_id AS id,s.index-1 AS step FROM content_definitions d CROSS JOIN LATERAL jsonb_array_elements(d.data->'steps') WITH ORDINALITY AS s(step,index) WHERE d.revision_id=$1 AND d.kind='quest' AND s.step->>'requirement'='kill' AND s.step->>'mapId'=$2 AND s.step->>'target'=$3 LIMIT 1",[start.revision_id,enemy.mapId,enemy.name]);
  assert.ok(quest,'published kill quest for '+enemy.name);
  await pool.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,$2,$3,$4)',[id,quest.id,start.revision_id,quest.step]);
  await new Promise(resolve=>setTimeout(resolve,2500));
  const first=await view();
  assert.ok(first.kills>0);
  assert.equal(first.questVersion,1);
  assert.equal(first.inventoryVersion,0);
  assert.equal(first.orbVersion,1);
  const {rows:[saved]}=await pool.query("SELECT level,experience,(SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold') AS gold,(SELECT value FROM character_dashboard_metrics WHERE character_id=$1 AND metric='battlePoints') AS points FROM characters WHERE id=$1",[id]);
  assert.equal(first.player.level,2,'the hero was one EXP short of level 2');
  assert.deepEqual(first.player,{level:saved.level,experience:String(saved.experience),gold:String(saved.gold),battlePoints:String(saved.points)});
  // Łup czeka na odbiór, więc sam nie rusza ekwipunku; zużyta fasolka rusza.
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'zen-bean-green','common',2,0)",[id]);
  await pool.query(`UPDATE active_world_battles SET state=jsonb_set(jsonb_set(state,'{settings}',COALESCE(state->'settings','{}')||'{"beans":{"green":true,"greenMinutes":10,"red":false,"blue":false}}'),'{hero,nextGreenAt}','0') WHERE id=$1`,[start.id]);
  await new Promise(resolve=>setTimeout(resolve,2500));
  const second=await view();
  assert.equal(second.inventoryVersion,1);
  assert.ok(second.hero.greenRemainingMs>0);
 }finally{await pool.end();}
});

test('combat stats lock the character outside a battle and read without the lock during one',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const log=[];
 const watched={query:(...args)=>pool.query(...args),connect:async()=>{
  const c=await pool.connect();
  return {query:(...args)=>{log.push(String(args[0]?.text??args[0]));return c.query(...args);},release:()=>c.release()};
 }};
 try{
  const {account,id}=await hero(pool,stats);
  const handler=combatStatsHandler({authenticate:async()=>({id:account})},watched);
  const locked=async()=>{
   log.length=0;
   const response=await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/combat-stats');
   assert.equal(response.status,200);
   return log.some(sql=>sql.includes('FOR UPDATE'));
  };
  assert.equal(await locked(),true,'idle regeneration writes outside a battle');
  await serviceFor(pool).start(account,id,'forest:mob:0');
  assert.equal(await locked(),false);
 }finally{await pool.end();}
});

test('[55] published content: mob rules describe the reference character and bosses keep only manual HP',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows}=await pool.query("SELECT d.kind,d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND ((d.kind='enemy' AND d.data->>'mode'='boss') OR d.definition_id='world_mob_stats')");
  const mobRules=rows.find(r=>r.definition_id==='world_mob_stats').data;
  for(const [key,value] of Object.entries({goldPerLevel:5,trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3,strengthPerLevel:4,hpPerLevel:5}))assert.equal(mobRules[key],value,key);
  const bosses=rows.filter(r=>r.kind==='enemy');
  assert.ok(bosses.length);
  for(const {definition_id,data} of bosses){
   assert.ok(data.stats.hp>0,definition_id);
   for(const key of ['strength','speed','endurance','intelligence','ki','attack','defense'])assert.equal(data.stats[key],undefined,definition_id+' '+key);
  }
  const revision=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const boss=await loadWorldEnemy(pool,revision,'centralforest:boss');
  assert.equal(boss.stats.hp,6000);assert.ok(boss.stats.attack>1000);assert.equal(boss.minHitPct,3);
  // Walki trwające przy wdrożeniu trzymają poprzednią wersję: stare statystyki, bez minimum trafienia.
  const parent=(await pool.query("WITH RECURSIVE line AS (SELECT id,parent_revision_id,0 AS depth FROM content_revisions WHERE status='published' UNION ALL SELECT r.id,r.parent_revision_id,line.depth+1 FROM content_revisions r JOIN line ON r.id=line.parent_revision_id) SELECT line.id FROM line JOIN content_definitions d ON d.revision_id=line.id WHERE d.definition_id='world_mob_stats' AND NOT d.data ? 'trainingsPerLevel' ORDER BY line.depth LIMIT 1")).rows[0].id;
  const before=await loadWorldEnemy(pool,parent,'centralforest:boss');
  assert.equal(before.stats.attack,650);assert.equal(before.minHitPct,0);
  assert.equal((await loadWorldEnemy(pool,parent,'forest:mob:0')).stats.hp,25);
  // Tryb ręczny Wieży [52a] zostaje poza nowymi zasadami; automatyczna Wieża je dostaje.
  const manual=await loadDungeonWaves(pool,revision,legacyWorldClockRules,{base:60,legacy:true});
  const guard=manual.enemies[0];
  assert.deepEqual([guard.level,guard.stats.attack,guard.stats.hp,guard.minHitPct],[60,120,300,0]);
  assert.equal(manual.floor(0,0)[0].minHitPct,undefined);
  const auto=(await loadDungeonWaves(pool,revision,legacyWorldClockRules)).enemies[0];
  assert.equal(auto.minHitPct,1);assert.ok(auto.stats.attack>guard.stats.attack*5);
 }finally{await pool.end();}
});
