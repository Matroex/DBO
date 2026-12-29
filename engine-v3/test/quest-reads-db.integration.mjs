import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {QuestService,recordQuestKill} from '../src/content/quest-service.mjs';
import {grantItem} from '../src/inventory/repository.mjs';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {createPlayerApi} from '../src/client/player-api.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {makeServer} from '../src/server.mjs';

// [M21] Odczyty questów nie biorą blokady postaci. Zapis (otwarcie przedłużonego questa) dalej ją bierze.
const step=(dialog,extra={})=>({mapId:'centralForest',dialog,button:'Dalej',requirement:'none',target:'',count:1,rewards:[],point:{x:1,y:1},...extra});
const delivery=step('oddaj pas',{requirement:'item',target:'starter-white-belt',rewards:[{type:'gold',amount:100},{type:'item',item:'starter-red-staff',amount:1}]});
const hunt=step('poluj',{requirement:'kill',target:'Wilk',count:5});
const short={delivery:{name:'Dostawa',mapId:'centralForest',steps:[delivery]},hunt:{name:'Polowanie',mapId:'centralForest',steps:[hunt]}};
const long={...short,delivery:{...short.delivery,steps:[delivery,step('ciąg dalszy')]}};

async function world(t){
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:12});t.after(()=>pool.end());
 const sql=async(text,params)=>(await pool.query(text,params)).rows;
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
 let n=0;
 async function player(revisionId){
  const suffix=Date.now().toString(36)+'_'+(n++),account=await new AuthService(pool).register('qr_'+suffix,'test-password');
  const {id:hero}=await new CharacterService(pool).create(account.id,{name:'Qr '+suffix,raceId:'saiyan'});
  await sql("INSERT INTO character_world_location(character_id,map_id) VALUES($1,'centralForest') ON CONFLICT(character_id) DO UPDATE SET map_id='centralForest'",[hero]);
  for(const questId of ['delivery','hunt'])await sql('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,questId,revisionId]);
  const c=await pool.connect();
  try{await c.query('BEGIN');await grantItem(c,{characterId:hero,revisionId,definitionId:'starter-white-belt',qualityId:'common',quantity:1,capacity:100});await c.query('COMMIT');}
  finally{c.release();}
  return [account.id,hero];
 }
 const progress=async hero=>(await sql("SELECT revision_id,step_index,completed FROM character_quest_progress WHERE character_id=$1 AND quest_id='delivery'",[hero]))[0];
 return {pool,sql,revision,publish,player,progress};
}
const inTime=(promise,what)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(what+' czeka na blokadę postaci')),5000);})]).finally(()=>clearTimeout(timer));};

test('quest reads do not wait for a transaction that holds the character row',async t=>{
 const {pool,revision,publish,player}=await world(t),current=await revision(short);await publish(current);
 const [account,hero]=await player(current),quests=new QuestService(pool);
 const holder=await pool.connect();
 try{
  await holder.query('BEGIN');await holder.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero]);
  for(const name of ['list','catalog','pickups','techniques'])await inTime(quests[name](account,hero),name);
 }finally{await holder.query('ROLLBACK');holder.release();}
 await assert.rejects(quests.list('00000000-0000-0000-0000-000000000000',hero),{message:'character_missing'});
});

test('an extended quest reopens on the first read: after publication and after finishing the old version later',async t=>{
 const {pool,revision,publish,player,progress}=await world(t),old=await revision(short);await publish(old);
 const finished=[await player(old),await player(old)],late=await player(old),quests=new QuestService(pool);
 for(const [account,hero] of finished)await quests.claim(account,hero,'delivery',0);
 const next=await revision(long);await publish(next);

 const [first,second]=finished;
 assert.equal((await quests.catalog(...first)).find(q=>q.id==='delivery').dialog,'ciąg dalszy');
 assert.deepEqual(await progress(first[1]),{revision_id:next,step_index:1,completed:false});
 const listed=(await quests.list(...second)).find(q=>q.quest_id==='delivery');
 assert.deepEqual([listed.completed,listed.step_index,listed.total_steps],[false,1,2]);

 // Przypięty do starej wersji, ukończony już po publikacji: bez kolejnej publikacji też się otwiera.
 await quests.claim(...late,'delivery',0);
 assert.equal((await quests.catalog(...late)).find(q=>q.id==='delivery').dialog,'ciąg dalszy');
});

