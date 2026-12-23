import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {raceIds} from '../dist/domain/content.js';
test('race rewards: each race receives the common reward and only its own technique',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let draft;
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),quests=new QuestService(pool);
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  // Opublikowanej rewizji nie wolno zmieniać, więc testowy quest siedzi w przypiętym szkicu.
  ({rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[rev.id]));
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND kind='technique'",[draft.id,rev.id]);
  // Pięć różnych technik: Działo KI dla Demona Mrozu i cztery testowe kopie dla pozostałych ras.
  const {rows:[base]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id='dzialo_ki'",[draft.id]);
  const technique=Object.fromEntries(raceIds.map(race=>[race,race==='demon-mrozu'?'dzialo_ki':'race-'+race]));
  for(const race of raceIds)if(race!=='demon-mrozu')await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique',$2,$3)",[draft.id,technique[race],{...base.data,id:technique[race],races:undefined}]);
  const id='race-'+suffix,data={id,name:'Rasy',mapId:'centralForest',steps:[{mapId:'centralForest',dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards:[{type:'gold',amount:7},...raceIds.map(race=>({type:'technique-unlock',item:technique[race],amount:1,race}))]}]};
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[draft.id,id,data]);
  for(const [i,race] of raceIds.entries()){
   const account=await auth.register('rr'+i+'_'+suffix,'test-password'),{id:hero}=await chars.create(account.id,{name:'Rr'+i+' '+suffix,raceId:'saiyan'});
   await pool.query('UPDATE characters SET race_id=$2 WHERE id=$1',[hero,race]);
   await pool.query('DELETE FROM character_techniques WHERE character_id=$1',[hero]);
   await pool.query("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
   await pool.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,id,draft.id]);
   const gold=async()=>BigInt((await pool.query("SELECT COALESCE(SUM(balance),0)::text AS n FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero])).rows[0].n);
   const before=await gold();
   const offered=(await quests.catalog(account.id,hero)).find(q=>q.id===id).rewards;
   assert.deepEqual(offered.map(r=>r.item??r.type),['gold',technique[race]],race);
   await quests.claim(account.id,hero,id,0);
   const owned=(await pool.query('SELECT technique_id FROM character_techniques WHERE character_id=$1',[hero])).rows.map(r=>r.technique_id);
   assert.deepEqual(owned,[technique[race]],race);
   assert.equal(await gold()-before,7n,race);
  }
 }finally{
  // Zostawiony szkic kreator wziąłby za bieżący.
  await pool.query("DELETE FROM character_techniques WHERE technique_id LIKE 'race-%'");
  if(draft){for(const t of ['character_quest_progress','content_definitions'])await pool.query('DELETE FROM '+t+' WHERE revision_id=$1',[draft.id]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draft.id]);}
  await pool.end();
 }
});
