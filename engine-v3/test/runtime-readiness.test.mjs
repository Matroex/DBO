import test from 'node:test';
import {readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {databaseReady} from '../src/readiness.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
const installedVersions=(await readdir(new URL('../migrations/',import.meta.url)))
 .filter(name=>/^\d{3}_[a-z0-9_]+\.sql$/.test(name))
 .map(name=>name.slice(0,-4));
assert.ok(installedVersions.length>0);
const unknownVersion='999_future_readiness_test';
assert.ok(!installedVersions.includes(unknownVersion));
function migrationPool(versions){
 return {query:async(sql,...args)=>{
  assert.equal(sql.text,'SELECT version FROM schema_migrations');
  assert.ok(sql.query_timeout>0,'readiness query needs a client-side time limit');
  assert.equal(args.length,0);
  return {rows:versions.map(version=>({version}))};
 }};
}
test('readiness accepts exactly the installed migrations regardless of row order',async()=>{
 assert.equal(await databaseReady(migrationPool(installedVersions.slice().reverse())),true);
});
test('readiness rejects databases missing any installed migration',async()=>{
 assert.equal(await databaseReady(migrationPool([])),false);
 for(const version of installedVersions){
  assert.equal(await databaseReady(migrationPool(installedVersions.filter(v=>v!==version))),false,version);
 }
});
test('readiness rejects unknown migrations even when all installed migrations are present',async()=>{
 assert.equal(await databaseReady(migrationPool([...installedVersions,unknownVersion])),false);
 assert.equal(await databaseReady(migrationPool([...installedVersions.slice(1),unknownVersion])),false);
});
test('readiness fails closed when the database is unavailable',async()=>{
 assert.equal(await databaseReady(null),false);
 assert.equal(await databaseReady({query:async()=>{throw new Error('database unavailable');}}),false);
});
test('staging world uses trusted initial map catalog and denies incomplete geometry',async()=>{
 const pool={query:async()=>({rows:[]})};
 const runtime=await createWorldRuntime(pool,{pack:{version:1,maps:[]}});
 assert.equal(await runtime.adapters.loadMap(pool,'laguna'),null);
 assert.equal(await runtime.adapters.loadMap(pool,'forest'),null);
 assert.equal(await runtime.adapters.loadMap(pool,'missing'),null);
 const snapshot=await runtime.initialSnapshot();
 pool.query=async()=>({rows:[{id:'approved-publication',snapshot,approved_map_ids:['laguna']}]});
 const starter=await runtime.adapters.loadMap(pool,'laguna');
 assert.equal(starter.id,'laguna');
 assert.equal(starter.geometry.complete,true);
 assert.equal(starter.mobs.x,6.2*32);
 assert.equal(await runtime.adapters.loadMap(pool,'forest'),null);
 assert.equal((await runtime.adapters.movement.loadGeometry(pool,'laguna')).complete,true);
 assert.equal((await runtime.adapters.movement.loadGeometry(pool,'forest')).complete,false);
 snapshot.maps.length=0;
 assert.ok((await runtime.initialSnapshot()).maps.length>0);
});
