// [M50] /ready i /runtime nie pobierają całego świata za każdym razem, a nową publikację i pad bazy widać od razu.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {connect,createServer} from 'node:net';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';

test('online readiness loads the world once per publication and hides neither changes nor failures',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let server;
 // Liczymy to, co naprawdę płynie z bazy: snapshoty świata i odczyty listy migracji.
 let snapshots=0,migrationReads=0,down=false;
 const watched={
  query:async(...args)=>{
   if(down)throw Error('database unavailable');
   const result=await pool.query(...args);
   if(result.rows?.[0]?.snapshot)snapshots++;
   if(result.rows?.[0]?.version)migrationReads++;
   return result;
  },
  connect:()=>pool.connect()
 };
 try{
  const snapshot=await (await createWorldRuntime(pool)).initialSnapshot();
  const {rows:[admin]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES('ready_admin','x') RETURNING id");
  const revision=randomUUID();
  await pool.query('INSERT INTO world_editor_revisions(id,snapshot) VALUES($1,$2::jsonb)',[revision,JSON.stringify(snapshot)]);
  let head=null;
  const publish=async()=>{
   const id=randomUUID();
   await pool.query('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,$3,$4)',[id,revision,head,admin.id]);
   await pool.query('INSERT INTO world_editor_publication_head(publication_id) VALUES($1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[id]);
   return head=id;
  };
  const approve=(id,maps)=>pool.query('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[id,admin.id,maps]);
  server=makeServer({pool:watched,online:true}).listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const status=async()=>(await fetch(base+'/api/v1/ready')).status;
  const runtimeReady=async()=>(await (await fetch(base+'/api/v1/runtime')).json()).databaseReady;
  const burst=()=>Promise.all(Array.from({length:20},status));

  assert.equal(await status(),503,'bez publikacji');
  const first=await publish();await approve(first,['laguna']);
  // Równoległe pierwsze wywołania dzielą jedno sprawdzenie.
  snapshots=0;
  assert.deepEqual(await burst(),Array(20).fill(200));
  assert.equal(await status(),200);assert.equal(await runtimeReady(),true);
  assert.equal(snapshots,1,'jeden snapshot na publikację');
  migrationReads=0;
  await burst();
  assert.ok(migrationReads<20,'równoległe wywołania dzielą odczyt migracji: '+migrationReads);

  // Kandydat bez zatwierdzenia nie jest aktywny, więc nic nie pobieramy od nowa.
  const second=await publish();snapshots=0;
  assert.equal(await status(),200);assert.equal(snapshots,0);
  // Zatwierdzenie bez mapy startowej widać przy następnym wywołaniu.
  await approve(second,['forest']);
  assert.equal(await status(),503);assert.equal(await runtimeReady(),false);
  const third=await publish();await approve(third,['laguna']);
  assert.equal(await status(),200);

  // Pad bazy widać od razu, a błąd nie zostaje w pamięci.
  down=true;
  assert.equal(await status(),503);assert.equal(await runtimeReady(),false);
  down=false;
  assert.equal(await status(),200);assert.equal(await runtimeReady(),true);
 }finally{if(server)await new Promise(resolve=>server.close(resolve));await pool.end();}
});

// Proxy przed bazą: freeze() gubi bajty wszystkich połączeń, severOld() tylko już otwartych (nowe działają),
// swallow(tekst) tego połączenia, które wyśle zapytanie z tym tekstem.
async function databaseProxy(url){
 const target=new URL(url),links=new Set();let frozen=false,swallowed=null;
 const server=createServer(client=>{
  const database=connect(Number(target.port),target.hostname),link={dead:false,client,database};links.add(link);
  client.on('data',bytes=>{if(swallowed&&bytes.includes(swallowed))link.dead=true;if(!frozen&&!link.dead)database.write(bytes);});
  database.on('data',bytes=>{if(!frozen&&!link.dead)client.write(bytes);});
  for(const [from,to] of [[client,database],[database,client]]){from.on('error',()=>{});from.on('close',()=>to.destroy());}
 }).listen(0,'127.0.0.1');
 await once(server,'listening');
 const proxied=new URL(url);proxied.port=String(server.address().port);
 return {
  url:proxied.href,
  freeze:()=>{frozen=true;},
  thaw:()=>{frozen=false;},
  swallow:text=>{swallowed=text;},
  severOld:()=>{for(const link of links)link.dead=true;},
  close:()=>{for(const {client,database} of links){client.destroy();database.destroy();}server.close();}
 };
}

test('a database that never answers turns readiness into 503 and does not stick after it recovers',{timeout:90000},async()=>{
 const direct=new pg.Pool({connectionString:process.env.DATABASE_URL});let proxy,pool,server;
 try{
  const snapshot=await (await createWorldRuntime(direct)).initialSnapshot();
  const {rows:[admin]}=await direct.query("INSERT INTO accounts(login,password_hash) VALUES('hang_admin','x') RETURNING id");
  const revision=randomUUID(),publication=randomUUID();
  await direct.query('INSERT INTO world_editor_revisions(id,snapshot) VALUES($1,$2::jsonb)',[revision,JSON.stringify(snapshot)]);
  await direct.query('INSERT INTO world_editor_publications(id,revision_id,actor_account_id) VALUES($1,$2,$3)',[publication,revision,admin.id]);
  await direct.query('INSERT INTO world_editor_publication_head(publication_id) VALUES($1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[publication]);
  await direct.query('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[publication,admin.id,['laguna']]);
  proxy=await databaseProxy(process.env.DATABASE_URL);
  // Powrót do 200 wymaga nowego połączenia, a na zajętej maszynie jego otwarcie trwa dłużej niż produkcyjne 3 s.
  // 10 s mieści się w limicie klienta (15 s); zawieszone zapytania i tak kończy query_timeout.
  pool=new pg.Pool({connectionString:proxy.url,max:10,connectionTimeoutMillis:10000});pool.on('error',()=>{});
  server=makeServer({pool,online:true}).listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  // Limit klienta: bez terminu po stronie serwera odpowiedź nie przychodzi wcale.
  const get=path=>fetch(base+path,{signal:AbortSignal.timeout(15000)});
  const status=async()=>(await get('/api/v1/ready')).status;
  assert.equal(await status(),200);

  proxy.freeze();
  assert.deepEqual(await Promise.all([status(),status(),status()]),[503,503,503]);
  assert.equal((await (await get('/api/v1/runtime')).json()).databaseReady,false);
  proxy.thaw();
  assert.equal(await status(),200);

  // Migracje odpowiadają, a zapytanie o świat nie wraca nigdy.
  proxy.swallow('world_editor_publication_head');
  assert.equal(await status(),503);
  proxy.swallow(null);
  assert.equal(await status(),200);

  // Martwe stare połączenie: po terminie pula je wyrzuca i następne sprawdzenie bierze nowe.
  proxy.severOld();
  assert.equal(await status(),503);
  assert.equal(await status(),200);
 }finally{
  proxy?.close();
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  await pool?.end();await direct.end();
 }
});
