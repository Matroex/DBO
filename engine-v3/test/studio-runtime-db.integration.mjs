import {lockWorldGameplay} from '../src/battle/world-gameplay-lock.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards,auditPendingCraftRewards} from '../src/content/studio-runtime-compatibility.mjs';
test('runtime compatibility SQL recognizes both equipment sets and missing content',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  // Isolate the audit fixtures from unrelated integration-test characters.
  await c.query('CREATE TEMP TABLE inventory_items(definition_id text,quality_id text,quantity bigint,equipment_slot text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE market_offers(definition_id text,quality_id text,quantity bigint,status text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_mail(attachment jsonb,claimed_at timestamptz) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_techniques(technique_id text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE characters(race_id text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(quest_id text,completed boolean DEFAULT false) ON COMMIT DROP');
  const revision=randomUUID();
  // Konta admin z innych testów mają już tytuł Twórca (migracja 140), więc atrapa zawartości też go zna.
  for(const title of ['title-tworca','title-zeno','title-bog-swiatow','title-bog-zniszczenia'])await c.query("INSERT INTO content_definitions VALUES($1,'item',$2,'{\"slot\":\"tytul\",\"stackable\":false,\"qualityIds\":[\"common\"],\"base\":{}}')",[revision,title]);
  await c.query("INSERT INTO content_definitions VALUES($1,'item','weapon',$2),($1,'race','saiyan','{}'),($1,'technique','beam','{}'),($1,'quest','journey','{}')",[revision,JSON.stringify({slot:'bron',stackable:false,qualityIds:['common']})]);
  await c.query("INSERT INTO inventory_items VALUES('weapon','common',1,'main:bron'),('weapon','common',1,'pvp:bron')");
  await c.query("INSERT INTO characters VALUES('saiyan')");
  await c.query("INSERT INTO character_techniques VALUES('beam')");
  await c.query("INSERT INTO character_quest_progress VALUES('journey')");
  assert.deepEqual(await auditPersistedItems(c,revision),{ok:true,issues:[]});
  assert.deepEqual(await auditPersistedIdentities(c,revision),{ok:true,issues:[]});
  await c.query("INSERT INTO inventory_items VALUES('weapon','common',1,'pvp:pas')");
  await c.query("INSERT INTO market_offers VALUES('weapon','rare',1,'open'),('missing','common',1,'sold')");
  await c.query("INSERT INTO character_mail VALUES($1,NULL),($2,now())",[JSON.stringify({definitionId:'weapon',qualityId:'common',quantity:0}),JSON.stringify({definitionId:'missing',qualityId:'common',quantity:1})]);
  await c.query("INSERT INTO character_techniques VALUES('missing-beam')");
  const items=await auditPersistedItems(c,revision);
  assert.equal(items.ok,false);
  assert.deepEqual(items.issues.map(i=>i.reason).sort(),['invalid_equipment_slot','invalid_quantity','missing_quality']);
  assert.deepEqual((await auditPersistedIdentities(c,revision)).issues,[{kind:'technique',definition_id:'missing-beam',affected:'1'}]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('pending tournament chest quality must survive catalog restoration',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE tournaments(id uuid,category text,revision_id uuid,finished_at timestamptz) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID();
  const chest='turniej-skrzynka-mala';
  const item={slot:'uzytkowy',stackable:true,qualityIds:['common','rare'],defaultQualityId:'rare'};
  await c.query("INSERT INTO content_definitions VALUES($1,'item',$3,$4),($2,'item',$3,$4)",[old,next,chest,JSON.stringify(item)]);
  await c.query("INSERT INTO tournaments VALUES($1,'1-20',$2,NULL),($3,'51-100',$2,now())",[randomUUID(),old,randomUUID()]);
  assert.deepEqual(await auditPendingTournamentRewards(c,next),{ok:true,issues:[]});
  await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1",[next,JSON.stringify({...item,qualityIds:['common'],defaultQualityId:'common'})]);
  const report=await auditPendingTournamentRewards(c,next);
  assert.equal(report.ok,false);
  assert.deepEqual(report.issues,[{source:'tournament',definition_id:chest,quality_id:'rare',reason:'missing_pending_reward',affected:'1'}]);
  await c.query("UPDATE tournaments SET finished_at=now()");
  assert.deepEqual(await auditPendingTournamentRewards(c,next),{ok:true,issues:[]});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('active battles preserve pinned item catalogs across revision changes',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE active_world_battles(revision_id uuid,status text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID();
  const item={slot:'materiał',stackable:true,qualityIds:['common','rare'],defaultQualityId:'rare'};
  await c.query("INSERT INTO content_definitions VALUES($1,'item','loot',$3),($2,'item','loot',$3),($1,'enemy','mob','{}')",[old,next,JSON.stringify(item)]);
  await c.query("INSERT INTO active_world_battles VALUES($1,'running'),($1,'running')",[old]);
  assert.deepEqual(await auditActiveBattleCatalogs(c,next),{ok:true,issues:[]});
  await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1",[next,JSON.stringify({...item,qualityIds:['common'],defaultQualityId:'common'})]);
  assert.deepEqual(await auditActiveBattleCatalogs(c,next),{ok:false,issues:[{source:'active_battle',definition_id:'loot',quality_id:'rare',reason:'missing_pinned_item',affected:'1'}]});
  await c.query("DELETE FROM content_definitions WHERE revision_id=$1",[next]);
  assert.equal((await auditActiveBattleCatalogs(c,next)).ok,false);
  await c.query("UPDATE active_world_battles SET status='finished'");
  assert.deepEqual(await auditActiveBattleCatalogs(c,next),{ok:true,issues:[]});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('remaining quest rewards retain pinned qualities and technique identities',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE character_quest_progress(revision_id uuid,quest_id text,step_index integer,completed boolean) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID();
  const item={slot:'materiał',stackable:true,qualityIds:['common','rare'],defaultQualityId:'rare'};
  const quest={steps:[{rewardType:'item',rewardItem:'already-claimed'},{rewards:[{type:'item',item:'future-item',amount:1},{type:'technique-unlock',item:'future-beam',amount:1}]},{rewardType:'item',rewardItem:'legacy-reward',rewardAmount:1}]};
  await c.query("INSERT INTO content_definitions VALUES($1,'quest','journey',$3),($1,'item','future-item',$4),($2,'item','future-item',$4),($1,'item','legacy-reward',$4),($2,'item','legacy-reward',$4),($2,'technique','future-beam','{}')",[old,next,JSON.stringify(quest),JSON.stringify(item)]);
  await c.query("INSERT INTO character_quest_progress VALUES($1,'journey',1,false)",[old]);
  assert.deepEqual(await auditPendingQuestRewards(c,next),{ok:true,issues:[]});
  await c.query("DELETE FROM content_definitions WHERE revision_id=$1 AND definition_id IN ('future-beam','legacy-reward')",[next]);
  await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND definition_id='future-item'",[next,JSON.stringify({...item,qualityIds:['common'],defaultQualityId:'common'})]);
  const result=await auditPendingQuestRewards(c,next);
  assert.equal(result.ok,false);
  assert.deepEqual(result.issues.map(r=>[r.definition_id,r.quality_id]),[['future-beam',null],['future-item','rare'],['legacy-reward','rare']]);
  assert.ok(result.issues.every(r=>r.source==='quest_reward'&&r.reason==='missing_pending_reward'));
  await c.query("UPDATE character_quest_progress SET completed=true");
  assert.deepEqual(await auditPendingQuestRewards(c,next),{ok:true,issues:[]});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('publication table lock fails immediately during concurrent gameplay writes and can be retried',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const writer=await pool.connect(),publisher=await pool.connect();
 try{
  await writer.query('BEGIN');
  await writer.query('LOCK TABLE inventory_items IN ROW EXCLUSIVE MODE');
  await publisher.query('BEGIN');
  await assert.rejects(publisher.query('LOCK TABLE inventory_items IN SHARE MODE NOWAIT'),e=>e.code==='55P03');
  await publisher.query('ROLLBACK');
  await writer.query('ROLLBACK');
  await publisher.query('BEGIN');
  await publisher.query('LOCK TABLE inventory_items IN SHARE MODE NOWAIT');
  await writer.query('BEGIN');
  await assert.rejects(writer.query('LOCK TABLE inventory_items IN ROW EXCLUSIVE MODE NOWAIT'),e=>e.code==='55P03');
  await writer.query('ROLLBACK');
  await publisher.query('COMMIT');
  await writer.query('BEGIN');
  await writer.query('LOCK TABLE inventory_items IN ROW EXCLUSIVE MODE NOWAIT');
  await writer.query('COMMIT');
 }finally{
  await writer.query('ROLLBACK');await publisher.query('ROLLBACK');
  writer.release();publisher.release();await pool.end();
 }
});

test('world publication and gameplay transactions exclude each other without blocking other players',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const a=await pool.connect(),b=await pool.connect(),p=await pool.connect();
 try{
  await a.query('BEGIN');await lockWorldGameplay(a);
  await b.query('BEGIN');await lockWorldGameplay(b);
  await p.query('BEGIN');
  await assert.rejects(p.query('LOCK TABLE character_world_location IN SHARE MODE NOWAIT'),e=>e.code==='55P03');
  await p.query('ROLLBACK');await a.query('COMMIT');await b.query('COMMIT');
  await p.query('BEGIN');await p.query('LOCK TABLE character_world_location IN SHARE MODE NOWAIT');
  await a.query('BEGIN');await assert.rejects(lockWorldGameplay(a),{message:'world_publication_busy'});
  await a.query('ROLLBACK');await p.query('COMMIT');
  await a.query('BEGIN');await lockWorldGameplay(a);await a.query('COMMIT');
 }finally{for(const c of [a,b,p]){try{await c.query('ROLLBACK');}finally{c.release();}}await pool.end();}
});

test('active world SQL follows approved ancestry and ignores unapproved candidates',async()=>{
 const {readActiveWorldPublication}=await import('../src/battle/world-published-catalog.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE world_editor_publication_head(singleton boolean,publication_id uuid) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE world_editor_publications(id uuid,revision_id uuid,previous_id uuid) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE world_editor_revisions(id uuid,snapshot jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE world_geometry_approvals(publication_id uuid,approved_map_ids text[]) ON COMMIT DROP');
  const ids=Array.from({length:8},()=>randomUUID()),[p1,p2,p3,other,r1,r2,r3,r4]=ids;
  await c.query("INSERT INTO world_editor_revisions VALUES($1,'{}'),($2,'{}'),($3,'{}'),($4,'{}')",[r1,r2,r3,r4]);
  await c.query('INSERT INTO world_editor_publications VALUES($1,$5,NULL),($2,$6,$1),($3,$7,$2),($4,$8,NULL)',ids);
  await c.query('INSERT INTO world_editor_publication_head VALUES(true,$1)',[p3]);
  await c.query("INSERT INTO world_geometry_approvals VALUES($1,ARRAY['laguna']),($2,ARRAY['unrelated'])",[p1,other]);
  assert.equal((await readActiveWorldPublication(c)).id,p1);
  await c.query("INSERT INTO world_geometry_approvals VALUES($1,ARRAY['laguna','forest'])",[p3]);
  assert.equal((await readActiveWorldPublication(c)).id,p3);
  await c.query('DELETE FROM world_geometry_approvals WHERE publication_id=ANY($1::uuid[])',[[p1,p3]]);
  assert.equal(await readActiveWorldPublication(c),null);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('content publication preserves already paid crafting results',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE craft_attempts(revision_id uuid,status text,result jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID(),item={slot:'chi',stackable:false,qualityIds:['common','rare']};
  await c.query("INSERT INTO content_definitions VALUES($1,'item','chi',$3),($2,'item','chi',$3)",[old,next,JSON.stringify(item)]);
  await c.query("INSERT INTO craft_attempts VALUES($1,'pending',$2),($1,'discarded',$3)",[old,JSON.stringify({definitionId:'chi'}),JSON.stringify({definitionId:'absent'})]);
  assert.deepEqual(await auditPendingCraftRewards(c,next),{ok:true,issues:[]});
  for(const incompatible of [{...item,qualityIds:['rare']},{...item,stackable:true},{...item,slot:'bron'}]){
   await c.query('UPDATE content_definitions SET data=$2 WHERE revision_id=$1',[next,JSON.stringify(incompatible)]);
   assert.deepEqual((await auditPendingCraftRewards(c,next)).issues,[{source:'craft_reward',definition_id:'chi',quality_id:'common',reason:'missing_pending_reward',affected:'1'}]);
  }
  await c.query('DELETE FROM content_definitions WHERE revision_id=$1',[next]);
  assert.equal((await auditPendingCraftRewards(c,next)).ok,false);
  await c.query("UPDATE craft_attempts SET status='claimed'");
  assert.deepEqual(await auditPendingCraftRewards(c,next),{ok:true,issues:[]});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('pending objective audit checks pinned quest steps against the proposed revision',async()=>{
 const {auditPendingQuestObjectives}=await import('../src/content/studio-quest-objectives.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE character_quest_progress(revision_id uuid,quest_id text,step_index integer,completed boolean) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID();
  const oldQuest={steps:[{requirement:'item',target:'past-item'},{requirement:'item',target:'needed-item'},{requirement:'kill',target:'Najemnik',mapId:'armyBase',killVariants:[0,1,2]}]};
  const nextQuest={steps:[{requirement:'none'},{requirement:'none'},{requirement:'none'}]};
  await c.query("INSERT INTO content_definitions VALUES($1,'quest','quest',$3),($2,'quest','quest',$4),($2,'item','needed-item','{}')",[old,next,JSON.stringify(oldQuest),JSON.stringify(nextQuest)]);
  for(const [i,name] of ['Najemnik','Najemnik (Silny)','Najemnik (Super)'].entries()){
   await c.query("INSERT INTO content_definitions VALUES($1,'enemy',$2,$3)",[next,'armybase:mob:'+i,JSON.stringify({name,variant:i+1,mapId:'armyBase',mode:'mob'})]);
  }
  await c.query("INSERT INTO character_quest_progress VALUES($1,'quest',1,false),($1,'quest',2,false),($1,'quest',3,true)",[old]);
  assert.deepEqual(await auditPendingQuestObjectives(c,next),{ok:true,issues:[]});
  await c.query("DELETE FROM content_definitions WHERE revision_id=$1 AND definition_id IN ('needed-item','armybase:mob:2')",[next]);
  const report=await auditPendingQuestObjectives(c,next);
  assert.deepEqual(report.issues,[
   {source:'quest_objective',quest_id:'quest',step_index:1,reason:'missing_required_item',definition_id:'needed-item',affected:'1'},
   {source:'quest_objective',quest_id:'quest',step_index:2,reason:'missing_required_enemy_variant',definition_id:'Najemnik:2',affected:'2'}
  ]);
  await c.query("UPDATE character_quest_progress SET completed=true");
  assert.deepEqual(await auditPendingQuestObjectives(c,next),{ok:true,issues:[]});
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('quest pickup listing and collection use the accepted revision even after a catalog replacement',async()=>{
 const {listMapPickups,collectMapPickup}=await import('../src/content/map-pickups.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(character_id uuid,revision_id uuid,quest_id text,step_index integer,completed boolean) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_world_location(character_id uuid,map_id text,position_x numeric,position_y numeric) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_map_pickup_claims(character_id uuid,pickup_id text,revision_id uuid,PRIMARY KEY(character_id,pickup_id)) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID(),hero=randomUUID();
  const pickup={id:'old-pickup',mapId:'forest',itemId:'old-ball',x:20,y:30,amount:1,when:'accepted',questId:'old-quest',stage:2};
  const item={name:'Historical ball',qualityIds:['common'],defaultQualityId:'common'};
  await c.query("INSERT INTO content_definitions VALUES($1,'pickup','old-pickup',$3),($1,'item','old-ball',$4),($2,'pickup','old-pickup',$5),($2,'item','old-ball',$4)",[old,next,JSON.stringify(pickup),JSON.stringify(item),JSON.stringify({...pickup,x:90,amount:5,when:'always'})]);
  await c.query("INSERT INTO character_quest_progress VALUES($1,$2,'old-quest',2,false)",[hero,old]);
  await c.query("INSERT INTO character_world_location VALUES($1,'forest',90,30)",[hero]);
  const input={characterId:hero,revisionId:next};
  assert.deepEqual(await listMapPickups(c,input),[{id:'old-pickup',mapId:'forest',itemId:'old-ball',name:'Historical ball',x:20,y:30,amount:1}]);
  await assert.rejects(collectMapPickup(c,{...input,pickupId:'old-pickup'}),/pickup_out_of_range/);
  await c.query("UPDATE character_world_location SET position_x=20 WHERE character_id=$1",[hero]);
  await c.query("INSERT INTO character_map_pickup_claims VALUES($1,'old-pickup',$2)",[hero,old]);
  assert.deepEqual(await listMapPickups(c,input),[]);
  await assert.rejects(collectMapPickup(c,{...input,pickupId:'old-pickup'}),/pickup_already_claimed/);
  await c.query("DELETE FROM character_map_pickup_claims WHERE character_id=$1",[hero]);
  await c.query("UPDATE character_quest_progress SET step_index=1 WHERE character_id=$1",[hero]);
  assert.deepEqual(await listMapPickups(c,input),[]);
  await assert.rejects(collectMapPickup(c,{...input,pickupId:'old-pickup'}),/pickup_unavailable/);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('pickup promise audit includes future and completed-quest rewards but ignores claimed and expired receipts',async()=>{
 const {readPendingPickupPromises,reviewPendingPickupContent}=await import('../src/content/pending-pickup-promises.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(character_id uuid,revision_id uuid,quest_id text,step_index integer,completed boolean) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_map_pickup_claims(character_id uuid,pickup_id text,revision_id uuid) ON COMMIT DROP');
  const old=randomUUID(),a=randomUUID(),b=randomUUID(),done=randomUUID();
  const item={slot:'quest',stackable:true,qualityIds:['common','rare'],defaultQualityId:'rare'};
  await c.query("INSERT INTO content_definitions VALUES($1,'item','ball',$2)",[old,JSON.stringify(item)]);
  for(const [id,when,stage] of [['future','accepted',2],['expired','accepted',0],['after','after',0],['complete','complete',0]]){
   const pickup={id,mapId:'forest',itemId:'ball',x:20,y:30,amount:1,when,questId:'old-quest',stage};
   await c.query("INSERT INTO content_definitions VALUES($1,'pickup',$2,$3)",[old,id,JSON.stringify(pickup)]);
  }
  await c.query("INSERT INTO character_quest_progress VALUES($1,$4,'old-quest',1,false),($2,$4,'old-quest',2,false),($3,$4,'old-quest',3,true)",[a,b,done,old]);
  await c.query("INSERT INTO character_map_pickup_claims VALUES($1,'future',$3),($2,'after',$3)",[a,done,old]);
  const promises=await readPendingPickupPromises(c);
  assert.deepEqual(promises.map(r=>[r.pickup.id,r.affected]).sort(),[['after','2'],['complete','3'],['future','1']]);
  assert.equal(reviewPendingPickupContent(promises,[{kind:'item',id:'ball',data:item}],[{id:'forest'}]).ok,true);
  assert.equal(reviewPendingPickupContent(promises,[],[{id:'forest'}]).issues.length,3);
  await c.query("INSERT INTO character_map_pickup_claims VALUES($1,'future',$2)",[b,old]);
  assert.ok(!(await readPendingPickupPromises(c)).some(r=>r.pickup.id==='future'));
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('a completed quest reopens at the first step added by a later publication',async()=>{
 const {reopenExtendedQuests}=await import('../src/content/quest-service.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE content_revisions(id uuid,status text) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(character_id uuid,quest_id text,revision_id uuid,step_index integer,completed boolean,updated_at timestamptz) ON COMMIT DROP');
  const old=randomUUID(),next=randomUUID(),hero=randomUUID(),quest=n=>JSON.stringify({steps:Array(n).fill({})});
  await c.query("INSERT INTO content_revisions VALUES($1,'archived'),($2,'published')",[old,next]);
  await c.query("INSERT INTO content_definitions VALUES($1,'quest','longer',$3),($2,'quest','longer',$4),($1,'quest','same',$3),($2,'quest','same',$3),($1,'quest','imported',$3),($2,'quest','imported',$4)",[old,next,quest(2),quest(3)]);
  await c.query("INSERT INTO character_quest_progress VALUES($1,'longer',$2,2,true,now()),($1,'same',$2,2,true,now()),($1,'imported',$2,0,true,now())",[hero,old]);
  await reopenExtendedQuests(c,hero);
  const {rows}=await c.query('SELECT quest_id,revision_id,step_index,completed FROM character_quest_progress ORDER BY quest_id');
  assert.deepEqual(rows,[
   {quest_id:'imported',revision_id:old,step_index:0,completed:true},
   {quest_id:'longer',revision_id:next,step_index:2,completed:false},
   {quest_id:'same',revision_id:old,step_index:2,completed:true}]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('finished training counts toward the current quest step only',async()=>{
 const {recordQuestTraining}=await import('../src/content/quest-service.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE content_definitions(revision_id uuid,kind text,definition_id text,data jsonb) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_progress(character_id uuid,quest_id text,revision_id uuid,step_index integer,completed boolean) ON COMMIT DROP');
  await c.query('CREATE TEMP TABLE character_quest_step_counters(character_id uuid,quest_id text,step_index integer,counter bigint,PRIMARY KEY(character_id,quest_id,step_index)) ON COMMIT DROP');
  const revision=randomUUID(),hero=randomUUID(),quest=requirement=>JSON.stringify({steps:[{requirement,count:8}]});
  await c.query("INSERT INTO content_definitions VALUES($1,'quest','train',$2),($1,'quest','talk',$3)",[revision,quest('training'),quest('none')]);
  await c.query("INSERT INTO character_quest_progress VALUES($1,'train',$2,0,false),($1,'talk',$2,0,false)",[hero,revision]);
  await recordQuestTraining(c,{characterId:hero,hours:6});
  await recordQuestTraining(c,{characterId:hero,hours:6});
  const {rows}=await c.query('SELECT quest_id,counter::int FROM character_quest_step_counters');
  assert.deepEqual(rows,[{quest_id:'train',counter:8}]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('a single-stat quest reward raises only that stat',async()=>{
 const {grantReward}=await import('../src/content/quest-service.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE character_stats(character_id uuid,stat_id text,value integer) ON COMMIT DROP');
  const hero=randomUUID();
  await c.query("INSERT INTO character_stats SELECT $1,s,10 FROM unnest(ARRAY['strength','speed','endurance','intelligence','ki']) s",[hero]);
  for(const [type,amount] of [['stat-strength',1],['stat-speed',2],['stat-endurance',3],['stat-intelligence',4],['stat-ki',5]])await grantReward(c,{character_id:hero},{type,amount});
  const {rows}=await c.query('SELECT stat_id,value FROM character_stats ORDER BY value');
  assert.deepEqual(rows.map(r=>r.stat_id+':'+r.value),['strength:11','speed:12','endurance:13','intelligence:14','ki:15']);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});

test('a max KI quest reward is stored as a permanent bonus',async()=>{
 const {grantReward}=await import('../src/content/quest-service.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('CREATE TEMP TABLE character_quest_bonuses(LIKE public.character_quest_bonuses INCLUDING ALL) ON COMMIT DROP');
  const hero=randomUUID();
  await grantReward(c,{character_id:hero},{type:'max-ki',amount:50});
  await grantReward(c,{character_id:hero},{type:'max-ki',amount:25});
  const {rows}=await c.query('SELECT bonus_id,value::int FROM character_quest_bonuses');
  assert.deepEqual(rows,[{bonus_id:'questMaxKi',value:75}]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
