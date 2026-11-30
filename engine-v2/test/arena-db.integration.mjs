import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {arenaSelection} from '../src/battle/arena-selection.mjs';
import {fightArena} from '../src/battle/arena-service.mjs';
import {arenaAdmission} from '../src/battle/arena-admission.mjs';
import {arenaFameChange,settleArenaFame} from '../src/battle/arena-fame.mjs';
import {readDashboardMetrics} from '../src/character/dashboard-metrics.mjs';
test('legacy arena fame transfer',()=>{
 assert.deepEqual(arenaFameChange(500n,400n,'win',3n),{player:13n,opponent:-10n});
 assert.deepEqual(arenaFameChange(701n,500n,'win'),{player:-20n,opponent:20n});
 assert.deepEqual(arenaFameChange(500n,500n,'loss',3n),{player:-10n,opponent:10n});
 assert.deepEqual(arenaFameChange(500n,500n,'draw',3n),{player:0n,opponent:0n});
 assert.deepEqual(arenaFameChange(701n,500n,'win',0n,{fameBand:50,fameTransfer:3}),{player:-12n,opponent:12n});
});
test('arena selection, match authorization, replay and limits',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const accounts=await Promise.all(['a','b','c'].map(x=>auth.register('arena_'+x+'_'+suffix,'test-password')));
  const [a,b,d]=await Promise.all(accounts.map((p,i)=>chars.create(p.id,{name:'Arena '+suffix+' '+i,raceId:'saiyan'})));
  await assert.rejects(arenaSelection(pool,accounts[1].id,a.id),/not_found/);
  const selection=await arenaSelection(pool,accounts[0].id,a.id);
  assert.equal(selection.refreshes,0);assert.equal(selection.self.fame,'500');
  assert.ok(selection.opponents.length<=7);assert.ok(selection.opponents.every(o=>o.id!==a.id));
  assert.deepEqual((await arenaSelection(pool,accounts[0].id,a.id)).opponents.map(o=>o.id),selection.opponents.map(o=>o.id));
  const operationId=randomUUID(),draw=()=>arenaSelection(pool,accounts[0].id,a.id,{refresh:true,operationId});
  const draws=await Promise.all([draw(),draw()]);
  assert.equal(draws[0].refreshes,1);assert.equal(draws[1].refreshes,1);
  assert.deepEqual(draws[0].opponents.map(o=>o.id),draws[1].opponents.map(o=>o.id));
  assert.equal((await arenaSelection(pool,accounts[0].id,a.id,{refresh:true,operationId:randomUUID()})).refreshes,2);
  assert.equal((await draw()).refreshes,2);
  await assert.rejects(arenaSelection(pool,accounts[0].id,a.id,{refresh:true}),/arena_refresh_limit/);
  await pool.query('UPDATE arena_selections SET opponents=$2::uuid[] WHERE character_id=$1 AND day=$3',[a.id,[b.id],selection.day]);
  const input={opponentId:b.id,operationId:randomUUID()};
  await assert.rejects(fightArena(pool,accounts[1].id,a.id,input),/not_found/);
  await assert.rejects(fightArena(pool,accounts[0].id,a.id,{...input,opponentId:d.id}),/arena_opponent_not_selected/);
  const results=await Promise.all([fightArena(pool,accounts[0].id,a.id,input),fightArena(pool,accounts[0].id,a.id,input)]);
  assert.equal(results[0].battleId,results[1].battleId);assert.equal(results.filter(x=>x.replayed).length,1);
  assert.equal((await readDashboardMetrics(pool,a.id)).fame,(500n+BigInt(results[0].fame.player)).toString());
  assert.equal((await readDashboardMetrics(pool,b.id)).fame,(500n+BigInt(results[0].fame.opponent)).toString());
  await assert.rejects(fightArena(pool,accounts[0].id,a.id,{...input,operationId:randomUUID()}),/arena_opponent_cooldown/);
  await assert.rejects(fightArena(pool,accounts[0].id,a.id,{...input,opponentId:d.id}),/operation_conflict/);
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   const settled=await settleArenaFame(client,{characterId:a.id,enemyCharacterId:b.id,battleId:results[0].battleId,outcome:results[0].outcome});
   assert.deepEqual(settled,results[0].fame);
   await assert.rejects(settleArenaFame(client,{characterId:a.id,enemyCharacterId:d.id,battleId:results[0].battleId,outcome:results[0].outcome}),/operation_conflict/);
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  assert.equal((await readDashboardMetrics(pool,a.id)).fame,(500n+BigInt(results[0].fame.player)).toString());
  const after=await arenaSelection(pool,accounts[0].id,a.id);
  assert.equal(after.fights,1);assert.ok(after.opponents[0].cooldown_seconds>0);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query("WITH battles AS (INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) SELECT $1,$2,'pvp','draw',1,'{}'::jsonb FROM generate_series(1,9) RETURNING id) INSERT INTO arena_matches(battle_id,character_id,opponent_id,operation_id,started_at,player_fame_delta,opponent_fame_delta) SELECT id,$1,$3,gen_random_uuid(),clock_timestamp(),0,0 FROM battles",[a.id,revision.id,d.id]);
  await assert.rejects(arenaAdmission(pool,a.id,b.id,randomUUID()),/arena_daily_limit/);
  assert.equal((await arenaSelection(pool,accounts[0].id,a.id)).fights,10);
 }finally{await pool.end();}
});
