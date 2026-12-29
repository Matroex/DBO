import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {defaultKnowledgeRules} from '../src/content/knowledge-rules.mjs';
import {buildKnowledge} from '../src/content/knowledge-index.mjs';
import {groupBossDefaults,groupBossStats} from '../src/content/world-boss-rules.mjs';

test('published knowledge is isolated from drafts, shows drops as words and follows the creator after publication',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const runtime=await createWorldRuntime(pool);
 const server=makeServer({pool,worldRuntimeAdapters:runtime.adapters,adminEditors:true,worldEditorInitial:runtime.initialSnapshot}).listen(0,'127.0.0.1');
 let draftId;
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const password='test-password';
  const post=(path,body,token)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const account=async prefix=>{
   const login=prefix+randomBytes(6).toString('hex');
   assert.equal((await post('/api/v1/auth/register',{login,password,acceptTerms:true})).status,201);
   const session=await post('/api/v1/auth/login',{login,password});assert.equal(session.status,200);
   return {login,token:(await session.json()).token};
  };
  const {token}=await account('knowledge_'),admin=await account('kadmin_');
  await pool.query("INSERT INTO account_roles(account_id,role) SELECT id,'admin' FROM accounts WHERE login=$1",[admin.login]);
  const get=path=>fetch(base+path,{headers:{Authorization:'Bearer '+token}});
  const json=async path=>{const r=await get(path);assert.equal(r.status,200,path);return r.json();};
  const status=await json('/api/v1/runtime');
  assert.equal(status.databaseReady,true);assert.equal(status.modules.knowledge,'enabled');
  const {rows:[published]}=await pool.query("SELECT id,schema_version FROM content_revisions WHERE status='published'");
  const {rows:[draft]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) VALUES($1,$2) RETURNING id',[published.schema_version,published.id]);draftId=draft.id;
  await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item','knowledge-private-test',$2)",[draftId,JSON.stringify({name:'Knowledge Private Fixture',slot:'bron',qualityIds:['common'],stackable:false})]);
  assert.deepEqual((await json('/api/v1/knowledge?kind=item&q=Knowledge%20Private%20Fixture')).entries,[]);
  const races=(await json('/api/v1/knowledge?kind=race')).entries;
  assert.ok(races.some(x=>x.id==='saiyan'&&x.creationEnabled));assert.ok(races.some(x=>x.id==='majin'&&!x.creationEnabled));
  await pool.query('DELETE FROM content_definitions WHERE revision_id=$1',[draftId]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draftId]);draftId=null;

  // Prawdziwa zmigrowana treść: źródła kodu i treści, linki w obie strony, żadnych szans liczbowych.
  const mobs=await json('/api/v1/knowledge?kind=enemy&q=&from=1&to=5');
  assert.ok(mobs.entries.length>0);
  const {entry:mob}=await json('/api/v1/knowledge?kind=enemy&id=enemy:forest:mob:0');
  assert.ok(mob.hp>0&&mob.attack>0&&mob.exp>0&&mob.gold>0);
  const glove=mob.drops.find(d=>d.id==='pvp-saiyan-1-rekawice');
  assert.equal(glove.word,'rzadko');
  const {entry:item}=await json('/api/v1/knowledge?kind=item&id='+glove.id);
  assert.ok(item.sources.some(s=>s.path.some(p=>p.id===mob.id)));
  const common=await json('/api/v1/knowledge?kind=common');
  assert.ok(common.layers.length>0);
  const strip=({stats,description,upgrades,...x})=>x;
  const noNumbers=value=>assert.doesNotMatch(JSON.stringify(value),/pct|chance|weight|%/i);
  noNumbers(common);noNumbers(mobs);noNumbers(mob);noNumbers(strip(item));
  // Ulepszenia to nie drop: szansa jest liczbą jak u kowala, materiały są linkami.
  const steps=item.upgrades.groups[0].steps;
  assert.equal(steps[0].level,1);assert.equal(typeof steps[0].chance,'number');assert.ok(steps.some(x=>x.materials.some(m=>m.id)));
  // Każdy bonus z przedmiotów opublikowanej treści ma opis.
  const {rows:content}=await pool.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1',[published.id]);
  const full=buildKnowledge(content);
  assert.deepEqual(full.undescribed,[]);
  // Sety +10 ras: każdy ma ulepszenia, a zestaw 500 nie ma końca poziomów.
  const raceSets=[...full.items.keys()].filter(id=>/^(nameczanin|majin|demon-mrozu)-/.test(id));
  assert.ok(raceSets.length>=81,String(raceSets.length));
  assert.deepEqual(raceSets.filter(id=>!full.upgrade(id)),[]);
  assert.equal(full.upgrade('majin-500-zbroja').endless,true);
  const potions=(await json('/api/v1/knowledge?kind=bonus&dept=efekty')).entries.map(e=>e.id);
  assert.deepEqual(['red','blue','green','purple'].filter(c=>!potions.includes('effect:zen-bean-'+c)),[]);
  const bonuses=await json('/api/v1/knowledge?kind=bonus&dept=atak');
  assert.ok(bonuses.entries.some(e=>e.id==='critChance'));
  assert.ok((await json('/api/v1/knowledge?kind=bonus&id=critChance')).entry.rows.length>0);

  // Okna gry („Możliwy drop”, World Bossowie) też dają słowo zamiast procentu.
  const made=await post('/api/v1/characters',{name:'Kb'+randomBytes(5).toString('hex'),raceId:'saiyan'},token);assert.equal(made.status,201);
  const characterId=(await made.json()).id;
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'forest',100,100,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='forest',position_x=100,position_y=100",[characterId]);
  // Zmigrowani bossowie nie mają jeszcze łupu; dostają go w kreatorze niżej.
  const windows=async(required=1)=>{
   const of=path=>json('/api/v1/characters/'+characterId+'/'+path);
   const {map}=await of('world-map');
   const lists=[map.encounters.flatMap(e=>e.drops??[]),(await of('world-bosses')).bosses.flatMap(b=>b.loot),(await of('group-bosses')).bosses.flatMap(b=>b.loot)];
   for(const [i,list] of lists.entries()){
    if(i<required)assert.ok(list.length>0,'lista '+i);
    noNumbers(list);
    for(const drop of list)assert.deepEqual(Object.keys(drop).filter(k=>!['id','itemId','name','image','quantity'].includes(k)),['word']);
   }
   return lists.flat().map(d=>d.word);
  };
  const names=defaultKnowledgeRules().words.map(w=>w.name);
  assert.ok((await windows()).every(w=>names.includes(w)));

  // Zmiana w kreatorze: widoczna dopiero po publikacji.
  const studio='/api/v1/gm/content-studio';
  const ok=async(path,body)=>{
   const r=body?await post(path,body,admin.token):await fetch(base+path,{headers:{Authorization:'Bearer '+admin.token}});
   const result=await r.json();assert.ok(r.status<300,path+' -> '+r.status+' '+JSON.stringify(result).slice(0,1000));return result;
  };
  const work=await ok(studio+'/draft',{expectedPublishedId:published.id});
  const before=work.definitions.find(d=>d.kind==='combat_rules'&&d.id==='knowledge')?.data??defaultKnowledgeRules();
  const after={...before,words:before.words.map(w=>({...w,name:'K '+w.name})),hiddenItems:[glove.id],hiddenEnemies:['enemy:forest:mob:1'],texts:{...before.texts,enemies:'Opis z kreatora'},bonuses:{critChance:{text:'Opis krytyka z kreatora'}}};
  await ok(studio+'/edit',{revisionId:work.revision.id,kind:'combat_rules',id:'knowledge',expectedData:before,data:after});
  assert.equal((await get('/api/v1/knowledge?kind=item&id='+glove.id)).status,200,'szkic niewidoczny');
  for(const id of ['world_bosses','group_bosses']){
   const rules=work.definitions.find(d=>d.kind==='combat_rules'&&d.id===id).data;
   // Treść z migracji nie ma bossów grupowych, więc dodajemy jednego.
   const added={id:'kb-group',name:'Boss Grupowy',image:'assets/ui/moby/przeciwnik-domyslny.webp',...groupBossDefaults,stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:1000,attack:1},maps:[]};
   const bosses=(rules.bosses.length?rules.bosses:[added]).map(b=>({...b,loot:[{itemId:'dragon-ball-dust',weight:1,quantity:1}]}));
   await ok(studio+'/edit',{revisionId:work.revision.id,kind:'combat_rules',id,expectedData:rules,data:{...rules,bosses}});
  }
  const report=await ok(studio+'/release-review',{revisionId:work.revision.id,includeMaps:false});
  await ok(studio+'/publish',{revisionId:work.revision.id,expectedPublishedId:published.id,expectedFingerprint:report.fingerprint});
  assert.equal((await get('/api/v1/knowledge?kind=item&id='+glove.id)).status,404);
  assert.equal((await get('/api/v1/knowledge?kind=enemy&id=enemy:forest:mob:1')).status,404);
  assert.equal(JSON.stringify(await json('/api/v1/knowledge?kind=enemy&id=enemy:forest:mob:0')).includes(glove.id),false);
  assert.equal((await json('/api/v1/knowledge?kind=enemy')).text,'Opis z kreatora');
  assert.equal((await json('/api/v1/knowledge?kind=bonus&id=critChance')).entry.text,'Opis krytyka z kreatora');
  // Stojący boss grupowy trzyma łup z chwili pojawienia się.
  await pool.query('DELETE FROM group_boss_state');
  assert.ok((await windows(3)).every(w=>w.startsWith('K ')),'słowa z kreatora także w oknach gry');

  assert.equal((await post('/api/v1/auth/logout',{},token)).status,200);
  assert.equal((await get('/api/v1/knowledge')).status,401);
 }finally{
  try{if(draftId){await pool.query('DELETE FROM content_definitions WHERE revision_id=$1',[draftId]);await pool.query('DELETE FROM content_revisions WHERE id=$1',[draftId]);}}
  finally{await new Promise(resolve=>server.close(resolve));await pool.end();}
 }
});
