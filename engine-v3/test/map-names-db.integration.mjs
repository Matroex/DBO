import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {DragonBallService} from '../src/character/dragon-balls.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';

// [M22] Po nazwy map i sprawdzenie, czy mapa istnieje, odczyt pyta o publikację świata raz, a nie przy każdej kuli i queście.
test('quest and dragon ball reads check the world publication once and see the same maps as loadMap',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 let checks=0;
 const note=text=>{if(String(text).includes('world_editor_publication_head h'))checks++;};
 const counted={query:(...a)=>{note(a[0]);return pool.query(...a);},connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(...a)=>{note(a[0]);return c.query(...a);}};}};
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const {adapters,initialSnapshot}=await createWorldRuntime(counted);
 const account=await new AuthService(pool).register('m22_'+Date.now().toString(36),'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'M22 '+Date.now().toString(36),raceId:'saiyan'});

 // Publikacja świata, w której jedna mapa nie ma zatwierdzonej geometrii.
 const snapshot=await initialSnapshot(),[approved,rejected]=snapshot.maps.filter(m=>m.geometry&&m.id!=='centralForest'),revision=randomUUID(),publication=randomUUID();
 await sql('INSERT INTO world_editor_revisions(id,snapshot,actor_account_id) VALUES($1,$2,$3)',[revision,JSON.stringify(snapshot),account.id]);
 await sql('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,NULL,$3)',[publication,revision,account.id]);
 await sql('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[publication,account.id,snapshot.maps.map(m=>m.id).filter(id=>id!==rejected.id)]);
 await sql('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[publication]);

 const names=await adapters.loadMap.names(pool);
 for(const {id} of [...await adapters.loadMaps(pool),{id:'no-such-map'}]){
  const map=await adapters.loadMap(pool,id);
  assert.deepEqual([names.has(id),names.get(id)??null],[map!==null,map?.name??null],id);
 }
 assert.equal(names.has(rejected.id),false);

 // Nowa rewizja z samymi tymi misjami, opublikowana jak z kreatora.
 const [{id:base}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 const [{id:published}]=await sql('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[base]);
 await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND kind<>'quest'",[published,base]);
 const step=(mapId,extra)=>({mapId,dialog:'x',button:'Dalej',requirement:'none',target:'',count:1,rewards:[],point:{x:1,y:1},...extra});
 const quests={'m22-a':step(approved.id),'m22-b':step(rejected.id),'m22-travel':step('centralForest',{teleport:{mapId:approved.id,x:1,y:1}})};
 for(const [id,first] of Object.entries(quests))await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[published,id,{id,name:id,mapId:first.mapId,steps:[first]}]);
 await sql("UPDATE content_revisions SET status='archived' WHERE status='published'");
 await sql("UPDATE content_revisions SET status='published' WHERE id=$1",[published]);
 for(const id of Object.keys(quests))await sql('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,id,published]);
 await sql("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);

 const balls=new DragonBallService(counted,{loadMaps:adapters.loadMaps,loadMap:adapters.loadMap});
 const service=new QuestService(counted,{loadMap:adapters.loadMap,dragonBalls:balls});
 const once=async(what,read)=>{checks=0;const result=await read();assert.equal(checks,1,what);return result;};

 const listed=await once('list',()=>service.list(account.id,hero));
 assert.deepEqual(Object.fromEntries(listed.map(q=>[q.quest_id,q.map_name])),{'m22-a':approved.name,'m22-b':null,'m22-travel':names.get('centralForest')});
 const travel=(await once('catalog',()=>service.catalog(account.id,hero))).find(q=>q.id==='m22-travel').travel;
 assert.deepEqual(travel,{mapId:approved.id,name:approved.name});

 // Siedem kul leży: kula na mapie niezatwierdzonej i na nieistniejącej jest zgubiona, na zatwierdzonej nie.
 await service.pickups(account.id,hero);
 await sql('UPDATE dragon_balls SET holder_id=NULL,map_id=$1,x=1,y=1',[approved.id]);
 await sql('UPDATE dragon_balls SET map_id=$1 WHERE star=2',[rejected.id]);
 await sql("UPDATE dragon_balls SET map_id='no-such-map' WHERE star=3");
 assert.deepEqual(await once('lost balls',()=>balls.lostBalls(counted)),[2,3]);
 await sql('UPDATE dragon_balls SET map_id=$1',[approved.id]);
 await once('pickups',()=>service.pickups(account.id,hero));
});
