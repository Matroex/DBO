// [43b] Migracja 200: 8 form finalnych, wybór jednej z dwóch form SSB i zastąpienie SSJ Blue. Niczego nie zostawia w treści.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {unlockQuestTechnique,loadOwnedTechniques,validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
import {saveCombatLayout,readCombatLayout} from '../src/battle/combat-layout.mjs';
import {QuestService} from '../src/content/quest-service.mjs';

// [mnożnik PvM, bonus do obrażeń, tury, cooldown, waluta, rasa, efekty] z tabeli [43].
const table={
 'ssjb-kaioken':[35,0,3,15,undefined,'saiyan',['basicSeries']],'ssjb-perfect':[35,0,3,15,undefined,'saiyan',['blockNonDivine']],
 'ultra-instinct':[1,0,10,21,'boskie','saiyan',['damageBoost','dodge']],'ultra-ego':[1,0,10,21,'zniszczenia','saiyan',['endRelease','ramp']],
 beast:[1,100,10,21,'ukryty-potencjal','ziemianin',['damageBoost']],frost5:[1,80,10,21,'diabelskie','demon-mrozu',['drainKi','pierce']],
 'namek-pakt-smoka':[1,60,10,21,'smocze','nameczanin',['lifesteal','regenHp']],'buu-ssj':[1,80,10,21,'buu','majin',['revive']],
};

