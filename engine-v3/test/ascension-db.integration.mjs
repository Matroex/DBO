import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {loadCompetitiveParticipants} from '../src/battle/duel-participants.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {add,openUsableItem} from '../src/inventory/usable-items.mjs';
import {ElderKaiService} from '../src/character/elder-kai.mjs';
test('technique ascension: needs divine KI and a choice, only one per character, stronger base damage in PvM and PvP',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let draft;
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),quests=new QuestService(pool);
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  ({rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[rev.id]));
  const step={mapId:'centralForest',dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards:[{type:'technique-ascension',amount:1}]};
  const id='asc-'+suffix;
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[draft.id,id,{id,name:'Whis',mapId:'centralForest',steps:[step,step]}]);
  const account=await auth.register('as_'+suffix,'test-password'),{id:hero}=await chars.create(account.id,{name:'As '+suffix,raceId:'saiyan'}),{id:foe}=await chars.create(account.id,{name:'Af '+suffix,raceId:'saiyan'});
  await pool.query("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
  await pool.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,id,draft.id]);
  await pool.query("INSERT INTO character_techniques(character_id,technique_id) VALUES($1,'fala_uderzeniowa') ON CONFLICT DO NOTHING",[hero]);
  await pool.query("INSERT INTO character_combat_layouts(character_id,mode,moves) VALUES($1,'pvp',$2::jsonb)",[hero,JSON.stringify(Array.from({length:21},(_,i)=>i?null:'tech:fala_uderzeniowa'))]);
  const waveOf=async()=>{
   const state={hero:{hp:1,ki:1,techniqueId:'fala_uderzeniowa'}};
   await refreshWorldPlayer(pool,state,{character_id:hero,revision_id:rev.id});
   return state.hero.waveDefinition;
  };
  const moveOf=async()=>(await loadCompetitiveParticipants(pool,{characterId:hero,enemyCharacterId:foe,revisionId:rev.id})).player.moves[0];
  const before=await waveOf(),beforeMove=await moveOf();

  await pool.query("UPDATE character_world_location SET position_x=100,position_y=100 WHERE character_id=$1",[hero]);
  const kai=new ElderKaiService(pool,{loadMap:async()=>({npc:[{x:100,y:100,elderKai:'elder-kai'}]})});
  const ascend=techniqueId=>kai.ascend(account.id,hero,'elder-kai',{techniqueId});
  const inTransaction=async run=>{
   const c=await pool.connect();
   try{await c.query('BEGIN');const result=await run(c);await c.query('COMMIT');return result;}
   catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
  };
  await inTransaction(c=>add(c,hero,rev.id,'zapomnienie-wyniesienia',2));
  const scrolls=async()=>(await pool.query("SELECT id,quantity::int AS quantity FROM inventory_items WHERE character_id=$1 AND definition_id='zapomnienie-wyniesienia'",[hero])).rows[0];
  const forget=async()=>{const {id:itemId}=await scrolls();return inTransaction(c=>openUsableItem(c,{characterId:hero,itemId,operationId:crypto.randomUUID()}));};

  // Przed pierwszym wyniesieniem: przedmiot się nie zużywa, a Starszy Kai nie wynosi.
  await assert.rejects(forget(),/ascension_missing/);
  assert.equal((await scrolls()).quantity,2);
  assert.equal((await kai.read(account.id,hero,'elder-kai')).ascension.ascended,false);
  await assert.rejects(ascend('fala_uderzeniowa'),/ascension_locked/);

  await assert.rejects(quests.claim(account.id,hero,id,0,null,'fala_uderzeniowa'),/ascension_resource_missing/);
  assert.deepEqual((await quests.ascension(account.id,hero)).kinds,[]);
  await pool.query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'divineKi',1000000)",[hero]);
  await assert.rejects(quests.claim(account.id,hero,id,0),/quest_choice_required/);
  await assert.rejects(quests.claim(account.id,hero,id,0,null,'kaioken'),/quest_choice_required/);
  await quests.claim(account.id,hero,id,0,null,'fala_uderzeniowa');

  // 1 000 000 punktów × 0,00001% = +10% obrażeń bazowych.
  const wave=await waveOf(),move=await moveOf();
  assert.equal(wave.divine,true);assert.equal(move.divine,true);
  assert.ok(Math.abs(wave.baseDamage-before.baseDamage*1.1)<1e-6,String(wave.baseDamage));
  assert.ok(Math.abs(move.baseDamage-beforeMove.baseDamage*1.1)<1e-6,String(move.baseDamage));

  // Jedno wyniesienie na postać: kolejny etap z nagrodą przechodzi bez wyboru i bez drugiego wpisu.
  await assert.rejects(quests.claim(account.id,hero,id,1,null,'fala_uderzeniowa'),/quest_choice_unavailable/);
  await quests.claim(account.id,hero,id,1);
  await assert.rejects(pool.query("INSERT INTO character_ascensions(character_id,technique_id,kind) VALUES($1,'kaioken','divine')",[hero]),/duplicate key/);
  await assert.rejects(ascend('fala_uderzeniowa'),/quest_choice_unavailable/);

  assert.deepEqual((await forget()).effect,{forgot:true});
  assert.equal((await scrolls()).quantity,1);
  assert.equal((await waveOf()).divine??false,false);
  await assert.rejects(forget(),/ascension_missing/);
  assert.equal((await scrolls()).quantity,1);

  // Z daleka Starszy Kai ani nie rozmawia, ani nie wynosi.
  await pool.query('UPDATE character_world_location SET position_x=1000 WHERE character_id=$1',[hero]);
  await assert.rejects(kai.read(account.id,hero,'elder-kai'),/kai_too_far/);
  await assert.rejects(ascend('fala_uderzeniowa'),/kai_too_far/);
  await pool.query('UPDATE character_world_location SET position_x=100 WHERE character_id=$1',[hero]);
  await assert.rejects(ascend('kaioken'),/quest_choice_required/);
  assert.equal((await ascend('fala_uderzeniowa')).ascension.taken.techniqueId,'fala_uderzeniowa');
  assert.equal((await waveOf()).divine,true);
 }finally{
  // Zostawiony szkic kreator wziąłby za bieżący.
  if(draft){for(const t of ['character_quest_progress','content_definitions'])await pool.query('DELETE FROM '+t+' WHERE revision_id=$1',[draft.id]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draft.id]);}
  await pool.end();
 }
});
