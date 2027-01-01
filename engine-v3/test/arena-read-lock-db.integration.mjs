// Odczyt areny (GET) nie blokuje postaci; blokadę bierze tylko losowanie przeciwników.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {arenaSelection} from '../src/battle/arena-selection.mjs';

const ids=view=>view.opponents.map(o=>o.id);

async function setup(pool){
 const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
 const make=async name=>{
  const account=await auth.register(name+'_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:name+' '+suffix,raceId:'saiyan'});
  return {id:hero.id,account:account.id};
 };
 // Kilkunastu przeciwników, żeby dwa niezależne losowania prawie na pewno dały różne listy.
 const heroes=[];
 for(let i=0;i<12;i++)heroes.push(await make('Lock'+i));
 return heroes;
}

// Trzyma wiersz postaci tak jak walka albo inna akcja zapisująca.
async function whileLocked(pool,id,run){
 const holder=await pool.connect();
 try{
  await holder.query('BEGIN');
  await holder.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[id]);
  return await run();
 }finally{await holder.query('ROLLBACK');holder.release();}
}
const lockWaiters=async pool=>(await pool.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'")).rows[0].n;
async function waitForLockWaiters(pool,n){
 for(let i=0;i<200;i++){if(await lockWaiters(pool)>=n)return;await sleep(25);}
 assert.fail('żądania nie stanęły na blokadzie postaci');
}
const withoutWaiting=promise=>Promise.race([promise,sleep(5000,null,{ref:false}).then(()=>assert.fail('odczyt czeka na zajętą postać'))]);

// Pula, która wykonuje `act` raz, przed albo po pierwszym zapytaniu pasującym do `pattern`.
function interleaved(pool,when,pattern,act){
 let pending=true;
 return {connect:async()=>{
  const c=await pool.connect();
  const query=async(sql,params)=>{
   const hit=pending&&pattern.test(sql);
   if(hit)pending=false;
   if(hit&&when==='before')await act();
   const result=await c.query(sql,params);
   if(hit&&when==='after')await act();
   return result;
  };
  return {query,release:()=>c.release()};
 }};
}

test('arena read takes no character lock, draws stay single',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const [a,b,d]=await setup(pool);
  const view=(who,options,via=pool)=>arenaSelection(via,who.account,who.id,options);
  const stored=async()=>(await pool.query('SELECT refreshes,opponents FROM arena_selections WHERE character_id=$1',[a.id])).rows;
  const receipts=async()=>(await pool.query('SELECT count(*)::int AS n FROM arena_refresh_receipts WHERE character_id=$1',[a.id])).rows[0].n;
  // Oba żądania czytają stan przed blokadą, czekają na nią i dopiero wtedy mogą losować.
  const together=async options=>{
   const both=await whileLocked(pool,a.id,async()=>{
    const both=Promise.all([view(a,options),view(a,options)]);
    both.catch(()=>{});
    await waitForLockWaiters(pool,2);
    return {both};
   });
   return both.both;
  };

  const first=await together();
  assert.deepEqual(ids(first[0]),ids(first[1]),'dwa pierwsze wejścia losują raz');
  assert.deepEqual((await stored()).map(r=>r.opponents),[ids(first[0])]);

  const operationId=randomUUID();
  const drawn=await together({refresh:true,operationId});
  assert.deepEqual(drawn.map(v=>v.refreshes),[1,1],'ta sama operacja kosztuje jedno losowanie');
  assert.deepEqual(ids(drawn[0]),ids(drawn[1]));
  assert.equal(await receipts(),1);

  await whileLocked(pool,a.id,async()=>{
   assert.deepEqual(ids(await withoutWaiting(view(a))),ids(drawn[0]),'odczyt');
   assert.equal((await withoutWaiting(view(a,{refresh:true,operationId}))).refreshes,1,'powtórka losowania');
  });

  // Losowanie zatwierdzone w trakcie powtórki tej samej operacji: odpowiedź ma już nową listę.
  const replayed=randomUUID();
  let winner;
  const late=await view(a,{refresh:true,operationId:replayed},interleaved(pool,'after',/FROM arena_selections/,async()=>{winner=await view(a,{refresh:true,operationId:replayed});}));
  assert.equal(late.refreshes,2);
  assert.deepEqual(ids(late),ids(winner));

  // Walka zapisana w trakcie odczytu: licznik walk i sława w odpowiedzi są z tej samej chwili (sprzed walki).
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const fight=()=>pool.query("WITH battle AS (INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) VALUES($1,$2,'pvp','draw',1,'{}'::jsonb) RETURNING id), fame AS (INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'fame',510) ON CONFLICT(character_id,metric) DO UPDATE SET value=EXCLUDED.value) INSERT INTO arena_matches(battle_id,character_id,opponent_id,operation_id,started_at,player_fame_delta,opponent_fame_delta) SELECT id,$1,$3,gen_random_uuid(),clock_timestamp(),10,0 FROM battle",[a.id,revision.id,d.id]);
  const during=await view(a,{},interleaved(pool,'after',/FROM arena_matches/,fight));
  assert.deepEqual([during.self.fame,during.fights],['500',0]);
  const next=await view(a);
  assert.deepEqual([next.self.fame,next.fights],['510',1]);

  // Postać usunięta w trakcie odczytu to not_found, a nie błąd serwera.
  await view(b);
  const removed=()=>pool.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now() WHERE id=$1',[b.id,b.account]);
  await assert.rejects(view(b,{},interleaved(pool,'before',/FROM arena_matches/,removed)),{message:'not_found'});
 }finally{await pool.end();}
});