test('[43b] 8 form, wybór SSB w nagrodzie questa i zastąpienie SSJ Blue',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  // Wszystko w jednej transakcji i cofnięte: CI puszcza testy bazy na jednej bazie.
  await c.query('BEGIN');
  const published=async()=>{
   const {rows}=await c.query("SELECT d.definition_id,d.data,d.revision_id FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE d.kind='technique'");
   return {revisionId:rows[0].revision_id,raw:Object.fromEntries(rows.map(r=>[r.definition_id,r.data]))};
  };
  const {revisionId,raw}=await published();
  for(const [id,[mult,damage,rounds,cd,currency,race,effects]] of Object.entries(table)){
   const d=validateTechniqueDefinition(raw[id],id);
   assert.deepEqual([d.races,d.formId,d.poolCurrency,d.upgrades,d.replaces],[[race],id,currency,[],id.startsWith('ssjb-')?'ssjb':undefined],id);
   for(const l of d.levels){
    assert.deepEqual([l.statMultiplier,l.damagePct,l.durationRounds,l.cooldownRounds],[mult,damage,rounds,cd],id);
    assert.deepEqual(Object.keys(l.effects).sort(),effects,id);
   }
  }
  // Ponowne wgranie nie nadpisuje treści zmienionej na serwerze.
  await c.query('SET LOCAL session_replication_role=replica');
  const edited={...raw.beast,name:'Zmienione na serwerze'};
  await c.query("UPDATE content_definitions SET data=$2::jsonb WHERE revision_id=$1 AND kind='technique' AND definition_id='beast'",[revisionId,JSON.stringify(edited)]);
  await c.query('SET LOCAL session_replication_role=origin');
  await c.query((await readFile(new URL('../migrations/200_final_forms.sql',import.meta.url),'utf8')));
  const after=await published();
  assert.deepEqual(after.raw,{...raw,beast:edited});

  const {rows:[account]}=await c.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ff_'+Date.now()]);
  const hero=async(slot,race='saiyan')=>(await c.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,$3,$4,10,0,$5) RETURNING id",[account.id,'Ff'+slot+' '+Date.now().toString(36).slice(-6),race,slot,after.revisionId])).rows[0].id;
  const unlock=async(id,techniqueId)=>(await unlockQuestTechnique(c,{characterId:id,revisionId:after.revisionId,techniqueId,amount:1})).unlocked;
  const owned=async id=>(await loadOwnedTechniques(c,id,after.revisionId,{transformations:true})).map(x=>x.id).sort();

  const first=await hero(0);
  assert.equal(await unlock(first,'ssjb'),true);
  await saveCombatLayout(c,first,after.revisionId,'pvp',['tech:ssjb',...Array(20).fill(null)]);
  await c.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,'ssjb',now()+interval '1 hour')",[first]);
  assert.equal(await unlock(first,'ssjb-perfect'),true);
  assert.deepEqual(await owned(first),['ssjb-perfect']);
  assert.equal((await readCombatLayout(c,first,'pvp'))[0],'tech:ssjb-perfect');
  assert.equal((await c.query('SELECT 1 FROM character_transformation_state WHERE character_id=$1',[first])).rowCount,0);
  // Druga forma SSB i powrót SSJ Blue są wykluczone.
  assert.equal(await unlock(first,'ssjb-kaioken'),false);
  assert.equal(await unlock(first,'ssjb'),false);
  assert.deepEqual(await owned(first),['ssjb-perfect']);

  // Quest z dwiema formami w nagrodzie: odbiór wymaga wyboru jednej.
  const second=await hero(1);
  const quest={id:'ff-quest',name:'Forma',mapId:'laguna',steps:[{mapId:'laguna',dialog:'Wybierz.',button:'Biorę',requirement:'none',target:'',count:1,rewards:['ssjb-kaioken','ssjb-perfect'].map(item=>({type:'technique-unlock',item,amount:1}))}]};
  await c.query('SET LOCAL session_replication_role=replica');
  await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest','ff-quest',$2::jsonb)",[after.revisionId,JSON.stringify(quest)]);
  await c.query('SET LOCAL session_replication_role=origin');
  const startQuest=async id=>{
   await c.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'laguna',164,228,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='laguna',position_x=164,position_y=228,position_at=now()",[id]);
   await c.query('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[id,'ff-quest',after.revisionId]);
  };
  await startQuest(second);
  // Usługa dostaje to samo połączenie; jej BEGIN/COMMIT zamieniamy na punkty zapisu.
  const nested={connect:async()=>({release(){},query:(sql,args)=>c.query(sql.startsWith('BEGIN')?'SAVEPOINT q':sql==='COMMIT'?'RELEASE SAVEPOINT q':sql==='ROLLBACK'?'ROLLBACK TO SAVEPOINT q':sql,args)})};
  const service=new QuestService(nested);
  await assert.rejects(service.claim(account.id,second,'ff-quest',0),/quest_choice_required/);
  await assert.rejects(service.claim(account.id,second,'ff-quest',0,null,'ssj'),/quest_choice_required/);
  await service.claim(account.id,second,'ff-quest',0,null,'ssjb-kaioken');
  assert.deepEqual(await owned(second),['ssjb-kaioken']);

  // Kto i tak nic nie dostanie, odbiera etap bez wyboru: ma już jedną z form albo jest innej rasy.
  const offered=async id=>(await service.catalog(account.id,id)).find(q=>q.id==='ff-quest').rewards.map(x=>x.replaces);
  await startQuest(first);
  assert.deepEqual(await offered(first),[undefined,undefined]);
  await service.claim(account.id,first,'ff-quest',0);
  assert.deepEqual(await owned(first),['ssjb-perfect']);
  const other=await hero(2,'majin');
  await startQuest(other);
  await service.claim(account.id,other,'ff-quest',0);
  assert.deepEqual(await owned(other),[]);

  // Stary quest przypięty do rewizji bez ssjb-*: nie oddaje SSJ Blue temu, kto ma już formę SSB.
  const {rows:[old]}=await c.query("INSERT INTO content_revisions(schema_version) VALUES(1) RETURNING id");
  await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique','ssjb',$2::jsonb)",[old.id,JSON.stringify(after.raw.ssjb)]);
  assert.equal((await unlockQuestTechnique(c,{characterId:second,revisionId:old.id,techniqueId:'ssjb',amount:1})).unlocked,false);
  assert.deepEqual(await owned(second),['ssjb-kaioken']);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
