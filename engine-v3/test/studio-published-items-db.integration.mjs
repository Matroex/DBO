// Raz opublikowanego przedmiotu nie usuwa się z treści: można go tylko wycofać ze sklepów i dropu.
// Przez prawdziwe HTTP Panelu Twórcy. Wymaga świeżej, zmigrowanej bazy (DATABASE_URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {FishingService} from '../src/character/fishing.mjs';
import {claimGroupBossReward} from '../src/battle/group-boss.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';

test('publication keeps every published item; withdrawing and restoring still work',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const runtime=await createWorldRuntime(pool);
 const errors=[];
 const server=makeServer({pool,worldRuntimeAdapters:runtime.adapters,adminEditors:true,worldEditorInitial:runtime.initialSnapshot,onInternalError:e=>errors.push(e.stack??e.message)}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const auth=new AuthService(pool),suffix=randomUUID().replaceAll('-','').slice(0,10),password='test-'+randomUUID();
  await auth.register('adm'+suffix,password);
  const admin=await auth.login('adm'+suffix,password),account=await auth.authenticate(admin);
  await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'admin')",[account.id]);
  const hero=(await new CharacterService(pool).create(account.id,{name:'Gracz '+suffix.slice(0,6),raceId:'saiyan'})).id;

  const studio='/api/v1/gm/content-studio';
  const call=async(method,path,body)=>{
   const r=await fetch(base+studio+path,{method,headers:{Authorization:'Bearer '+admin,...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
   return {status:r.status,body:await r.json()};
  };
  const ok=async(method,path,body)=>{
   const r=await call(method,path,body);
   assert.ok(r.status<300,method+' '+path+' -> '+r.status+' '+JSON.stringify(r.body).slice(0,2000)+' '+errors.join('\n'));
   return r.body;
  };
  const published=async()=>ok('GET','');
  const find=(release,kind,id)=>release.definitions.find(d=>d.kind===kind&&d.id===id)?.data;
  const draft=async()=>ok('POST','/draft',{expectedPublishedId:(await published()).revision.id});
  const edit=async(d,kind,id,data)=>{
   const saved=await ok('POST','/edit',{revisionId:d.revision.id,kind,id,expectedData:find(d,kind,id),data});
   d.definitions.find(x=>x.kind===kind&&x.id===id).data=saved.definition.data;
  };
  const create=(d,id,data)=>ok('POST','/create',{revisionId:d.revision.id,kind:'item',id,data});
  const remove=(d,id,data)=>call('POST','/remove',{revisionId:d.revision.id,kind:'item',id,expectedData:data});
  const review=id=>ok('POST','/release-review',{revisionId:id,includeMaps:false});
  const release=async(path,id)=>{
   const report=await review(id);
   return call('POST',path,{revisionId:id,expectedPublishedId:(await published()).revision.id,expectedFingerprint:report.fingerprint});
  };
  const publish=async d=>{const r=await release('/publish',d.revision.id);assert.equal(r.status,200,JSON.stringify([r.body,await review(d.revision.id)]).slice(0,2000));};

  const original=await published();
  const ITEM='wydany-przedmiot',NAME='Wydany Przedmiot';

  // Nowy przedmiot trafia do dropu przeciwnika i (jeśli są) do handlarza, potem zostaje opublikowany.
  const d1=await draft();
  await create(d1,ITEM,{...find(d1,'item','smith-ore'),name:NAME});
  const d1full=await ok('GET','/revision/'+d1.revision.id);
  const table=d1full.definitions.find(d=>d.kind==='loot_table');
  const tableWithout=structuredClone(table.data);
  await edit(d1full,'loot_table',table.id,{...tableWithout,rows:[...tableWithout.rows,{itemId:ITEM,quantity:1,chancePct:1}]});
  const shopsWithout=structuredClone(find(d1full,'combat_rules','shops'));
  await edit(d1full,'combat_rules','shops',{...shopsWithout,traders:[{id:'test-handlarz',name:'Handlarz',greeting:'',stock:[{itemId:ITEM,price:10}]}]});
  await publish(d1);

  const d2=await draft();
  // Wycofanie ze sklepów i dropu przechodzi przez publikację.
  await edit(d2,'loot_table',table.id,tableWithout);
  await edit(d2,'combat_rules','shops',shopsWithout);
  await edit(d2,'item',ITEM,{...find(d2,'item',ITEM),retired:true});

  // Szkic nie pozwala usunąć opublikowanego przedmiotu, ale nigdy niepublikowany tak.
  const refused=await remove(d2,ITEM,find(d2,'item',ITEM));
  assert.equal(refused.status,409);assert.equal(refused.body.error,'content_definition_published');
  const fresh=(await create(d2,'nigdy-niewydany',{...find(d2,'item','smith-ore'),name:'Szkicowy'})).definition;
  assert.equal((await remove(d2,'nigdy-niewydany',fresh.data)).status,200);

  await publish(d2);
  assert.equal(find(await published(),'item',ITEM).retired,true);

  // Nagrody odłożone przed publikacją: łup bossa grupowego (E) i wynik łowienia (F).
  await pool.query("INSERT INTO group_boss_rewards(boss_id,cycle,character_id,boss_name,revision_id,items,damage_pct) VALUES('test',1,$1,'Test',$2,$3::jsonb,100)",[hero,(await published()).revision.id,JSON.stringify([{itemId:ITEM,quantity:1}])]);
  await pool.query('INSERT INTO character_fishing(character_id) VALUES($1)',[hero]);
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'test',0,0,now()) ON CONFLICT(character_id) DO UPDATE SET map_id='test',position_x=0,position_y=0",[hero]);
  const {rows:[{id:rod}]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'wedka','common',1,40) RETURNING id",[hero]);
  await pool.query("INSERT INTO fishing_sessions(character_id,rod_id,starts_at,ends_at,setup,state) VALUES($1,$2,now()-interval '2 minutes',now()-interval '1 minute',$3::jsonb,$4::jsonb)",[hero,rod,JSON.stringify({rodLevel:0,catchPct:1,rarePct:1,fish:[],shellId:'malz'}),JSON.stringify({processed:1,luck:0,baits:[],loot:{[ITEM]:1}})]);

  // Szkic, w którym przedmiotu już nie ma (np. sprzed tej blokady): publikacja odrzucona z powodem po polsku.
  const d3=await draft();
  await pool.query("DELETE FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=$2",[d3.revision.id,ITEM]);
  const report=await review(d3.revision.id);
  assert.equal(report.ok,false);
  const issue=report.runtimeIssues.find(i=>i.definition_id===ITEM&&i.reason==='removed_published_item');
  assert.ok(issue,JSON.stringify(report.runtimeIssues));
  assert.match(issue.message,new RegExp(NAME+'.*nie można go usunąć'));
  const before=(await published()).revision.id;
  const blocked=await release('/publish',d3.revision.id);
  assert.equal(blocked.status,409);assert.equal(blocked.body.error,'content_runtime_conflict');
  assert.equal((await published()).revision.id,before);

  await claimGroupBossReward(pool,{characterId:hero,accountId:account.id,bossId:'test',cycle:1});
  await new FishingService(pool,{loadMap:async()=>({fishing:[{x:10,y:0}]})}).claim(account.id,hero);
  const owned=async()=>(await pool.query('SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero,ITEM])).rows[0].n;
  assert.equal(await owned(),2);

  // Przywrócenie wersji sprzed przedmiotu, gdy leży w magazynie: przedmiot zostaje jako wycofany.
  await pool.query("INSERT INTO stored_items(id,character_id,definition_id,quality_id,quantity,cell) SELECT id,character_id,definition_id,quality_id,quantity,0 FROM inventory_items WHERE character_id=$1 AND definition_id=$2",[hero,ITEM]);
  await pool.query('DELETE FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero,ITEM]);
  const held=await review(original.revision.id);
  assert.equal(held.ok,true,JSON.stringify([held.issues,held.runtimeIssues]).slice(0,2000));
  // Także wtedy, gdy nikt go już nie ma.
  await pool.query('DELETE FROM stored_items WHERE definition_id=$1',[ITEM]);
  const restored=await release('/restore',original.revision.id);
  assert.equal(restored.status,200,JSON.stringify(restored.body)+errors.join('\n'));
  assert.ok(restored.body.keptItems.includes(ITEM));
  assert.equal(find(await published(),'item',ITEM).retired,true);
  // Wersja sprzed łowienia (bez jego zasad i przedmiotów) też daje się sprawdzić i przywrócić.
  const {rows:[early]}=await pool.query("SELECT r.id FROM content_revisions r WHERE r.status='archived' AND NOT EXISTS(SELECT 1 FROM content_definitions d WHERE d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='fishing') ORDER BY r.revision DESC LIMIT 1");
  assert.ok(early,'no revision from before fishing');
  // Ta wersja jest też sprzed [55]: walidator nie przyjmuje jej statystyk mobów. To osobna sprawa,
  // więc test przywraca jej kopię z dopisanymi polami i sprawdza samo łowienie.
  const {rows:[copy]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[early.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[copy.id,early.id]);
  await pool.query("UPDATE content_definitions SET data=data||$1::jsonb WHERE revision_id=$2 AND kind='combat_rules' AND definition_id='world_mob_stats'",[JSON.stringify({trainingsPerLevel:1,mobHits:3,mobStatPct:50,bossStatPct:100,mobMinDamagePct:1,bossMinDamagePct:3}),copy.id]);
  await pool.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[copy.id]);
  const now=await published(),fishing=find(now,'combat_rules','fishing');
  const earlyReport=await review(copy.id);
  assert.equal(earlyReport.ok,true,JSON.stringify([earlyReport.issues,earlyReport.runtimeIssues]).slice(0,2000));
  const back=await release('/restore',copy.id);
  assert.equal(back.status,200,JSON.stringify(back.body)+errors.join('\n'));
  const after=await published();
  assert.deepEqual(find(after,'combat_rules','fishing'),fishing);
  assert.notEqual(find(after,'item','wedka').retired,true);
  assert.equal(find(after,'item',ITEM).retired,true);
  assert.ok(back.body.keptItems.includes('wedka'));
  assert.ok(!back.body.keptItems.includes('fishing'));
  // Nowa publikacja dalej nie może wycofać przedmiotu, który łowienie wciąż daje.
  const d4=await draft();
  await edit(d4,'item','wedka',{...find(d4,'item','wedka'),retired:true});
  const withdrawn=await review(d4.revision.id);
  assert.ok(withdrawn.issues.some(i=>i.code==='retired_item_source'&&i.target==='wedka'),JSON.stringify(withdrawn.issues).slice(0,1000));
  assert.deepEqual(errors,[]);
 }finally{server.close();await pool.end();}
});
