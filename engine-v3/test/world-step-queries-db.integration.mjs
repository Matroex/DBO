import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {newSession} from '../src/auth/credentials.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {moveVerifiedWorldPosition} from '../src/battle/world-position.mjs';
import {createPositionService,worldPositionHandler} from '../src/battle/world-position-http.mjs';

test('a warmed-up walking step costs at most 9 queries, counting auth, BEGIN and COMMIT',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let counting=false;const log=[];
 const count=text=>{if(counting)log.push(String(text?.text??text).trim().slice(0,90));};
 const counted={query:(...args)=>{count(args[0]);return pool.query(...args);},connect:async()=>{
  const c=await pool.connect();
  return {query:(...args)=>{count(args[0]);return c.query(...args);},release:()=>c.release()};
 }};
 try{
  const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['step_'+randomUUID(),'test'])).rows[0].id;
  const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'S'+randomUUID().slice(0,12)])).rows[0].id;
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,1)',[id,stat]);
  const session=newSession();
  await pool.query("INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",[session.hash,account]);
  const {adapters}=await createWorldRuntime(counted);
  let map;for(const m of await adapters.loadMaps(pool))if((map=await adapters.loadMap(pool,m.id))&&map.spawn)break;
  assert.ok(map,'a walkable map with a spawn');const spawn=map.spawn;
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$4,$2,$3,clock_timestamp()-interval '1 second') ON CONFLICT(character_id) DO UPDATE SET map_id=$4,position_x=$2,position_y=$3,position_at=EXCLUDED.position_at",[id,spawn.x,spawn.y,map.id]);
  const handler=worldPositionHandler(new AuthService(counted),createPositionService(counted,adapters.movement,adapters.portals));
  let dx=1;
  const step=async()=>{
   const body={dx,dy:0};dx=-dx;
   const req={method:'POST',headers:{authorization:'Bearer '+session.token,'content-type':'application/json'},async *[Symbol.asyncIterator](){yield Buffer.from(JSON.stringify(body));}};
   const response=await handler(req,'/api/v1/characters/'+id+'/world-position/move');
   assert.equal(response.status,200,JSON.stringify(response.body));return response.body.position;
  };
  await step();await step();
  const times=[];
  for(let i=0;i<200;i++){const from=performance.now();await step();times.push(performance.now()-from);}
  await step();
  counting=true;await step();counting=false;
  times.sort((a,b)=>a-b);
  console.log('queries per walking step: '+log.length+'\n'+log.join('\n'));
  console.log('step time ms: median '+times[100].toFixed(2)+', p95 '+times[190].toFixed(2));
  assert.ok(log.length<=9,log.length+' queries:\n'+log.join('\n'));
 }finally{await pool.end();}
});

test('the merged step gate still blocks busy heroes and settles finished activities',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const account=(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['gate_'+randomUUID(),'test'])).rows[0].id;
  const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'G'+randomUUID().slice(0,12)])).rows[0].id;
  const revision=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
  const place=()=>pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'open',100,100,clock_timestamp()-interval '1 second') ON CONFLICT(character_id) DO UPDATE SET map_id='open',position_x=100,position_y=100,position_at=EXCLUDED.position_at",[id]);
  const movement={// Wczytanie mapy trwa 20 ms, żeby było widać, kiedy krok czyta zegar po przylocie.
  loadGeometry:async()=>{await new Promise(r=>setTimeout(r,20));return {width:1000,height:1000,blocked:[],complete:true};},loadMoveSpeedPct:async()=>0,maxElapsedMs:350};
  const move=()=>moveVerifiedWorldPosition(pool,{accountId:account,characterId:id,direction:{dx:1,dy:0}},movement);
  const job=(kind,endsIn)=>pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,$3,clock_timestamp()-interval '1 hour',clock_timestamp()+$4::interval,'active','{}') RETURNING id",[id,revision,kind,endsIn]).then(r=>r.rows[0].id);
  const fly=seconds=>pool.query("INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,'open',500,500,clock_timestamp()+($2::integer*interval '1 second'))",[id,seconds]);
  const battle=c=>c.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state) VALUES($1,$2,'forest:mob:0','{}')",[id,revision]);
  await place();

  // Skończona medytacja rozlicza się przy kroku i nie blokuje.
  const spirit=await job('spirit','-1 minute');
  await pool.query("UPDATE training_jobs SET starts_at=ends_at-interval '1 minute' WHERE id=$1",[spirit]);
  assert.ok((await move()).x>100);
  assert.equal((await pool.query('SELECT status FROM training_jobs WHERE id=$1',[spirit])).rows[0].status,'completed');

  await place();
  const running=await job('spirit','1 hour');
  await assert.rejects(move(),/world_movement_busy/);
  await pool.query('DELETE FROM training_jobs WHERE id=$1',[running]);

  await fly(3600);
  await assert.rejects(move(),/world_movement_busy/);
  await pool.query('UPDATE character_travel SET arrives_at=clock_timestamp() WHERE character_id=$1',[id]);
  // Lot po czasie kończy się przy kroku: ruch liczy się od celu, a czas do zegara po wczytaniu mapy (min. 20 ms).
  assert.ok((await move()).x>502);

  // Walka zapisana, gdy krok czeka na blokadę postaci, też go blokuje.
  await place();
  const other=await pool.connect();
  try{
   await other.query('BEGIN');
   await other.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
   const step=move();step.catch(()=>{});
   for(let i=0;;i++){
    if((await pool.query("SELECT 1 FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE 'SELECT%FROM characters%FOR UPDATE'")).rowCount)break;
    assert.ok(i<500,'the step never waited on the character lock');await new Promise(r=>setTimeout(r,10));
   }
   await battle(other);
   await other.query('COMMIT');
   await assert.rejects(step,/world_movement_busy/);
  }finally{other.release();}
  assert.equal((await pool.query('SELECT position_x FROM character_world_location WHERE character_id=$1',[id])).rows[0].position_x,100);
  await pool.query('DELETE FROM active_world_battles WHERE character_id=$1',[id]);
 }finally{await pool.end();}
});
