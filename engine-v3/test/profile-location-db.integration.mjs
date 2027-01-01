import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {makeServer} from '../src/server.mjs';

// [L25] Profil i podróże czytają same nazwy: nie wolno im kopiować wszystkich map, a nazwy mają być jak dotąd,
// także dla mapy z niezatwierdzoną geometrią i po publikacji nowego świata.
test('profile and travel name maps from the live world without copying every map',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const {adapters,initialSnapshot}=await createWorldRuntime(pool);
 const server=makeServer({pool,worldRuntimeAdapters:{...adapters,loadMaps:async()=>{throw Error('every map was copied');}},onInternalError:error=>console.error(error.stack)}).listen(0,'127.0.0.1');
 t.after(()=>server.close());
 await new Promise(resolve=>server.once('listening',resolve));
 const auth=new AuthService(pool),login='l25_'+Date.now().toString(36);
 const account=await auth.register(login,'test-password'),token=await auth.login(login,'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'L25 '+Date.now().toString(36),raceId:'saiyan'});
 const get=async path=>{
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/v1/${path}`,{headers:{authorization:'Bearer '+token}});
  assert.equal(response.status,200);
  return response.json();
 };
 const location=async()=>(await get('community/profile/'+hero)).profile.location;
 const travel=()=>get(`characters/${hero}/travel`);
 const stand=mapId=>sql('INSERT INTO character_world_location(character_id,map_id) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET map_id=$2',[hero,mapId]);
 let previous=null;
 const publish=async(snapshot,approved)=>{
  const revision=randomUUID(),publication=randomUUID();
  await sql('INSERT INTO world_editor_revisions(id,snapshot,actor_account_id) VALUES($1,$2,$3)',[revision,JSON.stringify(snapshot),account.id]);
  await sql('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,$3,$4)',[publication,revision,previous,account.id]);
  await sql('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[publication,account.id,approved]);
  await sql('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[publication]);
  previous=publication;
 };

 const snapshot=await initialSnapshot(),[shown,rejected]=snapshot.maps.filter(m=>m.geometry&&m.id!=='laguna');
 await publish(snapshot,snapshot.maps.map(m=>m.id).filter(id=>id!==rejected.id));
 await stand(shown.id);
 assert.equal(await location(),shown.name);
 await stand(rejected.id);
 assert.equal(await location(),rejected.name);
 for(const id of [shown.id,rejected.id])await sql('INSERT INTO character_visited_maps(character_id,map_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[hero,id]);
 const before=await travel();
 assert.equal(before.currentName,rejected.name);
 assert.deepEqual(before.maps.map(m=>[m.id,m.name]).sort(),[[shown.id,shown.name],[rejected.id,rejected.name]].sort());
 await stand('no-such-map');
 assert.equal(await location(),null);

 await stand(shown.id);
 await publish({...snapshot,maps:snapshot.maps.map(m=>m.id===shown.id?{...m,name:'Nowa nazwa L25'}:m)},snapshot.maps.map(m=>m.id));
 assert.equal(await location(),'Nowa nazwa L25');
 assert.equal((await travel()).currentName,'Nowa nazwa L25');
});
