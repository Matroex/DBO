import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {claimWorldLoot} from '../src/battle/world-loot-claim.mjs';
import {loadQuestDrops,rollQuestDrops,mobLootBonuses} from '../src/battle/world-rewards.mjs';
const enemy={mapId:'centralForest',id:'centralforest:mob:1'},ring='pierscien-ojca',bell='dzwonek-mistrza-popo';
test('story drops: only on the step, one piece, hand-in and loot variants, pinned quest keeps working',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),quests=new QuestService(pool);
  const player=await auth.register('qd_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Qd '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id,parent_revision_id FROM content_revisions WHERE status='published'");
  const roll=async(pending=[],revision=rev.id,foe=enemy)=>rollQuestDrops(await loadQuestDrops(pool,hero.id,revision),foe,mobLootBonuses([],0),pending,()=>0);
  const loot=async(definitionId)=>{
   const {rows:[b]}=await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state,status) VALUES($1,$2,'x',$3::jsonb,'finished') RETURNING id",[hero.id,rev.id,JSON.stringify({pendingLoot:[{definitionId,qualityId:'common',quantity:1}]})]);
   await claimWorldLoot(pool,{characterId:hero.id,accountId:player.id,battleId:b.id});
  };
  const at=async(quest)=>(await pool.query('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1 AND quest_id=$2',[hero.id,quest])).rows[0];
  // Przypięta rewizja sprzed migracji nie ma „drop” przy etapie; ustawienia przychodzą z opublikowanej.
  const {rows:[old]}=await pool.query("SELECT r.id FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id AND d.kind='quest' AND d.definition_id='central-forest-lost-father' WHERE r.status='archived' AND d.data->'steps'->1->'drop' IS NULL LIMIT 1");
  assert.ok(old);
  await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'central-forest-lost-father',$2,0)",[hero.id,old.id]);
  assert.deepEqual(await roll(),[],'poza etapem nic nie wypada');
  await pool.query('UPDATE character_quest_progress SET step_index=1 WHERE character_id=$1',[hero.id]);
  assert.deepEqual(await roll(),[{itemId:ring,quantity:1}]);
  assert.deepEqual(await roll([],rev.id,{...enemy,id:'centralforest:mob:0'}),[]);
  assert.deepEqual(await roll([{definitionId:ring}]),[],'jedna sztuka także przed odbiorem');
  await loot(ring);
  assert.deepEqual(await roll(),[],'po zdobyciu drop się wyłącza');
  assert.equal((await at('central-forest-lost-father')).step_index,1,'„przynieś” czeka na oddanie');
  await pool.query("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero.id]);
  await quests.claim(player.id,hero.id,'central-forest-lost-father',1);
  assert.equal((await at('central-forest-lost-father')).step_index,2);
  assert.equal((await pool.query('SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero.id,ring])).rowCount,0);
  // „Zdobądź”: odebranie z łupu samo przechodzi dalej, przedmiot zostaje.
  const id='qd-bell-'+suffix,step={mapId:'centralForest',dialog:'',button:'Dalej',target:'',count:1,rewards:[],requirement:'none'};
  const data={id,name:'Dzwonek',mapId:'centralForest',steps:[{...step,requirement:'loot',target:bell,drop:{mapId:'centralForest',enemyId:'centralforest:boss',chancePct:100},rewards:[{type:'gold',amount:5}]},step]};
  // Opublikowanej rewizji nie wolno zmieniać, więc testowy quest siedzi w przypiętym szkicu.
  const {rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[rev.id]);
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[draft.id,id,data]);
  await pool.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero.id,id,draft.id]);
  assert.deepEqual(await roll([],rev.id,{mapId:'centralForest',id:'centralforest:boss'}),[{itemId:bell,quantity:1}]);
  await loot(bell);
  assert.deepEqual(await at(id),{step_index:1,completed:false});
  assert.equal((await pool.query('SELECT 1 FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero.id,bell])).rowCount,1);
  assert.equal((await pool.query('SELECT 1 FROM character_quest_step_claims WHERE character_id=$1 AND quest_id=$2',[hero.id,id])).rowCount,1);
  // Zostawiony szkic kreator wziąłby za bieżący.
  await pool.query('DELETE FROM character_quest_progress WHERE revision_id=$1',[draft.id]);
  await pool.query('DELETE FROM content_definitions WHERE revision_id=$1',[draft.id]);
  await pool.query('DELETE FROM content_revisions WHERE id=$1',[draft.id]);
 }finally{await pool.end();}
});
