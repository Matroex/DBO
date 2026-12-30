import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {DragonBallService} from '../src/character/dragon-balls.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';

// [M33] Odczyt kul i przedmiotów na mapie idzie po każdej akcji pod blokadą lub w transakcji postaci,
// więc liczba jego zapytań nie może rosnąć z liczbą leżących kul.
test('dragon ball and map pickup reads cost the same number of queries with one or seven lying balls',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 let queries=0;
 const counted={query:(...a)=>{queries++;return pool.query(...a);},connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:(...a)=>{queries++;return c.query(...a);}};}};
 const {adapters,initialSnapshot}=await createWorldRuntime(counted);
 const account=await new AuthService(pool).register('m33_'+Date.now().toString(36),'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'M33 '+Date.now().toString(36),raceId:'saiyan'});

 const snapshot=await initialSnapshot(),maps=snapshot.maps.filter(m=>m.geometry).slice(0,7),revision=randomUUID(),publication=randomUUID();
 assert.equal(maps.length,7);
 await pool.query('INSERT INTO world_editor_revisions(id,snapshot,actor_account_id) VALUES($1,$2,$3)',[revision,JSON.stringify(snapshot),account.id]);
 await pool.query('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,NULL,$3)',[publication,revision,account.id]);
 await pool.query('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3)',[publication,account.id,snapshot.maps.map(m=>m.id)]);
 await pool.query('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[publication]);
 await pool.query('INSERT INTO character_world_location(character_id,map_id) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET map_id=excluded.map_id',[hero,maps[0].id]);

 const balls=new DragonBallService(counted,{loadMaps:adapters.loadMaps,loadMap:adapters.loadMap});
 const quests=new QuestService(counted,{loadMap:adapters.loadMap,dragonBalls:balls});
 await balls.view(account.id,hero);
 // Kule o numerze do `lying` leżą, każda na innej mapie; resztę trzyma postać.
 const cost=async(lying,read)=>{
  await pool.query('UPDATE dragon_balls SET holder_id=NULL,map_id=($1::text[])[star],x=1,y=1 WHERE star<=$2',[maps.map(m=>m.id),lying]);
  await pool.query('UPDATE dragon_balls SET holder_id=$1,map_id=NULL,x=NULL,y=NULL WHERE star>$2',[hero,lying]);
  queries=0;await read();return queries;
 };
 const costs={};
 for(const [name,read] of [['view',()=>balls.view(account.id,hero)],['pickups',()=>quests.pickups(account.id,hero)]])
  costs[name]={one:await cost(1,read),seven:await cost(7,read)};
 t.diagnostic('zapytania przy 1 i 7 leżących kulach: '+JSON.stringify(costs));
 for(const [name,{one,seven}] of Object.entries(costs))assert.equal(seven,one,name);
});
