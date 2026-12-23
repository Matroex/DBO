import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
test('divine KI quest reward: granted once per stage, only to the chosen race, and shown after that',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let draft;
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),quests=new QuestService(pool);
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  ({rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[rev.id]));
  const step=rewards=>({mapId:'centralForest',dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards});
  const id='dki-'+suffix,data={id,name:'Boska KI',mapId:'centralForest',steps:[
   step([{type:'divine-ki',amount:100,race:'saiyan'},{type:'divine-ki',amount:7,race:'ziemianin'}]),
   step([{type:'divine-ki',amount:5}])]};
  validateStudioDefinition('quest',data,id);
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[draft.id,id,data]);
  const account=await auth.register('dk_'+suffix,'test-password'),{id:hero}=await chars.create(account.id,{name:'Dk '+suffix,raceId:'saiyan'});
  await pool.query("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
  await pool.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,id,draft.id]);
  const shown=async()=>(await chars.get(account.id,hero)).stats.divineKi;
  assert.equal(await shown(),undefined);
  // Dwa równoczesne odbiory tego samego etapu: przechodzi jeden.
  const twice=await Promise.allSettled([quests.claim(account.id,hero,id,0),quests.claim(account.id,hero,id,0)]);
  assert.deepEqual(twice.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.equal(Number(await shown()),100);
  await assert.rejects(quests.claim(account.id,hero,id,0),/quest_step_conflict/);
  await quests.claim(account.id,hero,id,1);
  assert.equal(Number(await shown()),105);
 }finally{
  // Zostawiony szkic kreator wziąłby za bieżący.
  if(draft){for(const t of ['character_quest_progress','content_definitions'])await pool.query('DELETE FROM '+t+' WHERE revision_id=$1',[draft.id]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draft.id]);}
  await pool.end();
 }
});
