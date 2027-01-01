import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {sendPlayerMail} from '../src/character/mail.mjs';

test('the mail send limit finds the sender\'s letters through the sender index',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),characters=new CharacterService(pool);
  const hero=async name=>{const account=await auth.register(name+suffix,'test-password');return {account,...await characters.create(account.id,{name:name+' '+suffix,raceId:'saiyan'})};};
  const from=await hero('Ms'),to=await hero('Mr');
  let limit;
  const spy={connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(text,values)=>{if(String(text).includes('count(DISTINCT m.created_at)'))limit={text,values};return c.query(text,values);}};}};
  await sendPlayerMail(spy,from.account.id,from.id,{recipientId:to.id,subject:'Cześć',body:'Test'});
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   // Prawie pustą tabelę planista czytałby w całości; bez skanu sekwencyjnego widać, czy indeks pasuje do zapytania.
   await c.query('SET LOCAL enable_seqscan=off');
   const plan=(await c.query('EXPLAIN '+limit.text,limit.values)).rows.map(r=>r['QUERY PLAN']).join('\n');
   assert.match(plan,/character_mail_sender_idx[^\n]*\n\s*Index Cond: \(\(sender_id = [^\n]*created_at > /,plan);
  }finally{await c.query('ROLLBACK');c.release();}
 }finally{await pool.end();}
});
