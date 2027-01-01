// T-074: blokady zapisu na turniej. Każdy test trzyma jedną transakcję tuż przed COMMIT i sprawdza, kto na nią czeka.
import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {enrollTournament} from '../src/battle/tournament-enrollment.mjs';
import {settleTournament} from '../src/battle/tournament-settlement.mjs';

const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:10});
after(()=>pool.end());
const auth=new AuthService(pool),chars=new CharacterService(pool);
const on=(day,phase)=>async()=>({day,phase});
const enroll=(db,hero,day,category)=>enrollTournament(db,hero.accountId,hero.id,category,{clock:on(day,'open')});
const settle=(db,day,category)=>settleTournament(db,day,category,{clock:on(day,'closed'),random:()=>.5});

async function player(level,gold=10000){
 const suffix=randomUUID().slice(0,8),account=await auth.register('lock_'+suffix,'test-password');
 const hero=await chars.create(account.id,{name:'Lock '+suffix,raceId:'saiyan'});
 await pool.query('UPDATE characters SET level=$2 WHERE id=$1',[hero.id,level]);
 await pool.query("UPDATE wallets SET balance=$2 WHERE character_id=$1 AND currency_id='gold'",[hero.id,gold]);
 return {id:hero.id,accountId:account.id};
}
const gold=async hero=>(await pool.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id])).rows[0].balance;

// Pula, której transakcja staje przed COMMIT i trzyma wszystkie blokady do release().
function held(){
 let reached,release;
 const atCommit=new Promise(resolve=>{reached=resolve;}),gate=new Promise(resolve=>{release=resolve;});
 const db={connect:async()=>{
  const c=await pool.connect();
  return {release:()=>c.release(),query:async(sql,params)=>{
   if(sql==='COMMIT'){reached();await gate;}
   return c.query(sql,params);
  }};
 }};
 return {db,release,
  // Operacja, która padła przed COMMIT, ma zgłosić swój błąd zamiast zawiesić test.
  reached:operation=>Promise.race([atCommit,operation.then(()=>{throw Error('finished without reaching COMMIT');})])};
}
function track(promise){
 const state={settled:false};
 promise.then(()=>{state.settled=true;},()=>{state.settled=true;});
 return state;
}
// Czeka, aż baza pokaże sesję stojącą na blokadzie; operacja, która przeszła bez czekania, to błąd.
async function assertWaits(promise,what,sessions=1){
 const state=track(promise);
 for(let i=0;i<300;i++){
  assert.equal(state.settled,false,what+' nie czekało na blokadę');
  const {rows:[row]}=await pool.query('SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname=current_database() AND cardinality(pg_blocking_pids(pid))>0');
  if(row.n>=sessions)return;
  await sleep(10);
 }
 assert.fail(what+': baza nie pokazała czekającej sesji');
}
async function assertPasses(promise,what){
 const state=track(promise);
 for(let i=0;i<300&&!state.settled;i++)await sleep(10);
 assert.equal(state.settled,true,what+' czekało na zapis w innej kategorii');
 return promise;
}

test('an open enrollment blocks its own category and character, not other categories',async()=>{
 const day='2098-03-01',[first,sameCategory,otherCategory]=await Promise.all([player(1),player(1),player(30)]);
 const hold=held(),open=enroll(hold.db,first,day,'1-20');
 await hold.reached(open);
 let waiting,twice;
 try{
  const other=await assertPasses(enroll(pool,otherCategory,day,'21-50'),'zapis do 21-50');
  assert.equal(other.replayed,false);
  waiting=enroll(pool,sameCategory,day,'1-20');
  await assertWaits(waiting,'drugi zapis do 1-20');
  twice=enroll(pool,first,day,'1-20');
  await assertWaits(twice,'drugi zapis tej samej postaci',2);
 }finally{hold.release();}
 assert.equal((await open).replayed,false);
 assert.equal((await waiting).tournamentId,(await open).tournamentId);
 assert.equal((await twice).replayed,true);
 assert.equal(await gold(first),'0');
});

