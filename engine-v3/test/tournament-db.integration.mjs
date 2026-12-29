import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';
import {tournamentView,tournamentBracketView,tournamentMatchView,tournamentHandler,tournamentResultView} from '../src/battle/tournament-http.mjs';
import {readDashboardMetrics} from '../src/character/dashboard-metrics.mjs';
test('tournament enrollment and championship rewards are atomic and replay-safe',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const a=await auth.register('tour_a_'+suffix,'test-password'),b=await auth.register('tour_b_'+suffix,'test-password');
  const hero=await chars.create(a.id,{name:'Tour '+suffix,raceId:'saiyan'});
  // Isolate this test's tournament from the actual daily schedule.
  const day='2099-01-02',clock=phase=>async()=>({day,phase});
  const balance=async currency=>(await pool.query('SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id=$2',[hero.id,currency])).rows[0].balance;
  await assert.rejects(enrollTournament(pool,b.id,hero.id,'1-20',{clock:clock('open')}),/not_found/);
  await assert.rejects(enrollTournament(pool,a.id,hero.id,'1-20',{clock:clock('before')}),/registration_closed/);
  await assert.rejects(enrollTournament(pool,a.id,hero.id,'21-50',{clock:clock('open')}),/tournament_level/);
  // Nowe wysokie kategorie istnieją, a postać poziomu 1 do nich nie wchodzi.
  for(const category of ['101-149','350-399','500+'])await assert.rejects(enrollTournament(pool,a.id,hero.id,category,{clock:clock('open')}),/tournament_level/);
  await assert.rejects(enrollTournament(pool,a.id,hero.id,'1-20',{clock:clock('open')}),/Insufficient funds/);
  await pool.query("UPDATE wallets SET balance=10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
  await pool.query("UPDATE character_stats SET value=100000 WHERE character_id=$1 AND stat_id IN ('strength','speed','endurance')",[hero.id]);
  const before=await tournamentView(pool,a.id,hero.id,{clock:clock('open')});
  const quote=before.categories.find(x=>x.category==='1-20');assert.equal(quote.fee,'10000');assert.equal(quote.goldReward,'50000');
  await assert.rejects(enrollTournament(pool,a.id,hero.id,'1-20',{clock:clock('open'),expectedRevisionId:randomUUID()}),/tournament_revision_conflict/);
  assert.equal(await balance('gold'),'10000');
  const enroll=()=>enrollTournament(pool,a.id,hero.id,'1-20',{clock:clock('open'),expectedRevisionId:quote.revisionId});
  const entries=await Promise.all([enroll(),enroll()]);
  assert.equal(entries[0].tournamentId,entries[1].tournamentId);
  assert.equal(entries.filter(x=>x.replayed).length,1);
  assert.equal(await balance('gold'),'0');
  await assert.rejects(settleTournament(pool,day,'1-20',{clock:clock('open')}),/tournament_not_closed/);
  // Verify the pinned snapshot rather than current stats is used.
  await pool.query("UPDATE character_stats SET value=1 WHERE character_id=$1 AND stat_id IN ('strength','speed','endurance')",[hero.id]);
  await pool.query("INSERT INTO character_streaks(character_id,checked_day,days) VALUES($1,(now() AT TIME ZONE 'Europe/Warsaw')::date,30)",[hero.id]);
  const settle=()=>settleTournament(pool,day,'1-20',{clock:clock('closed'),random:()=>.5});
  const results=await Promise.all([settle(),settle()]);
  assert.equal(results.filter(x=>x.replayed).length,1);
  assert.deepEqual(results[0].result,results[1].result);
  assert.equal(results[0].result.start.length,32);
  assert.deepEqual(results[0].result.rounds.map(r=>r.length),[16,8,4,2,1]);
  assert.equal(results[0].result.winner.id,hero.id);
  assert.equal(await balance('gold'),'50000');
  assert.equal(await balance('dragon_coin'),'6');
  assert.equal((await readDashboardMetrics(pool,hero.id)).tournaments,'1');
  assert.equal((await pool.query("SELECT sum(quantity)::text AS n FROM inventory_items WHERE character_id=$1 AND definition_id='turniej-skrzynka-mala'",[hero.id])).rows[0].n,'1');
  const view=await tournamentView(pool,a.id,hero.id,{clock:clock('closed')});
  const category=view.categories.find(x=>x.category==='1-20');
  assert.equal(category.entrants.length,1);assert.equal(category.revisionId,quote.revisionId);assert.equal(category.goldReward,'50000');
  assert.equal(category.canEnroll,false);
  assert.equal(view.enrollment,'1-20');
  assert.equal(view.history.find(x=>x.id===entries[0].tournamentId).winner.id,hero.id);
  assert.ok(results[0].result.rounds.flat().every(m=>m.start&&m.log.every(t=>t.vitals)));
  // Lista niesie tylko rozstrzygnięcie i zwycięzcę; drabinka i log walki idą osobno.
  const {result:full}=results[0],tournamentId=entries[0].tournamentId;
  assert.equal(category.finished,true);assert.deepEqual(category.winner,full.winner);
  for(const heavy of ['result','reward','avatars'])assert.equal(heavy in category,false,heavy);
  assert.ok(view.categories.filter(x=>x.category!=='1-20').every(x=>x.finished===false&&x.winner===null));
  const bracket=await tournamentBracketView(pool,a.id,hero.id,'1-20',{clock:clock('closed')});
  assert.deepEqual(bracket.result,{start:full.start,winner:full.winner,rounds:full.rounds.map(matches=>matches.map(({start,log,...match})=>match))});
  assert.deepEqual([bracket.id,bracket.reward],[tournamentId,{gold:'50000',premium:'6',chest:bracket.reward.chest}]);
  assert.equal((await tournamentBracketView(pool,a.id,hero.id,'21-50',{clock:clock('closed')})).result,null);
  const final=await tournamentMatchView(pool,a.id,hero.id,tournamentId,4,0,{clock:clock('closed')});
  assert.deepEqual(final.match,full.rounds[4][0]);
  await assert.rejects(tournamentMatchView(pool,a.id,hero.id,tournamentId,4,1,{clock:clock('closed')}),/not_found/);
  await assert.rejects(tournamentMatchView(pool,a.id,hero.id,tournamentId,5,0,{clock:clock('closed')}),/not_found/);
  // Po północy otwarta strona nadal dociąga walkę z wczoraj; starsze tylko przez historię uczestnika.
  const on=day=>async()=>({day,phase:'before'});
  assert.ok((await tournamentMatchView(pool,a.id,hero.id,tournamentId,0,0,{clock:on('2099-01-03')})).match.log);
  await assert.rejects(tournamentMatchView(pool,a.id,hero.id,tournamentId,0,0,{clock:on('2099-01-04')}),/not_found/);
  await assert.rejects(tournamentBracketView(pool,b.id,hero.id,'1-20',{clock:clock('closed')}),/not_found/);
  await assert.rejects(tournamentMatchView(pool,b.id,hero.id,tournamentId,0,0,{clock:clock('closed')}),/not_found/);
  const past=await tournamentResultView(pool,a.id,hero.id,entries[0].tournamentId);
  assert.deepEqual([past.day,past.category,past.result,past.reward],[day,'1-20',full,bracket.reward]);
  const outsider=await chars.create(b.id,{name:'Obcy '+suffix,raceId:'saiyan'});
  await assert.rejects(tournamentResultView(pool,b.id,outsider.id,entries[0].tournamentId),/not_found/);
  await assert.rejects(tournamentResultView(pool,b.id,hero.id,entries[0].tournamentId),/not_found/);
  const own=tournamentHandler({authenticate:async()=>a},pool),token={authorization:'Bearer '+'a'.repeat(43)};
  assert.equal((await own({method:'GET',headers:token},'/api/v1/characters/'+hero.id+'/tournament/results/'+entries[0].tournamentId)).status,200);
  const handler=tournamentHandler({authenticate:async()=>b},pool);
  const path='/api/v1/characters/'+hero.id+'/tournament';
  assert.equal((await handler({method:'GET',headers:{}},path)).status,401);
  assert.equal((await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},path)).status,404);
  // Parametry zapytania: drabinka dnia i pojedyncza walka; złe wartości to 400, nie 500.
  const get=query=>own({method:'GET',headers:token,url:path+query},path);
  assert.equal((await get('?category=1-20')).status,200);
  assert.equal((await get('?category=500%2B')).status,200);
  assert.equal((await get('?category=1-19')).status,400);
  assert.equal((await get('?tournament=x&round=0&match=0')).status,400);
  assert.equal((await get('?tournament='+tournamentId+'&round=-1&match=0')).status,400);
  assert.equal((await get('?tournament='+tournamentId+'&round=0')).status,400);
 }finally{await pool.end();}
});
