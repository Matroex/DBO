import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {worldMapHandler} from '../src/battle/world-map-http.mjs';

test('the publication check stops at the nearest approved publication and runs once per request',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const client=await pool.connect(),checks=[];
 // Wszystko w jednej wycofanej transakcji: nic nie zostaje w bazie. Blokady trzyma do końca, więc CI puszcza go osobno.
 const c={query:(sql,values)=>{
  if(/^(BEGIN|COMMIT|ROLLBACK$)/.test(sql))return Promise.resolve({rows:[]});
  if(sql.includes('world_editor_publication_head h'))checks.push(sql);
  return client.query(sql,values);
 },release:()=>{}};
 try{
  await client.query('BEGIN');
  const account=(await c.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['pub_'+randomUUID(),'test'])).rows[0].id;
  const id=(await c.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',0) RETURNING id",[account,'P'+randomUUID().slice(0,12)])).rows[0].id;
  const {adapters,initialSnapshot}=await createWorldRuntime(c);
  const snapshot=await initialSnapshot();
  const map=snapshot.maps.find(m=>m.geometry&&m.portals?.length>1);
  assert.ok(map,'a map with at least two portals');
  await c.query('INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,100,100,now())',[id,map.id]);
  const revision=randomUUID();
  await c.query('INSERT INTO world_editor_revisions(id,snapshot,actor_account_id) VALUES($1,$2,$3)',[revision,JSON.stringify(snapshot),account]);
  // 50 starych zatwierdzonych, potem nowsza zatwierdzona i jeden niezatwierdzony kandydat jako głowa.
  const ids=Array.from({length:52},()=>randomUUID());
  for(const [i,publication] of ids.entries())await c.query('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,$3,$4)',[publication,revision,ids[i-1]??null,account]);
  await c.query('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) SELECT u,$2,$3 FROM unnest($1::uuid[]) u',[ids.slice(0,51),account,snapshot.maps.map(m=>m.id)]);
  await c.query('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[ids[51]]);

  const handler=worldMapHandler({authenticate:async()=>({id:account})},{connect:async()=>c},adapters.inspectMap,adapters.movement);
  const get=()=>handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+id+'/world-map');
  await get();checks.length=0;
  const response=await get();
  assert.equal(response.status,200);
  const portals=response.body.map.portals;
  assert.ok(portals.length>1&&portals.every(p=>p.toName),JSON.stringify(portals));
  assert.equal(checks.length,1,'GET world-map');

  const {rows:[{['QUERY PLAN']:[{Plan}]}]}=await client.query('EXPLAIN (ANALYZE,FORMAT JSON) '+checks[0]);
  const find=node=>node['Node Type']==='Recursive Union'?node:(node.Plans??[]).map(find).find(Boolean);
  // Głowa i jej zatwierdzony przodek, bez 50 starszych.
  assert.equal(find(Plan)['Actual Rows'],2);

  checks.length=0;
  assert.ok(await adapters.portals.resolvePortal(c,{characterId:id,mapId:map.id,portalId:portals[0].id}));
  assert.equal(checks.length,1,'resolvePortal');
 }finally{await client.query('ROLLBACK');client.release();await pool.end();}
});
