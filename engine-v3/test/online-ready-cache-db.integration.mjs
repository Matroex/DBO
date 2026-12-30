// [M50] /ready i /runtime nie pobierają całego świata za każdym razem, a nową publikację i pad bazy widać od razu.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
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
