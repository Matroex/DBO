import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService} from '../src/content/quest-service.mjs';

const step=(dialog,extra={})=>({mapId:'centralForest',dialog,button:'Dalej',requirement:'none',target:'',count:1,rewards:[],point:{x:1,y:1},...extra});
const quest=(name,steps,extra={})=>({name,mapId:'centralForest',steps,...extra});

// [M20] Zapytanie katalogu filtruje mapę i etap w SQL; gracz ma widzieć to samo co przy filtrze w JS.
test('quest catalog: pinned revisions, current step, other maps and names from them',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const sql=async(text,params)=>(await pool.query(text,params)).rows;
  const [{id:base}]=await sql("SELECT id FROM content_revisions WHERE status='published'");
  async function revision(quests){
   const [{id}]=await sql('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[base]);
   await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2 AND kind<>'quest'",[id,base]);
   for(const [questId,data] of Object.entries(quests))await sql("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'quest',$2,$3)",[id,questId,{id:questId,...data}]);
   return id;
  }
  async function publish(id){
   await sql("UPDATE content_revisions SET status='archived' WHERE status='published'");
   await sql("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
  }
  const away=extra=>step('daleko',{mapId:'forest',...extra});
  const old=await revision({
   pinned:quest('Przypięty',[step('p0'),step('stary dialog',{point:{x:10,y:10}})]),
   removed:quest('Usunięty z nowej wersji',[step('nadal mój')]),
   'pinned-away':quest('Etap gdzie indziej',[step('a0'),away()]),
   'pinned-back':quest('Etap tutaj',[step('b0'),step('wrócił')],{mapId:'forest'}),
   done:quest('Ukończony',[step('koniec')]),
   'far-started':quest('Stara nazwa z daleka',[away()]),
   'island-krillin':quest('Krillin',[step('walka',{enemy:{name:'Pierwszy'}}),step('po walce')]),
   'only-old':quest('Tylko w archiwum',[step('nie pokazuj')]),
  });
  await publish(old);
  const current=await revision({
   pinned:quest('Przypięty',[step('p0'),step('nowy dialog',{point:{x:20,y:30,label:'nowe miejsce'}})]),
   'pinned-away':quest('Etap gdzie indziej',[step('a0'),step('już tutaj')]),
   'pinned-back':quest('Etap tutaj',[away(),away()],{mapId:'forest'}),
   done:quest('Ukończony',[step('koniec')]),
   'far-started':quest('Nowa nazwa z daleka',[away()]),
   'far-fresh':quest('Świeży z daleka',[away()]),
   'island-krillin':quest('Krillin',[step('walka',{enemy:{name:'Inny'}}),step('po walce')]),
   fresh:quest('Nowy',[step('cześć'),step('dalszy etap')]),
   'no-step-map':quest('Mapa z questa',[step('z mapy questa',{mapId:undefined})]),
   'needs-started':quest('Wymaga rozpoczętego',[step('',{requirement:'quest',requiredQuestId:'far-started'})]),
   'needs-fresh':quest('Wymaga nierozpoczętego',[step('',{requirement:'quest',requiredQuestId:'far-fresh'})]),
   'needs-missing':quest('Wymaga nieistniejącego',[step('',{requirement:'quest',requiredQuestId:'only-old'})]),
   gated:quest('Po ukończonym',[step('otwarty')],{legacyPrerequisite:{kind:'done',stage:1}}),
   locked:quest('Przed ukończeniem',[step('zamknięty')],{legacyPrerequisite:{kind:'far-started'}}),
  });
  await publish(current);
  // Szkic kreatora nie należy do katalogu.
  await revision({draft:quest('Szkic',[step('nie pokazuj')])});

  const suffix=Date.now().toString(36),account=await new AuthService(pool).register('qc_'+suffix,'test-password');
  const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Qc '+suffix,raceId:'saiyan'});
  for(const [questId,stepIndex,completed] of [['pinned',1,false],['removed',0,false],['pinned-away',1,false],['pinned-back',1,false],['done',1,true],['far-started',0,false],['island-krillin',1,false]])
   await sql('INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index,completed) VALUES($1,$2,$3,$4,$5)',[hero,questId,old,stepIndex,completed]);
  const quests=new QuestService(pool);
  const at=async mapId=>{
   await sql('INSERT INTO character_world_location(character_id,map_id) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET map_id=$2',[hero,mapId]);
   return new Map((await quests.catalog(account.id,hero)).map(q=>[q.id,q]));
  };

  const here=await at('centralForest');
  assert.deepEqual([...here.keys()].sort(),['fresh','gated','island-krillin','needs-fresh','needs-missing','needs-started','no-step-map','pinned','pinned-back','removed']);
  const pinned=here.get('pinned');
  assert.deepEqual([pinned.started,pinned.stepIndex,pinned.dialog,pinned.point.x,pinned.point.y,pinned.point.label],[true,1,'stary dialog',20,30,'nowe miejsce']);
  assert.deepEqual([here.get('pinned-back').dialog,here.get('pinned-back').mapId],['wrócił','centralForest']);
  assert.deepEqual([here.get('fresh').started,here.get('fresh').stepIndex,here.get('fresh').dialog],[false,0,'cześć']);
  assert.deepEqual(here.get('island-krillin').enemy,{name:'Pierwszy'});
  assert.equal(here.get('needs-started').requiredQuestName,'Stara nazwa z daleka');
  assert.equal(here.get('needs-fresh').requiredQuestName,'Świeży z daleka');
  assert.equal(here.get('needs-missing').requiredQuestName,null);

  const forest=await at('forest');
  assert.deepEqual([...forest.keys()].sort(),['far-fresh','far-started','pinned-away']);
  assert.deepEqual([forest.get('pinned-away').stepIndex,forest.get('pinned-away').dialog],[1,'daleko']);
 }finally{await pool.end();}
});
