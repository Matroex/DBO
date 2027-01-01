import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {gmCharacterToolsHandler} from '../src/character/gm-character-tools.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {WorldEditorRepository} from '../src/battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';

// Liczy wiersze ze snapshotem świata, które faktycznie przyszły z bazy.
function countingPool(pool){
 const reads={snapshots:0};
 const counted=result=>{reads.snapshots+=result.rows?.filter(row=>row.snapshot).length??0;return result;};
 return {reads,
  query:async(...args)=>counted(await pool.query(...args)),
  connect:async()=>{const c=await pool.connect();return {query:async(...args)=>counted(await c.query(...args)),release:()=>c.release()};}};
}
const token='a'.repeat(43);
const request=(body)=>Object.assign(Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]),
 {method:body===undefined?'GET':'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'}});

test('[L46] GM destinations read the world snapshot only when the live world changes',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),admin=await auth.register('snapshot_admin','test-password');
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[admin.id]);
  const hero=await new CharacterService(pool).create(admin.id,{name:'Snapshot hero',raceId:'saiyan'});
  const runtime=await createWorldRuntime(pool),editor=new WorldEditorRepository(pool),publication=new WorldEditorPublication(pool);
  const counting=countingPool(pool);
  const gm=gmCharacterToolsHandler({authenticate:async()=>({id:admin.id,roles:['admin']})},counting);
  const destinations=async()=>(await gm(request(),'/api/v1/gm/character-tools/destinations')).body.maps;
  const snapshotReads=async call=>{const before=counting.reads.snapshots;const value=await call();return [value,counting.reads.snapshots-before];};

  assert.deepEqual(await destinations(),[]);

  const {draft,candidate}=await publication.prepareInitial({snapshot:await runtime.initialSnapshot(),login:'snapshot_admin'});
  assert.deepEqual(await destinations(),[],'an unapproved publication is not live');
  await publication.approveGeometry({publicationId:candidate.id,actorAccountId:admin.id});

  const [first,firstReads]=await snapshotReads(destinations);
  assert.equal(firstReads,1);
  assert.equal(first.find(map=>map.id==='island')?.name,draft.snapshot.maps.find(map=>map.id==='island').name);
  assert.deepEqual(await snapshotReads(destinations),[first,0]);

  await pool.query('INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,0,0,clock_timestamp()) ON CONFLICT DO NOTHING',[hero.id,'laguna']);
  const teleport=mapId=>gm(request({characterId:hero.id,mapId,operationId:randomUUID()}),'/api/v1/gm/character-tools/teleport');
  const [moved,teleportReads]=await snapshotReads(()=>teleport('island'));
  assert.deepEqual([moved.status,moved.body.mapId,teleportReads],[200,'island',0]);

  const snapshot=structuredClone(draft.snapshot);
  snapshot.maps.find(map=>map.id==='island').name='Wyspa po zmianie';
  const next=await editor.save({snapshot,expectedRevisionId:draft.id,actorAccountId:admin.id});
  const pending=await publication.publish({revisionId:next.id,expectedPublicationId:candidate.id,actorAccountId:admin.id});
  assert.deepEqual(await snapshotReads(destinations),[first,0],'the staged candidate does not replace the cached live world');

  await publication.approveGeometry({publicationId:pending.id,actorAccountId:admin.id});
  const [changed,changedReads]=await snapshotReads(destinations);
  assert.equal(changedReads,1);
  assert.equal(changed.find(map=>map.id==='island').name,'Wyspa po zmianie');
  assert.equal((await teleport('island')).body.name,'Wyspa po zmianie');
 }finally{await pool.end();}
});
