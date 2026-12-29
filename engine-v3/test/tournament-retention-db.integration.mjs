import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';
import {tournamentView,tournamentResultView} from '../src/battle/tournament-http.mjs';
import {startTournamentWorker} from '../src/battle/tournament-worker.mjs';
import {pruneTournaments} from '../src/db/tournament-retention.mjs';
import {tournamentClock} from '../src/battle/tournament-rules.mjs';
test('fight logs and entrant snapshots are deleted after 7 days; winner and bracket stay',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const account=await auth.register('tour_old_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Old '+suffix,raceId:'saiyan'});
  const on=(day,phase='closed')=>async()=>({day,phase});
  const enroll=async day=>{
   await pool.query("UPDATE wallets SET balance=10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
   return (await enrollTournament(pool,account.id,hero.id,'1-20',{clock:on(day,'open')})).tournamentId;
  };
  const settled=async day=>{
   const id=await enroll(day);
   const {result}=await settleTournament(pool,day,'1-20',{clock:on(day),random:()=>.5});
   return {id,result};
  };
  const stored=async id=>({
   ...(await pool.query('SELECT result,winner,pruned_at FROM tournaments WHERE id=$1',[id])).rows[0],
   participants:(await pool.query('SELECT participant FROM tournament_entrants WHERE tournament_id=$1',[id])).rows.map(r=>r.participant)
  });
  const old=await settled('2001-03-01'),edge=await settled('2001-03-02');
  const unsettled=await enroll('2001-02-01');
  // Rozliczony przez starą wersję serwera po migracji 230: bez kolumny winner.
  await pool.query('UPDATE tournaments SET winner=NULL WHERE id=$1',[old.id]);
  const edgeBefore=await stored(edge.id),unsettledBefore=await stored(unsettled);
  // 9 marca minus 7 dni to 2 marca: ten dzień jeszcze zostaje, 1 marca już nie.
  assert.equal(await pruneTournaments(pool,{clock:on('2001-03-09')}),1);
  const pruned=await stored(old.id);
  assert.deepEqual(pruned.result,{start:old.result.start,winner:old.result.winner,rounds:old.result.rounds.map(r=>r.map(({log,...match})=>match))});
  assert.deepEqual(pruned.winner,old.result.winner);
  assert.deepEqual(pruned.participants,[{}]);
  assert.deepEqual(await stored(edge.id),edgeBefore);
  assert.deepEqual(await stored(unsettled),unsettledBefore);
  // Historia gracza nadal pokazuje drabinkę i zwycięzcę.
  const past=await tournamentResultView(pool,account.id,hero.id,old.id);
  assert.deepEqual([past.result,past.result.rounds.length],[pruned.result,5]);
  const view=await tournamentView(pool,account.id,hero.id,{clock:on('2001-03-09')});
  assert.deepEqual(view.history.find(x=>x.id===old.id).winner,old.result.winner);
  // Ponowny przebieg niczego nie rusza.
  assert.equal(await pruneTournaments(pool,{clock:on('2001-03-09')}),0);
  assert.deepEqual(await stored(old.id),pruned);
  // Następnego dnia przychodzi kolej na 2 marca.
  assert.equal(await pruneTournaments(pool,{clock:on('2001-03-10')}),1);
  assert.deepEqual((await stored(edge.id)).participants,[{}]);
  // Worker sam czyści: nierozliczony najpierw rozlicza (potrzebuje zapisu uczestnika), potem kasuje.
  const stop=startTournamentWorker(pool,{onError:error=>assert.fail(error)});await stop();
  const late=await stored(unsettled);
  assert.ok(late.pruned_at&&late.winner);
  assert.equal(late.result.rounds.flat().some(m=>'log' in m),false);
  assert.deepEqual(late.participants,[{}]);
  // Bez wstrzykniętego zegara granica liczy się od dzisiejszej daty w Polsce.
  const warsaw=(await pool.query("SELECT (now() AT TIME ZONE 'Europe/Warsaw')::date::text AS day")).rows[0].day;
  assert.equal((await tournamentClock(pool)).day,warsaw);
  const recent=await settled('2001-04-01'),older=await settled('2001-04-02');
  await pool.query('UPDATE tournaments SET day=$2::date-8 WHERE id=$1',[recent.id,warsaw]);
  await pool.query('UPDATE tournaments SET day=$2::date-7 WHERE id=$1',[older.id,warsaw]);
  assert.equal(await pruneTournaments(pool),1);
  assert.ok((await stored(recent.id)).pruned_at);
  assert.equal((await stored(older.id)).pruned_at,null);
 }finally{await pool.end();}
});
