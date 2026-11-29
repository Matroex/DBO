import test from 'node:test';
import assert from 'node:assert/strict';
import {databaseReady} from '../src/readiness.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
test('readiness rejects databases missing any installed migration',async()=>{
 assert.equal(await databaseReady(null),false);
 const pool={query:async(_sql,[versions])=>({rows:versions.filter(v=>!v.startsWith('067_')).map(version=>({version}))})};
 assert.equal(await databaseReady(pool),false);
 pool.query=async(_sql,[versions])=>({rows:versions.map(version=>({version}))});
 assert.equal(await databaseReady(pool),true);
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
