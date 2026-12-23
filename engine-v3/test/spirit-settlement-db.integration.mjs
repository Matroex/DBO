import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {loadSpiritModifiers} from '../src/character/spirit-modifiers.mjs';

// Stałe losowanie: ten sam ciąg w każdym przebiegu.
const seeded=()=>{let n=1;return ()=>(n=n*48271%2147483647)/2147483647;};
async function hero(pool){
 const account=await new AuthService(pool).register('sp_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Sp '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) SELECT $1,'forest-roshi',id,1 FROM content_revisions WHERE status='published' ON CONFLICT(character_id,quest_id) DO UPDATE SET step_index=1",[id]);
 return {account:account.id,id};
}
// Przesuwa sesję w przeszłość: tyle czasu minęło od startu.
const elapse=(pool,id,seconds)=>pool.query("UPDATE training_jobs j SET starts_at=t.start,ends_at=t.start+(j.ends_at-j.starts_at) FROM (SELECT clock_timestamp()-make_interval(secs=>$2) AS start) t WHERE j.character_id=$1 AND j.kind='spirit' AND j.status='active'",[id,seconds]);

test('a second spirit status in the same minute writes nothing and loads no modifiers',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {account,id}=await hero(pool),statements=[];
  let loads=0;
  const spy={connect:async()=>{const c=await pool.connect();return {query:(sql,values)=>{statements.push(sql);return c.query(sql,values);},release:()=>c.release()};}};
  const service=new SpiritService(spy,{loadModifiers:(...args)=>{loads++;return loadSpiritModifiers(...args);}});
  const writes=()=>statements.filter(sql=>/^\s*(INSERT|UPDATE|DELETE)/i.test(sql));
  const versions=async()=>(await pool.query("SELECT 'progress' AS t,xmin::text,ctid::text FROM character_spirit_progress WHERE character_id=$1 UNION ALL SELECT 'job',xmin::text,ctid::text FROM training_jobs WHERE character_id=$1 UNION ALL SELECT 'medal',xmin::text,ctid::text FROM medal_counters WHERE character_id=$1 ORDER BY 1",[id])).rows;
  await service.start(account,id,5);
  statements.length=0;
  const fresh=await service.status(account,id);
  assert.deepEqual(writes(),[]);assert.equal(loads,0);
  assert.equal(fresh.state.points,0);assert.equal(fresh.session.processed,0);
  assert.ok(fresh.session.nextMs>0&&fresh.session.nextMs<=60000);
  await elapse(pool,id,90);
  const first=await service.status(account,id);
  assert.equal(first.session.processed,1);assert.equal(loads,1);
  const before=await versions();
  statements.length=0;
  const second=await service.status(account,id);
  assert.deepEqual(writes(),[]);assert.equal(loads,1);
  assert.deepEqual(await versions(),before);
  const {nextMs:firstNext,...firstSession}=first.session,{nextMs:secondNext,...secondSession}=second.session;
  assert.ok(secondNext<=firstNext);
  // Awanse z tej minuty zwrócił już pierwszy odczyt.
  assert.deepEqual({...second,session:secondSession},{...first,session:{...firstSession,advances:[]}});
  // Przerwanie w tej samej minucie nadal zapisuje koniec sesji.
  assert.equal((await service.cancel(account,id)).status,'cancelled');
  assert.equal((await service.status(account,id)).session,null);
 }finally{await pool.end();}
});

test('points, advances and the training-hours medal match between minute polling and one settlement',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const minutes=30;
  const run=async everyMinute=>{
   const {account,id}=await hero(pool),service=new SpiritService(pool,{random:seeded()});
   // Medal „Cierpliwy” (100 h) wpada w trakcie sesji.
   await pool.query("INSERT INTO medal_counters(character_id,metric,value) VALUES($1,'train_hours',$2)",[id,100*60-10]);
   await service.start(account,id,minutes);
   for(let m=everyMinute?1:minutes;m<=minutes;m++){
    await elapse(pool,id,m*60+1);
    await service.status(account,id);
    // Drugi odczyt w tej samej minucie nie może zużyć losowania.
    if(everyMinute)await service.status(account,id);
   }
   const rows=async sql=>(await pool.query(sql,[id])).rows;
   return {
    progress:await rows('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1'),
    advances:await rows('SELECT level,bonus_id FROM character_spirit_advancements WHERE character_id=$1 ORDER BY level'),
    counter:await rows("SELECT value FROM medal_counters WHERE character_id=$1 AND metric='train_hours'"),
    medals:await rows('SELECT medal_id,tier FROM character_medals WHERE character_id=$1'),
    job:await rows("SELECT status,parameters->>'processed' AS processed FROM training_jobs WHERE character_id=$1")
   };
  };
  const polled=await run(true),once=await run(false);
  assert.deepEqual(polled,once);
  assert.ok(once.advances.length>0);
  // Sam stopień zależy od opublikowanych progów, a te we wspólnej bazie CI zmieniają inne testy.
  assert.equal(once.medals[0]?.medal_id,'cierpliwy');
  assert.deepEqual(once.job,[{status:'completed',processed:String(minutes)}]);
 }finally{await pool.end();}
});
