import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {rankingHandler,rankingTtlMs,rankingCacheLimit} from '../src/character/ranking-http.mjs';

test('ranking answers are shared per category, search and page, expire, stay bounded and never keep a failure',async t=>{
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let now=1_000_000,reads=0,failNextRead=false,holdNextRead=false,held=null,onHeld=null;
 t.mock.method(performance,'now',()=>now);
 // Każdy odczyt rankingu bierze jedno połączenie.
 const pool={connect:async()=>{
  reads++;
  if(failNextRead){failNextRead=false;throw Error('read_failed');}
  if(holdNextRead){
   holdNextRead=false;
   return new Promise((_,reject)=>{held={reject};onHeld();});
  }
  return db.connect();
 }};
 const handler=rankingHandler({authenticate:async token=>({id:token})},pool);
 const ask=async(input={},who='a')=>{
  const req=Readable.from([Buffer.from(JSON.stringify(input))]);req.method='POST';
  req.headers={authorization:'Bearer '+who.repeat(43),'content-type':'application/json'};
  return handler(req,'/api/v1/community/ranking');
 };
 const add=async name=>{
  const {rows:[a]}=await db.query("INSERT INTO accounts(login,password_hash) VALUES($1,'x') RETURNING id",['rank_'+randomUUID()]);
  return (await db.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[a.id,name])).rows[0].id;
 };
 const names=async input=>(await ask(input)).body.rows.map(r=>r.name);
 try{
  const goku=await add('Goku');

  // Równoległe żądania różnych graczy, z domyślnymi polami lub bez, czekają na jeden odczyt.
  const answers=await Promise.all([ask(),ask({category:'exp'},'b'),ask({query:'',page:1},'c')]);
  assert.equal(reads,1);
  for(const answer of answers)assert.deepEqual(answer.body,answers[0].body);
  // Inna kategoria, szukany tekst albo strona to inna odpowiedź.
  assert.equal((await ask({category:'level'})).body.category,'level');
  assert.equal((await ask({query:'nikt'})).body.filtered,'0');
  assert.equal((await ask({page:2})).body.page,2);
  assert.equal(reads,4);

  // Zmiana nazwy i nowa postać są widoczne po TTL, nie wcześniej.
  await db.query("UPDATE characters SET name='Kakarot' WHERE id=$1",[goku]);
  await add('Vegeta');
  now+=rankingTtlMs-1;
  assert.deepEqual(await names(),['Goku']);
  now+=1;
  assert.deepEqual(await names(),['Kakarot','Vegeta']);

  // Błąd dostają wszyscy czekający, ale nie zostaje w pamięci.
  now+=rankingTtlMs;failNextRead=true;
  const failed=await Promise.allSettled([ask(),ask()]);
  assert.deepEqual(failed.map(r=>r.reason?.message),['read_failed','read_failed']);
  assert.equal((await ask()).status,200);

  // Błąd starszego, wciąż trwającego odczytu nie usuwa nowszego.
  now+=rankingTtlMs;holdNextRead=true;
  const started=new Promise(resolve=>{onHeld=resolve;});
  const older=assert.rejects(ask(),/older_read_failed/);
  await started;
  now+=rankingTtlMs;
  await ask();
  held.reject(Error('older_read_failed'));
  await older;
  reads=0;await ask();
  assert.equal(reads,0);

  // Limit wpisów: wypada najdawniej odczytany, a błędne żądania nie zajmują miejsca.
  now+=rankingTtlMs;
  for(let i=0;i<rankingCacheLimit;i++)await ask({query:'q'+i});
  reads=0;
  for(const input of [{category:'constructor'},{page:0},{query:null}])assert.equal((await ask(input)).status,400);
  await ask({query:'q0'});
  assert.equal(reads,0,'w granicy limitu nic nie wypada');
  await ask({query:'ponad limit'});
  await ask({query:'q1'});
  assert.equal(reads,1,'drugi najstarszy został');
  await ask({query:'q0'});
  assert.equal(reads,2,'najstarszy wypadł');
  // Odświeżony wpis liczy się jako najnowszy.
  now+=rankingTtlMs;
  await ask({query:'q2'});
  await ask({query:'jeszcze jeden'});
  reads=0;await ask({query:'q2'});
  assert.equal(reads,0);
 }finally{await db.end();}
});
