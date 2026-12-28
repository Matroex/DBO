import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {equipItem} from '../src/inventory/equipment.mjs';
import {worldMapHandler} from '../src/battle/world-map-http.mjs';
import {registerBossVictory} from '../src/battle/boss-victories.mjs';
import {startWorldBattle} from '../src/battle/world-repository.mjs';

test('boss availability follows worn gear and reads the character state once per request',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const one=async(sql,...args)=>(await pool.query(sql,args)).rows[0];
  const revisionId=(await one("SELECT id FROM content_revisions WHERE status='published'")).id;
  const rules=(await one("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='boss_daily'",revisionId)).data;
  const accountId=(await one("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",'boss_'+randomUUID())).id;
  const id=(await one("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,500) RETURNING id",accountId,'Boss'+randomUUID().slice(0,8))).id;
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'centralForest',100,100,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest',position_x=100,position_y=100,position_at=now()",[id]);
  const shirt=(await one("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,'starter-blue-kimono','common',1,1,$2::jsonb) RETURNING id",id,JSON.stringify({lost:[['bossDailyLimit',5,0],['bossRespawnMinutes',5,0]]}))).id;
  const client=await pool.connect();
  try{await client.query('BEGIN');await equipItem(client,{characterId:id,itemId:shirt,revisionId,set:'main',slot:'zbroja'});await client.query('COMMIT');}finally{client.release();}
  const won=await one("INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) VALUES($1,$2,'boss','win',1,'{}') RETURNING id,created_at",id,revisionId);
  await pool.query('INSERT INTO boss_victories(battle_id,character_id,boss_id,victory_day) VALUES($1,$2,$3,(now() AT TIME ZONE $4)::date)',[won.id,id,'centralforest:boss',rules.timeZone]);

  // Real queries, counted: the character state read is the expensive part of a player snapshot.
  let stateReads=0,queries=0;
  const counted={connect:async()=>{const c=await pool.connect();return {query:(text,values)=>{queries++;if(/AS worn,/.test(text))stateReads++;return c.query(text,values);},release:()=>c.release()};}};
  const map={id:'centralForest',name:'Centrum Lasu',sizeX:50,sizeY:30,boss:{x:320,y:320,label:'Boss',encounterIds:['centralforest:boss']}};
  const handler=worldMapHandler({authenticate:async()=>({id:accountId})},counted,async()=>map);
  const response=await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/world-map');
  const boss=response.body.map.encounters.find(e=>e.id==='centralforest:boss');
  const base=rules.respawnMinutes??30;
  assert.deepEqual(boss.availability,{maxWins:rules.maxWins+5,remaining:rules.maxWins+4,respawnAt:won.created_at.getTime()+(base-5)*60000});
  console.log('world-map queries',queries,'state reads',stateReads);
  assert.equal(stateReads,1);

  // A failed mob preview must not cost the boss its gear bonus: availability then reads the state itself.
  let broken=false;
  const flaky={connect:async()=>{const c=await pool.connect();return {query:async(text,values)=>{if(!broken&&/AS worn,/.test(text)){broken=true;throw Error('preview_down');}return c.query(text,values);},release:()=>c.release()};}};
  const fallback=await worldMapHandler({authenticate:async()=>({id:accountId})},flaky,async()=>map)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/world-map');
  assert.ok(broken,'the preview read failed');
  assert.deepEqual(fallback.body.map.encounters.find(e=>e.id==='centralforest:boss').availability,boss.availability);

  const start=()=>startWorldBattle(counted,{characterId:id,accountId,revisionId,encounterId:'centralforest:boss',state:{mode:'boss',status:'running',started:1,processedThrough:1,enemies:[],hero:{hp:1,ki:0,maxHp:1,maxKi:0}}});
  stateReads=0;queries=0;
  await assert.rejects(start(),/boss_respawning/);
  console.log('boss start queries',queries,'state reads',stateReads);
  assert.equal(stateReads,1);
  // Victory settlement counts the gear bonus too: wins above the base limit stay, the one above maxWins+5 does not.
  const victory=async()=>{
   const win=await one(`INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) VALUES($1,$2,'boss','win',1,'{"enemyId":"centralforest:boss"}') RETURNING id`,id,revisionId);
   const c=await pool.connect();
   try{await c.query('BEGIN');const result=await registerBossVictory(c,{characterId:id,battleId:win.id});await c.query('COMMIT');return result;}
   catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
  };
  for(let used=2;used<=rules.maxWins+5;used++)assert.deepEqual(await victory(),{replayed:false,used,limit:rules.maxWins+5});
  await assert.rejects(victory(),/Daily boss victory limit/);
  await assert.rejects(start(),/Daily boss victory limit/);
 }finally{await pool.end();}
});