test('parallel enrollments keep the 32 place limit and charge only those admitted',async()=>{
 const day='2098-03-02';
 const rich=[];for(let i=0;i<36;i++)rich.push(await player(1));
 // Biedni tworzą wiersz turnieju i wycofują go w tym samym czasie, co inni na niego czekają.
 const poor=[];for(let i=0;i<4;i++)poor.push(await player(1,0));
 const other=[];for(let i=0;i<6;i++)other.push(await player(30));
 const outcome=async(hero,category)=>enroll(pool,hero,day,category).then(()=>'ok',e=>e.message);
 const [full,broke,elsewhere]=await Promise.all([
  Promise.all(rich.map(h=>outcome(h,'1-20'))),
  Promise.all(poor.map(h=>outcome(h,'1-20'))),
  Promise.all(other.map(h=>outcome(h,'21-50')))
 ]);
 assert.equal(full.filter(x=>x==='ok').length,32);
 assert.equal(full.filter(x=>x==='tournament_full').length,4);
 assert.ok(broke.every(x=>x==='Insufficient funds'||x==='tournament_full'),broke.join());
 assert.deepEqual(elsewhere,Array(6).fill('ok'));
 const {rows}=await pool.query('SELECT t.category,count(*)::int AS n FROM tournament_entrants e JOIN tournaments t ON t.id=e.tournament_id WHERE t.day=$1 GROUP BY t.category ORDER BY t.category',[day]);
 assert.deepEqual(rows,[{category:'1-20',n:32},{category:'21-50',n:6}]);
 assert.deepEqual(await Promise.all(rich.map(gold)),full.map(x=>x==='ok'?'0':'10000'));
 assert.deepEqual(await Promise.all(poor.map(gold)),Array(4).fill('0'));
});

test('settlement waits for an uncommitted enrollment and enrollment waits for settlement',async()=>{
 const day='2098-03-03',[first,late]=await Promise.all([player(1),player(30)]);
 // Wiersz turnieju jeszcze niezatwierdzony: rozliczenie go nie widzi, więc chroni tylko blokada dnia.
 const hold=held(),open=enroll(hold.db,first,day,'1-20');
 await hold.reached(open);
 let settled;
 try{
  settled=settle(pool,day,'1-20');
  await assertWaits(settled,'rozliczenie 1-20');
 }finally{hold.release();}
 const {tournamentId}=await open;
 assert.equal((await settled).tournamentId,tournamentId);
 assert.ok((await settled).result.start.some(p=>p.id===first.id));

 const settling=held(),empty=settle(settling.db,day,'21-50');
 await settling.reached(empty);
 let entry;
 try{
  entry=enroll(pool,late,day,'21-50');
  await assertWaits(entry,'zapis w trakcie rozliczenia');
 }finally{settling.release();}
 assert.deepEqual(await empty,{result:null});
 assert.equal((await entry).replayed,false);
});

test('yesterday settlement and its winner enrolling today do not deadlock',async()=>{
 const yesterday='2098-03-04',today='2098-03-05',hero=await player(1,20000);
 await pool.query("UPDATE character_stats SET value=100000 WHERE character_id=$1 AND stat_id IN ('strength','speed','endurance')",[hero.id]);
 await enroll(pool,hero,yesterday,'1-20');
 const settling=held(),won=settle(settling.db,yesterday,'1-20');
 await settling.reached(won);
 let entry;
 try{
  entry=enroll(pool,hero,today,'1-20');
  await assertWaits(entry,'zapis zwycięzcy');
 }finally{settling.release();}
 assert.equal((await won).result.winner.id,hero.id);
 assert.equal((await entry).replayed,false);

 const entering=held(),next='2098-03-06';
 await pool.query("UPDATE wallets SET balance=balance+10000 WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
 const open=enroll(entering.db,hero,next,'1-20');
 await entering.reached(open);
 let second;
 try{
  second=settle(pool,today,'1-20');
  await assertWaits(second,'rozliczenie z zapisującym się zwycięzcą');
 }finally{entering.release();}
 assert.equal((await open).replayed,false);
 assert.equal((await second).result.winner.id,hero.id);
});
