import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {getGmHistory} from '../src/character/gm-stats.mjs';

test('GM history reads one character\'s entries newest first through the target index',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36);
  const account=await new AuthService(pool).register('gmh_'+suffix,'test-password');
  const hero=await new CharacterService(pool).create(account.id,{name:'Gmh '+suffix,raceId:'saiyan'});
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[account.id]);
  await pool.query("INSERT INTO admin_audit(actor_id,action,target_id,created_at) VALUES($1,'character.wallet.set',$2,now()-interval '1 hour'),($1,'character.stat.set',$2,now())",[account.id,hero.id]);
  let history;
  const spy={connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(text,values)=>{if(String(text).includes('FROM admin_audit'))history={text,values};return c.query(text,values);}};}};
  const result=await getGmHistory(spy,account.id,hero.id);
  assert.deepEqual(result.history.map(r=>r.action),['character.stat.set','character.wallet.set']);
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   // Bez skanu sekwencyjnego i sortowania widać, czy indeks podaje wpisy postaci od razu w kolejności zapytania.
   await c.query('SET LOCAL enable_seqscan=off');
   await c.query('SET LOCAL enable_sort=off');
   const plan=(await c.query('EXPLAIN '+history.text,history.values)).rows.map(r=>r['QUERY PLAN']).join('\n');
   assert.match(plan,/admin_audit_target_idx[^\n]*\n\s*Index Cond: \(target_id = /,plan);
   assert.doesNotMatch(plan,/Sort/,plan);
  }finally{await c.query('ROLLBACK');c.release();}
 }finally{await pool.end();}
});
