import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService,recordQuestKill,recordQuestTraining,advanceLootQuests} from '../src/content/quest-service.mjs';

// [M23] Postęp czytany z bazy tylko dla bieżącego etapu: zabicia, boss, trening i łup aż po ostatni etap.
const step=(requirement,target,count=1,rewards=[])=>({mapId:'centralForest',dialog:requirement+' '+target,button:'Dalej',requirement,target,count,rewards,point:{x:1,y:1}});
const trail={name:'Szlak',mapId:'centralForest',steps:[
 step('kill','Wilk',3),
 step('boss','alfa'),
 step('training','',4),
 step('loot','kieł',1,[{type:'gold',amount:100}]),
 step('loot','pazur',1,[{type:'item',item:'starter-red-staff',amount:1},{type:'gold',amount:7}]),
]};

test('kill, boss, training and loot progress only the current step, through the last one',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});t.after(()=>pool.end());
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
 // [M23] Walka, trening i łup nie pobierają całej definicji questa: wynik z bazy nie może nieść tablicy `steps`.
 const lean=c=>({query:async(...args)=>{const out=await c.query(...args);assert.doesNotMatch(JSON.stringify(out.rows),/"steps":\[/,String(args[0]));return out;}});
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const out=await run(lean(c));await c.query('COMMIT');return out;}finally{c.release();}};
 async function revision(quests){
  const [{id:base}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
  const [{id}]=await sql('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[base]);
  await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND kind<>'quest'",[id,base]);
  for(const [questId,data] of Object.entries(quests))await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[id,questId,{id:questId,...data}]);
  return id;
 }
 // Jak publikacja kreatora: w jednej transakcji, więc odczyt zawsze widzi jakąś opublikowaną rewizję.
 async function publish(id){
  const c=await pool.connect();
  try{await c.query('BEGIN');await c.query("UPDATE content_revisions SET status='archived' WHERE status='published'");await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);await c.query('COMMIT');}
  finally{c.release();}
 }
 const current=await revision({trail});
 await publish(current);
 const suffix=Date.now().toString(36),account=await new AuthService(pool).register('qs_'+suffix,'test-password');
 const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Qs '+suffix,raceId:'saiyan'});
 await sql("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
 await sql('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,'trail',current]);

 const quests=new QuestService(pool);
 const kill=extra=>tx(c=>recordQuestKill(c,{characterId:hero,mapId:'centralForest',enemyName:'Wilk',variant:1,enemyId:'wilk',battleRevisionId:current,...extra}));
 const train=hours=>tx(c=>recordQuestTraining(c,{characterId:hero,hours}));
 const loot=(...ids)=>tx(c=>advanceLootQuests(c,hero,ids));
 const state=async()=>{
  const [p]=await sql('SELECT step_index,completed FROM character_quest_progress WHERE character_id=$1',[hero]);
  const counters=await sql('SELECT step_index,counter::int FROM character_quest_step_counters WHERE character_id=$1 ORDER BY 1',[hero]);
  return {step:p.step_index,completed:p.completed,counters:counters.map(r=>[r.step_index,r.counter])};
 };
 const gold=async()=>Number((await sql("SELECT coalesce(sum(balance),0) v FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero]))[0].v);
 const staffs=async()=>(await sql("SELECT coalesce(sum(quantity),0)::int v FROM inventory_items WHERE character_id=$1 AND definition_id='starter-red-staff'",[hero]))[0].v;
 const startGold=await gold(),startStaffs=await staffs();

 // Etap 0: łup i trening z późniejszych etapów nie liczą się, licznik zabić ma sufit.
 await train(4);await loot('kieł','pazur');
 assert.deepEqual(await state(),{step:0,completed:false,counters:[]});
 assert.equal(await kill({amount:2}),1);
 assert.equal(await kill({amount:5}),1);
 assert.equal(await kill({}),0);
 assert.deepEqual(await state(),{step:0,completed:false,counters:[[0,3]]});
 await quests.claim(account.id,hero,'trail',0);

 assert.equal(await kill({}),0);
 assert.equal(await kill({bossId:'alfa'}),1);
 await quests.claim(account.id,hero,'trail',1);

 await train(3);await train(3);
 assert.deepEqual(await state(),{step:2,completed:false,counters:[[0,3],[1,1],[2,4]]});
 await quests.claim(account.id,hero,'trail',2);

 await loot('pazur');
 assert.equal((await state()).step,3);
 await loot('kieł');
 assert.deepEqual([(await state()).step,await gold()-startGold,await staffs()-startStaffs],[4,100,0]);
 await loot('pazur');
 const done=await state();
 assert.deepEqual([done.step,done.completed,await gold()-startGold,await staffs()-startStaffs],[5,true,107,1]);
 await loot('kieł','pazur');await train(4);
 assert.equal(await kill({bossId:'alfa'}),0);
 assert.deepEqual([await state(),await gold()-startGold,await staffs()-startStaffs],[done,107,1]);
});