test('a read is one snapshot when a claim commits in the middle of it',async t=>{
 const {pool,revision,publish,player}=await world(t),current=await revision(short);await publish(current);
 const ids=await player(current),writer=new QuestService(pool);
 let claimed=0;
 // Odbiór nagrody wchodzi między odczyt postępu a odczyt plecaka w katalogu.
 const reader=new QuestService({connect:async()=>{
  const c=await pool.connect();
  return {release:()=>c.release(),query:async(text,params)=>{
   if(!claimed&&String(text).includes('FROM inventory_items')){claimed++;await inTime(writer.claim(...ids,'delivery',0),'claim');}
   return c.query(text,params);
  }};
 }});
 const before=(await writer.catalog(...ids)).find(q=>q.id==='delivery');
 const during=(await reader.catalog(...ids)).find(q=>q.id==='delivery');
 assert.equal(claimed,1);
 assert.deepEqual(during,before);
 assert.equal((await writer.catalog(...ids)).find(q=>q.id==='delivery'),undefined);
});

test('reads alongside claim, kill progress and publication neither lose nor double anything',async t=>{
 const {pool,sql,revision,publish,player,progress}=await world(t),quests=new QuestService(pool);
 async function kill(hero){
  const c=await pool.connect();
  try{await c.query('BEGIN');await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero]);await recordQuestKill(c,{characterId:hero,mapId:'centralForest',enemyName:'Wilk'});await c.query('COMMIT');}
  catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 for(let round=0;round<12;round++){
  const old=await revision(short);await publish(old);
  const ids=await player(old),[,hero]=ids,next=await revision(long);
  const reads=()=>[quests.list(...ids),quests.catalog(...ids),quests.pickups(...ids),quests.techniques(...ids)];
  const later=async action=>{await new Promise(r=>setTimeout(r,round*3));return action();};
  await Promise.all([...reads(),later(()=>publish(next)),later(()=>quests.claim(...ids,'delivery',0)),later(()=>kill(hero)),...reads().map(p=>p.then(()=>Promise.all(reads())))]);
  const [listed]=await Promise.all([quests.list(...ids),quests.catalog(...ids)]);
  assert.deepEqual(await progress(hero),{revision_id:next,step_index:1,completed:false},'runda '+round);
  assert.equal(listed.find(q=>q.quest_id==='hunt').counter,'1');
  const count=async(text)=>(await sql(text,[hero]))[0].n;
  assert.equal(await count("SELECT count(*)::int AS n FROM character_quest_step_claims WHERE character_id=$1"),1);
  assert.equal(await count("SELECT COALESCE(sum(delta),0)::int AS n FROM wallet_ledger WHERE character_id=$1 AND reason='quest_reward'"),100);
  assert.equal(await count("SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id='starter-red-staff'"),1);
  assert.equal(await count("SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id='starter-white-belt'"),0);
 }
});

