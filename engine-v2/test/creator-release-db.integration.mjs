// Scenariusze odbioru Panelu Twórcy przez HTTP. Wymaga świeżej, zmigrowanej bazy (DATABASE_URL).
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import pg from 'pg';
import {makeServer} from '../src/server.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
import {changeWallet,} from '../src/economy/wallet.mjs';
import {newTerrainMap} from '../public/world-editor-terrain.mjs';

test('creator release: publish, play, reject, restore',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const runtime=await createWorldRuntime(pool);
 const errors=[];
 const server=makeServer({pool,worldRuntimeAdapters:runtime.adapters,adminEditors:true,worldEditorInitial:runtime.initialSnapshot,onInternalError:e=>errors.push(e.stack??e.message)}).listen(0,'127.0.0.1');
 try{
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  const auth=new AuthService(pool),suffix=randomUUID().replaceAll('-','').slice(0,10),password='test-'+randomUUID();
  const account=async name=>{await auth.register(name+suffix,password);return auth.login(name+suffix,password);};
  const admin=await account('adm'),player=await account('ply');
  await pool.query("INSERT INTO account_roles(account_id,role) SELECT id,'admin' FROM accounts WHERE login=$1",['adm'+suffix]);
  const pub=new WorldEditorPublication(pool);
  if(!await pub.current()){const first=await pub.prepareInitial({snapshot:await runtime.initialSnapshot(),login:'adm'+suffix});await pub.approveGeometry({publicationId:first.candidate.id,actorAccountId:(await auth.authenticate(admin)).id});}

  const call=async(token,method,path,body)=>{
   const r=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body)});
   return {status:r.status,body:await r.json()};
  };
  const ok=async(token,method,path,body)=>{
   const r=await call(token,method,path,body);
   assert.ok(r.status<300,method+' '+path+' -> '+r.status+' '+JSON.stringify(r.body).slice(0,2000)+' '+errors.join('\n'));
   return r.body;
  };
  const studio='/api/v1/gm/content-studio',editor='/api/v1/gm/world-editor';
  const published=async()=>ok(admin,'GET',studio);
  const find=(release,kind,id)=>release.definitions.find(d=>d.kind===kind&&d.id===id)?.data;
  const draft=async()=>ok(admin,'POST',studio+'/draft',{expectedPublishedId:(await published()).revision.id});
  const edit=(d,kind,id,data)=>ok(admin,'POST',studio+'/edit',{revisionId:d.revision.id,kind,id,expectedData:find(d,kind,id),data});
  const create=(d,kind,id,data)=>ok(admin,'POST',studio+'/create',{revisionId:d.revision.id,kind,id,data});
  const review=(id,includeMaps)=>ok(admin,'POST',studio+'/release-review',{revisionId:id,includeMaps});
  const release=async(path,id,includeMaps,extra={})=>{
   const report=await review(id,includeMaps);
   return call(admin,'POST',studio+path,{revisionId:id,expectedPublishedId:(await published()).revision.id,expectedFingerprint:report.fingerprint,...(report.world?{world:report.world}:{}),...extra});
  };

  const hero=(await ok(player,'POST','/api/v1/characters',{name:'Gracz '+suffix.slice(0,6),raceId:'saiyan'})).id;
  const character='/api/v1/characters/'+hero;
  await changeWallet(pool,{characterId:hero,currencyId:'gold',delta:100000n,operationId:randomUUID(),reason:'test_fixture'});
  await changeWallet(pool,{characterId:hero,currencyId:'dragon_coin',delta:100n,operationId:randomUUID(),reason:'test_fixture'});
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) VALUES($1,'starter-red-staff','common',1,50,3)",[hero]);
  const sword=async()=>(await pool.query("SELECT id,definition_id,quality_id,upgrade_level,bag_slot FROM inventory_items WHERE character_id=$1 AND definition_id='starter-red-staff' AND bag_slot=50",[hero])).rows[0];
  const before={sword:await sword()};
  const original=await published();

  // --- Gracz nie ma dostępu do szkiców ani publikacji ---
  for(const [method,path,body] of [['GET',studio],['POST',studio+'/draft',{expectedPublishedId:original.revision.id}],['POST',studio+'/publish',{revisionId:original.revision.id,expectedPublishedId:original.revision.id,expectedFingerprint:'0'.repeat(64)}],['POST',studio+'/create',{revisionId:original.revision.id,kind:'item',id:'x',data:{}}],['GET',editor],['POST',editor+'/save',{expectedRevisionId:null,snapshot:{}}]]){
   assert.equal((await call(player,method,path,body)).status,403,'player '+method+' '+path);
   assert.equal((await call(null,method,path,body)).status,401,'anonymous '+method+' '+path);
  }

  // --- 1. Materiał i receptura ---
  const oldRecipe=(await ok(player,'GET',character+'/crafting')).recipes.find(r=>r.id==='chi');
  const d1=await draft();
  await create(d1,'item','tworca-krysztal',{...find(d1,'item','smith-ore'),name:'Kryształ Twórcy'});
  const catalog=structuredClone(find(d1,'recipe','smith-crafting'));
  catalog.chi={...catalog.chi,gold:7,currency:'dragon_coin',chance:100,materials:[{id:'tworca-krysztal',count:3}]};
  await edit(d1,'recipe','smith-crafting',catalog);
  assert.deepEqual((await ok(player,'GET',character+'/crafting')).recipes.find(r=>r.id==='chi'),oldRecipe,'szkic niewidoczny dla gracza');
  const first=await release('/publish',d1.revision.id,false);
  assert.equal(first.status,200,JSON.stringify(first.body));
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'tworca-krysztal','common',5,51)",[hero]);
  const listing=await ok(player,'GET',character+'/crafting');
  const recipe=listing.recipes.find(r=>r.id==='chi');
  assert.equal(recipe.currency,'dragon_coin');assert.equal(recipe.gold,7);assert.equal(recipe.chance,100);
  assert.deepEqual(recipe.materials.map(m=>[m.name,m.count]),[['Kryształ Twórcy',3]]);
  assert.equal((await call(player,'POST',character+'/crafting',{operationId:randomUUID(),recipeId:'chi',expectedQuote:oldRecipe.quoteKey})).status,409,'stara wycena odrzucona');
  const operationId=randomUUID();
  assert.equal((await ok(player,'POST',character+'/crafting',{operationId,recipeId:'chi',expectedQuote:recipe.quoteKey})).success,true);
  await ok(player,'POST',character+'/crafting',{operationId,action:'claim'});
  const after=await ok(player,'GET',character+'/crafting');
  assert.equal(after.balances.dragon_coin,'93');assert.equal(after.balances.gold,listing.balances.gold);
  assert.equal(after.recipes.find(r=>r.id==='chi').materials[0].available,'2');
  assert.deepEqual(await sword(),before.sword);

  // --- Błędne wydanie odrzucone w całości ---
  const current=await published(),worldBefore=await pub.active();
  const bad=await draft();
  await edit(bad,'item','tworca-krysztal',{...find(bad,'item','tworca-krysztal'),name:'Nie powinno wejść'});
  const world=await ok(admin,'GET',editor);
  const orphan=structuredClone(world.snapshot);
  orphan.maps.find(m=>m.id==='laguna').npc.push({x:640,y:550.4,label:'Widmo',questId:'nie-istnieje'});
  const savedOrphan=await ok(admin,'POST',editor+'/save',{expectedRevisionId:world.revisionId,snapshot:orphan});
  assert.equal((await call(admin,'POST',editor+'/save',{expectedRevisionId:world.revisionId,snapshot:world.snapshot})).status,409,'cudza wersja szkicu mapy nie jest nadpisywana');
  const rejected=await release('/publish',bad.revision.id,true);
  assert.equal(rejected.status,409);assert.equal(rejected.body.error,'release_reference_failed');
  assert.equal((await published()).revision.id,current.revision.id,'treść bez zmian');
  assert.equal((await pub.active()).id,worldBefore.id,'mapy bez zmian');
  await ok(admin,'POST',editor+'/save',{expectedRevisionId:savedOrphan.revisionId,snapshot:world.snapshot});
  assert.equal((await call(admin,'POST',studio+'/edit',{revisionId:bad.revision.id,kind:'item',id:'tworca-krysztal',expectedData:find(bad,'item','tworca-krysztal'),data:find(bad,'item','tworca-krysztal')})).status,409,'jednoczesna edycja ostrzega');

  // --- 2. Nowa mapa, portal, NPC, quest z walką i nagrodą ---
  const d2=await draft();
  await create(d2,'item','tworca-trofeum',{...find(d2,'item','smith-ore'),name:'Trofeum Twórcy'});
  const quest={id:'tworca-wyprawa',name:'Wyprawa Twórcy',mapId:'tworca-polana',steps:[
   {requirement:'none',count:1,mapId:'tworca-polana',button:'Przyjmuję',dialog:'Pokonaj strażnika.',target:'',rewards:[]},
   {requirement:'story',count:1,mapId:'tworca-polana',button:'Odbierz nagrodę',dialog:'Strażnik czeka.',target:'',rewards:[{type:'item',item:'tworca-trofeum',amount:1}],
    enemy:{name:'Strażnik',race:'Człowiek',art:'',level:1,hp:1,ki:0,maxKi:0,speed:0,attack:0,defense:0,strength:0,endurance:0,intelligence:0}}]};
  await create(d2,'quest',quest.id,quest);
  const w2=await ok(admin,'GET',editor);
  const next=structuredClone(w2.snapshot);
  const glade=newTerrainMap({id:'tworca-polana',name:'Polana Twórcy',sizeX:20,sizeY:15});
  glade.spawn={x:320,y:240};
  glade.npc=[{x:400,y:240,label:'Zwiadowca',questId:quest.id}];
  glade.portals=[{portalId:'polana-powrot',to:'laguna',x:300,y:240,arrivalMode:'spawn'}];
  next.maps.push(glade);
  next.maps.find(m=>m.id==='laguna').portals.push({portalId:'laguna-polana',to:'tworca-polana',x:690,y:550.4,arrivalMode:'spawn'});
  await ok(admin,'POST',editor+'/save',{expectedRevisionId:w2.revisionId,snapshot:next});
  assert.equal((await call(player,'POST',character+'/quests/start',{questId:quest.id})).status,404,'quest ze szkicu niedostępny');
  const report=await review(d2.revision.id,true);
  assert.equal(report.ok,true,JSON.stringify(report).slice(0,3000));
  assert.ok(report.changes.maps.some(m=>m.id==='tworca-polana'));
  const body={revisionId:d2.revision.id,expectedPublishedId:current.revision.id,expectedFingerprint:report.fingerprint,world:report.world};
  const second=await call(admin,'POST',studio+'/publish',body);
  assert.equal(second.status,200,JSON.stringify(second.body));
  const replay=await call(admin,'POST',studio+'/publish',body);
  assert.equal(replay.status,200);assert.equal(replay.body.replayed,true);

  await ok(player,'GET',character+'/world-position');
  assert.equal((await ok(player,'POST',character+'/world-position/portal',{portalId:'laguna-polana'})).position.mapId,'tworca-polana');
  await ok(player,'POST',character+'/quests/start',{questId:quest.id});
  await ok(player,'POST',character+'/quests/claim',{questId:quest.id,expectedStep:0});
  assert.equal((await ok(player,'POST',character+'/quests/fight',{questId:quest.id,expectedStep:1})).battle.outcome,'win');
  await ok(player,'POST',character+'/quests/claim',{questId:quest.id,expectedStep:1});
  assert.equal((await call(player,'POST',character+'/quests/claim',{questId:quest.id,expectedStep:1})).status,409);
  await call(player,'POST',character+'/quests/start',{questId:quest.id});
  const trophies=async()=>(await pool.query("SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id='tworca-trofeum'",[hero])).rows[0].n;
  assert.equal(await trophies(),1,'nagroda dokładnie raz');

  // --- 3. Przywrócenie pierwotnej wersji z zachowaniem postępu ---
  const alone=await release('/restore',original.revision.id,false);
  assert.equal(alone.status,409,'sama treść osierociłaby NPC na mapie');assert.equal(alone.body.error,'release_reference_failed');
  const restored=await release('/restore',original.revision.id,false,{restoreMaps:true});
  assert.equal(restored.status,200,JSON.stringify(restored.body)+errors.join('\n'));
  assert.ok(restored.body.keptItems.includes('tworca-trofeum'));
  const final=await published();
  assert.equal(find(final,'quest',quest.id),undefined);
  assert.equal(find(final,'item','tworca-trofeum').retired,true);
  assert.deepEqual(find(final,'recipe','smith-crafting'),find(original,'recipe','smith-crafting'));
  assert.equal(await trophies(),1);assert.deepEqual(await sword(),before.sword);
  assert.equal((await pool.query('SELECT completed FROM character_quest_progress WHERE character_id=$1 AND quest_id=$2',[hero,quest.id])).rows[0].completed,true);
  const live=await pub.active();
  assert.equal(live.snapshot.maps.find(m=>m.id==='laguna').portals.length,original.revision&&worldBefore.snapshot.maps.find(m=>m.id==='laguna').portals.length);
  // Gracz stojący na nowej mapie może z niej wyjść.
  assert.equal((await ok(player,'POST',character+'/world-position/portal',{portalId:'polana-powrot'})).position.mapId,'laguna');
  assert.deepEqual(errors,[]);
 }finally{server.close();await pool.end();}
});
