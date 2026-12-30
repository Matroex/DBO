import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';
import {advanceKaio,kaioKinds} from '../src/battle/kaio-game.mjs';
import {botRun} from './kaio-bot.mjs';

const step=requirement=>({mapId:'centralForest',dialog:requirement,button:'Dalej',requirement,target:'',count:1,game:{seconds:60,speed:100},rewards:[{type:'gold',amount:50}],point:{x:1,y:1}});

test('a minigame step is cleared only by moves the server replays in real time; a lost try can be repeated',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 const [{id:base}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
 const [{id:revision}]=await sql('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[base]);
 await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND kind<>'quest'",[revision,base]);
 await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest','kaio',$2)",[revision,{id:'kaio',name:'Kaio',mapId:'centralForest',steps:kaioKinds.map(step)}]);
 await sql("UPDATE content_revisions SET status='archived' WHERE id=$1",[base]);
 await sql("UPDATE content_revisions SET status='published' WHERE id=$1",[revision]);
 const suffix=Date.now().toString(36),account=await new AuthService(pool).register('kaio_'+suffix,'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Kaio '+suffix,raceId:'saiyan'});
 await sql("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
 await sql("INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,'kaio',$2)",[hero,revision]);
 const quests=new QuestService(pool);
 const start=index=>quests.climbStart(account.id,hero,'kaio',index);
 const tick=(index,session,from,inputs)=>quests.climbTick(account.id,hero,'kaio',index,session.sessionId,from,inputs);
 const claim=index=>quests.claim(account.id,hero,'kaio',index);
 const age=session=>sql("UPDATE character_tower_sessions SET started_at=clock_timestamp()-interval '10 minutes' WHERE session_id=$1",[session.sessionId]);
 async function send(index,session,inputs){
  let state=session.state;
  for(let at=0;at<inputs.length&&!state.cleared;at+=100)({state}=await tick(index,session,state.tick,inputs.slice(at,at+100)));
  return state;
 }

 for(const [index,kind] of kaioKinds.entries()){
  // Samo żądanie odbioru niczego nie zalicza, także po samym rozpoczęciu gry.
  await assert.rejects(claim(index),/quest_requirement_unmet/,kind);
  const first=await start(index);
  assert.deepEqual([first.state.kind,first.state.limit],[kind,1500]);
  await assert.rejects(claim(index),/quest_requirement_unmet/,kind);
  // Wygrywające ruchy wysłane od razu są szybsze niż zegar serwera.
  const tooFast=botRun(first.state).inputs;
  await assert.rejects(tick(index,first,0,tooFast.slice(0,100)),/climb_tick_conflict/,kind);
  // Przegrana: czas mija, nic nie dochodzi do licznika.
  await age(first);
  const lost=await send(index,first,Array(1500).fill(0));
  assert.deepEqual([lost.over,lost.cleared],[true,false],kind);
  await assert.rejects(claim(index),/quest_requirement_unmet/,kind);
  // Powtórka od razu, bez kary; stara sesja już nie działa.
  const second=await start(index);
  await age(second);
  await assert.rejects(tick(index,first,1500,[0]),/climb_session_conflict/,kind);
  const win=botRun(second.state);
  assert.equal(win.state.cleared,true,kind);
  assert.deepEqual(await send(index,second,win.inputs),win.inputs.reduce(advanceKaio,second.state),kind);
  await assert.rejects(start(index),/quest_step_conflict/,kind);
  await claim(index);
 }
 const [progress]=await sql('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1',[hero]);
 assert.equal(progress.completed,true);
});
