import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {addMedalProgress,resetMedalCache} from '../src/character/medals.mjs';
import {characterInbox} from '../src/character/mail.mjs';
import {defaultMedals} from '../src/character/medal-rules.mjs';

// Medal „kills” z progami 2,3,4,5,6, żeby test przechodził stopnie pojedynczymi przyrostami.
const medal=(id,required=[2,3,4,5,6])=>{const base=defaultMedals.find(m=>m.id==='pogromca-potworow');return {...base,id,name:id,tiers:base.tiers.map((t,i)=>({...t,required:required[i]}))};};
async function publish(pool,medals){
 const c=await pool.connect();
 try{
  await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');
  await c.query("UPDATE content_definitions d SET data=$1::jsonb FROM content_revisions r WHERE r.id=d.revision_id AND r.status='published' AND d.kind='combat_rules' AND d.definition_id='medals'",[JSON.stringify({medals})]);
  await c.query('COMMIT');
 }finally{c.release();}
 resetMedalCache();
}
async function hero(pool){
 const account=await new AuthService(pool).register('mp_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Mp '+randomUUID().slice(0,8),raceId:'saiyan'});
 return {account:account.id,id};
}
const tiers=async(c,id)=>Object.fromEntries((await c.query('SELECT medal_id,tier FROM character_medals WHERE character_id=$1',[id])).rows.map(r=>[r.medal_id,r.tier]));
const reports=async(pool,{account,id})=>Number((await characterInbox(pool,account,id,1,'report')).total);
// xmax rośnie, gdy INSERT ... ON CONFLICT DO UPDATE zablokuje wiersz, także bez zmiany stopnia.
const rowVersion=async(pool,id)=>(await pool.query('SELECT xmin::text,xmax::text,ctid::text,earned_at FROM character_medals WHERE character_id=$1 ORDER BY medal_id',[id])).rows;
async function inTransaction(pool,end,work){
 const c=await pool.connect();
 try{await c.query('BEGIN');await work(c);await c.query(end);}finally{c.release();}
}

test('an increment that changes no tier sends one statement and leaves the medal row alone',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await publish(pool,[medal('a'),medal('b')]);
  const h=await hero(pool),statements=[];
  const spy={query:(sql,values)=>{statements.push(sql);return pool.query(sql,values);}};
  await addMedalProgress(pool,h.id,'kills',2);
  assert.deepEqual(await tiers(pool,h.id),{a:1,b:1});
  await addMedalProgress(pool,h.id,'kills',100);
  const before=await rowVersion(pool,h.id);
  await addMedalProgress(spy,h.id,'kills');
  assert.equal(statements.length,1,statements.join('\n'));
  assert.deepEqual(await rowVersion(pool,h.id),before);
  assert.equal(await reports(pool,h),4);
 }finally{await pool.end();}
});

test('a medal added or made easier after the threshold was passed is earned on the next increment',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await publish(pool,[medal('a'),medal('hard',[100,200,300,400,500])]);
  const h=await hero(pool);
  await addMedalProgress(pool,h.id,'kills',3);
  assert.deepEqual(await tiers(pool,h.id),{a:2});
  await publish(pool,[medal('a'),medal('hard'),medal('new')]);
  await addMedalProgress(pool,h.id,'kills');
  assert.deepEqual(await tiers(pool,h.id),{a:3,hard:3,new:3});
  assert.equal(await reports(pool,h),4);
 }finally{await pool.end();}
});

test('a rolled back award is granted again, and a second increment in one transaction adds nothing',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await publish(pool,[medal('a')]);
  const h=await hero(pool);
  await inTransaction(pool,'ROLLBACK',c=>addMedalProgress(c,h.id,'kills',2));
  assert.deepEqual(await tiers(pool,h.id),{});assert.equal(await reports(pool,h),0);
  await inTransaction(pool,'COMMIT',async c=>{
   await addMedalProgress(c,h.id,'kills',2);await addMedalProgress(c,h.id,'kills');await addMedalProgress(c,h.id,'kills',0);
  });
  assert.deepEqual(await tiers(pool,h.id),{a:2});assert.equal(await reports(pool,h),2);
  await inTransaction(pool,'ROLLBACK',c=>addMedalProgress(c,h.id,'kills'));
  assert.deepEqual(await tiers(pool,h.id),{a:2});
  await addMedalProgress(pool,h.id,'kills');
  assert.deepEqual(await tiers(pool,h.id),{a:3});assert.equal(await reports(pool,h),3);
 }finally{await pool.end();}
});

test('concurrent increments across a threshold award each tier once',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await publish(pool,[medal('a',[2,30,40,50,60])]);
  const h=await hero(pool);
  await Promise.all(Array.from({length:40},()=>inTransaction(pool,'COMMIT',c=>addMedalProgress(c,h.id,'kills'))));
  assert.deepEqual(await tiers(pool,h.id),{a:3});assert.equal(await reports(pool,h),3);
 }finally{await pool.end();}
});

// 'constructor' przechodzi walidację id, a bez własnego wiersza w character_medals trafia w prototyp obiektu.
test('a medal id shared with an object prototype key is skipped below the first tier and earned at it',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await publish(pool,[medal('a'),medal('constructor',[4,5,6,7,8])]);
  const h=await hero(pool);
  await addMedalProgress(pool,h.id,'kills',2);
  await addMedalProgress(pool,h.id,'kills');
  assert.deepEqual(await tiers(pool,h.id),{a:2});
  await addMedalProgress(pool,h.id,'kills');
  assert.deepEqual(await tiers(pool,h.id),{a:3,constructor:1});
 }finally{await pool.end();}
});
