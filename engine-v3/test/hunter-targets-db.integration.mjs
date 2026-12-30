import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {HunterService,hunterTargets} from '../src/character/hunter.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {emptyHunterRules} from '../src/content/hunter-rules.mjs';

// [M24] Panel łowcy czyta mapy i wrogów raz na żądanie, a cele są te same, co przy czytaniu mapa po mapie.
test('hunter panel reads the world and the enemies once and draws only maps loadMap would give',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 let checks=0,enemyReads=0;
 const note=(text,values)=>{if(String(text).includes('world_editor_publication_head h'))checks++;if(values?.[0]==='enemy')enemyReads++;};
 const counted={query:(...a)=>{note(...a);return pool.query(...a);},connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(...a)=>{note(...a);return c.query(...a);}};}};
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const {adapters,initialSnapshot}=await createWorldRuntime(counted);
 const account=await new AuthService(pool).register('m24_'+Date.now().toString(36),'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'M24 '+Date.now().toString(36),raceId:'saiyan'});
 const [{id:base}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 const enemies=(await sql("SELECT definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND kind='enemy'",[base])).map(r=>({id:r.id,...r.data}));

 // Publikacja świata, w której mapa z potworami nie ma zatwierdzonej geometrii.
 const snapshot=await initialSnapshot();
 const hunted=snapshot.maps.filter(m=>m.geometry&&hunterTargets('mob',[m],enemies).length);
 const rejected=hunted[0].id,revision=randomUUID(),publication=randomUUID();
 await sql('INSERT INTO world_editor_revisions(id,snapshot,actor_account_id) VALUES($1,$2,$3)',[revision,JSON.stringify(snapshot),account.id]);
 await sql('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,NULL,$3)',[publication,revision,account.id]);
 await sql('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[publication,account.id,snapshot.maps.map(m=>m.id).filter(id=>id!==rejected)]);
 await sql('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[publication]);
 for(const id of [...snapshot.maps.map(m=>m.id),'no-such-map'])await sql('INSERT INTO character_visited_maps(character_id,map_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[hero,id]);

 const rules=emptyHunterRules();rules.hunters=[{id:'m24',name:'Łowca',greeting:''}];
 const service=new HunterService(counted,{loadMap:adapters.loadMap,random:()=>0});
 service.npc=async()=>({rules,hunter:rules.hunters[0]});
 // Łowca stoi na mapie postaci: sprawdzenie odległości czyta tę mapę osobno.
 const home=hunted[1].id;
 const here=Object.assign(async(c,id)=>({...await adapters.loadMap(c,id),npc:[{hunterId:'m24',x:0,y:0}]}),adapters.loadMap);
 service.loadMap=here;
 await sql('INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,0,0,now()) ON CONFLICT(character_id) DO UPDATE SET map_id=$2,position_x=0,position_y=0,position_at=now()',[hero,home]);

 // Te same cele, w tej samej kolejności, co z loadMap dla każdej odwiedzonej mapy.
 const visited=(await sql('SELECT map_id FROM character_visited_maps WHERE character_id=$1 ORDER BY map_id',[hero])).map(r=>r.map_id);
 const oneByOne=[];for(const id of visited){const map=await adapters.loadMap(pool,id);if(map)oneByOne.push(map);}
 const targets=service.targetsFor(pool,hero);
 for(const mode of ['mob','boss']){
  const expected=hunterTargets(mode,oneByOne,enemies);
  assert.ok(expected.length,mode);
  assert.deepEqual(await targets(mode),expected,mode);
 }
 assert.equal(oneByOne.some(m=>m.id===rejected),false);

 const once=async(what,read,worldChecks)=>{checks=0;enemyReads=0;const result=await read();assert.deepEqual([checks,enemyReads],[worldChecks,1],what);return result;};
 const view=await once('view',()=>service.read(account.id,hero,'m24'),2);
 assert.equal(view.quests.filter(q=>['kills','boss'].includes(q.type)&&q.available).length,2);
 await once('accept',()=>service.accept(account.id,hero,'m24',{questId:rules.quests[1].id,day:view.day}),2);
 await sql('DELETE FROM character_hunter_quests WHERE character_id=$1',[hero]);
 // pending() czyta zasady łowców z bazy: podajemy mu te z testu.
 rules.quests=rules.quests.filter(q=>['kills','boss'].includes(q.type));
 service.pool={connect:async()=>{const c=await counted.connect();return {release:()=>c.release(),query:(text,values)=>String(text).includes("definition_id='headhunters'")?{rows:[{data:rules}]}:c.query(text,values)};}};
 assert.equal(await once('pending',()=>service.pending(account.id,hero),1),true);
 // Bez odwiedzonych map nie ma celów, więc nic nie czeka.
 await sql('DELETE FROM character_visited_maps WHERE character_id=$1',[hero]);
 assert.equal(await service.pending(account.id,hero),false);
});
