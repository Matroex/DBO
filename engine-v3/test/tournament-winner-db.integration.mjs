import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';
import {tournamentView} from '../src/battle/tournament-http.mjs';
test('the winner stays in today and history without the fight result, also for rows settled before the column',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const account=await auth.register('tour_win_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Win '+suffix,raceId:'saiyan'});
  await pool.query("UPDATE wallets SET balance=10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
  const day='2099-04-04',clock=phase=>async()=>({day,phase});
  const {tournamentId}=await enrollTournament(pool,account.id,hero.id,'1-20',{clock:clock('open')});
  const {result}=await settleTournament(pool,day,'1-20',{clock:clock('closed'),random:()=>.5});
  const winners=async()=>{
   const view=await tournamentView(pool,account.id,hero.id,{clock:clock('closed')});
   return [view.categories.find(x=>x.category==='1-20').winner,view.history.find(x=>x.id===tournamentId).winner];
  };
  const expected=[result.winner,result.winner];
  assert.deepEqual(await winners(),expected);
  // Settlement itself stores the winner: it must survive without the result, before any backfill.
  await pool.query("UPDATE tournaments SET result='{}'::jsonb WHERE id=$1",[tournamentId]);
  assert.deepEqual(await winners(),expected);
  await pool.query('UPDATE tournaments SET result=$2::jsonb WHERE id=$1',[tournamentId,JSON.stringify(result)]);
  // A row settled by the previous server version: result only. The migration fills it in.
  await pool.query('UPDATE tournaments SET winner=NULL WHERE id=$1',[tournamentId]);
  assert.deepEqual(await winners(),expected);
  await pool.query(await readFile(new URL('../migrations/230_tournament_winner.sql',import.meta.url),'utf8'));
  // Fight logs can be dropped later; the winner must not depend on them.
  await pool.query("UPDATE tournaments SET result='{}'::jsonb WHERE id=$1",[tournamentId]);
  assert.deepEqual(await winners(),expected);
 }finally{await pool.end();}
});