// Katalog liczy postęp misji, który dopiero dopisują zaległe rozliczenia. Komplet po odświeżeniu musi je już widzieć.
test('a screen load shows the rewards that pending settlements have just made ready',async t=>{
 const {pool,sql,revision,publish,player}=await world(t);
 const current=await revision({...short,
  spirit:{name:'Duch',mapId:'centralForest',steps:[step('medytuj',{requirement:'spirit-point',count:1})]},
  train:{name:'Trening',mapId:'centralForest',steps:[step('ćwicz',{requirement:'training',count:1})]}});
 await publish(current);
 const server=makeServer({pool,worldRuntimeAdapters:(await createWorldRuntime(pool)).adapters});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 // Rozliczające żądania docierają później niż reszta, jak w wolnej sieci.
 const api=createPlayerApi({baseUrl:'http://127.0.0.1:'+server.address().port,fetchImpl:async(url,options)=>{
  if(/\/(spirit|training)$/.test(url))await sleep(300);
  return fetch(url,options);
 }});
 const ready=async(questId,prepare)=>{
  const [accountId,hero]=await player(current);
  await sql('INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,$2,$3)',[hero,questId,current]);
  await prepare(accountId,hero);
  const [{login}]=await sql('SELECT login FROM accounts WHERE id=$1',[accountId]);
  await api.login(login,'test-password');
  const [,screen]=await api.load(hero);
  return screen.catalog.find(q=>q.id===questId).requirementReady;
 };
 const past=hero=>sql("UPDATE training_jobs SET starts_at=starts_at-interval '3 hours',ends_at=ends_at-interval '3 hours' WHERE character_id=$1",[hero]);

 assert.equal(await ready('spirit',async(accountId,hero)=>{// Rozwój Duchowy odblokowuje pierwszy krok misji Roshiego.
  await sql("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'forest-roshi',$2,1)",[hero,current]);
  await new SpiritService(pool).start(accountId,hero,120);await past(hero);
  await sql("DELETE FROM character_quest_progress WHERE character_id=$1 AND quest_id='forest-roshi'",[hero]);
 }),true,'sesja ducha');
 assert.equal(await ready('train',async(accountId,hero)=>{
  await new TrainingService(pool).start(accountId,hero,'strength',1);await past(hero);
  await sql("INSERT INTO training_queue(character_id,attribute,hours) VALUES($1,'strength',1)",[hero]);
 }),true,'trening z kolejką');
});

test('a quest mutation waits for the transaction that holds the character row',async t=>{
 const {pool,sql,revision,publish,player}=await world(t),current=await revision(short);await publish(current);
 const [account,hero]=await player(current),quests=new QuestService(pool);
 await sql("DELETE FROM character_quest_progress WHERE character_id=$1 AND quest_id='hunt'",[hero]);
 const rows=async()=>(await sql("SELECT count(*)::int AS n FROM character_quest_progress WHERE character_id=$1 AND quest_id='hunt'",[hero]))[0].n;
 const holder=await pool.connect();
 let started,settled=false;
 try{
  // NO KEY UPDATE: klucz obcy nowego wiersza postępu przechodzi, więc zatrzymuje tylko blokada postaci w serwisie.
  // Przyjęcie misji, a nie odbiór: odbiór nagrody blokuje postać jeszcze w kilku innych miejscach.
  await holder.query('BEGIN');await holder.query('SELECT id FROM characters WHERE id=$1 FOR NO KEY UPDATE',[hero]);
  started=quests.start(account,hero,'hunt').finally(()=>{settled=true;});
  await sleep(700);
  assert.equal(settled,false);
  assert.equal(await rows(),0);
 }finally{await holder.query('ROLLBACK');holder.release();}
 await started;
 assert.equal(await rows(),1);
});

test('a quest read cannot write',async t=>{
 const {pool,revision,publish,player}=await world(t),current=await revision(short);await publish(current);
 const ids=await player(current);
 // Zapis wstrzyknięty w środek odczytu: baza ma go odrzucić, bo odczyt nie trzyma blokady postaci.
 const reader=new QuestService({connect:async()=>{
  const c=await pool.connect();
  return {release:()=>c.release(),query:async(text,params)=>{
   if(String(text).includes('FROM inventory_items'))await c.query('UPDATE characters SET level=level WHERE id=$1',[ids[1]]);
   return c.query(text,params);
  }};
 }});
 await assert.rejects(reader.catalog(...ids),{code:'25006'});
});
