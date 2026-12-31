import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {renameCharacter,renameStep} from '../src/character/rename.mjs';

test('renaming a character finds its chat messages through the author index',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36);
  const account=await new AuthService(pool).register('idx_'+suffix,'test-password');
  const hero=await new CharacterService(pool).create(account.id,{name:'Idx '+suffix,raceId:'saiyan'});
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'zeni',$2) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=EXCLUDED.balance",[hero.id,renameStep]);
  let chat;
  const spy={connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(text,values)=>{if(String(text).startsWith('UPDATE chat_messages'))chat={text,values};return c.query(text,values);}};}};
  await renameCharacter(spy,account.id,hero.id,{name:'Nowy '+suffix,expectedCost:renameStep});
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   // Prawie pustą tabelę planista czytałby w całości; bez skanu sekwencyjnego widać, czy indeks pasuje do zapytania.
   await c.query('SET LOCAL enable_seqscan=off');
   const plan=(await c.query('EXPLAIN '+chat.text,chat.values)).rows.map(r=>r['QUERY PLAN']).join('\n');
   assert.match(plan,/chat_messages_character_idx[^\n]*\n\s*Index Cond: \(character_id = /,plan);
  }finally{await c.query('ROLLBACK');c.release();}
 }finally{await pool.end();}
});
