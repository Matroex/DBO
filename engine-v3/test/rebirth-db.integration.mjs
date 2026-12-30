import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantExperience} from '../src/character/progression.mjs';
import {RebirthService} from '../src/character/rebirth.mjs';
import {rebirthBonuses} from '../src/character/rebirth-counters.mjs';
import {validateRebirthRules,defaultRebirthRules} from '../src/content/rebirth-rules.mjs';
import {loadPlayerState} from '../src/battle/player-snapshot.mjs';
import {rollPvmZenkai} from '../src/battle/world-rewards.mjs';
import {loadTrainingModifiers} from '../src/character/training-service.mjs';
import {saveCombatLayout,loadCombatLayoutMoves} from '../src/battle/combat-layout.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {combatLayoutHandler} from '../src/battle/combat-layout-http.mjs';
import {publicCharacterProfile} from '../src/character/ranking-http.mjs';

test('[T-008] odrodzenie: wyłączone nic nie zmienia, włączone działa raz',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 let {rows:[{id:revision}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 const one=async(sql,args)=>(await pool.query(sql,args)).rows[0];
 const stat=async key=>Number((await one('SELECT value FROM character_stats WHERE character_id=$1 AND stat_id=$2',[hero.id,key])).value);
 const grant=async amount=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');const out=await grantExperience(c,hero.id,revision,BigInt(amount),()=>0.999999);await c.query('COMMIT');return out;}finally{c.release();}
 };
 const level=()=>one('SELECT level,experience::text AS experience FROM characters WHERE id=$1',[hero.id]);
 await pool.query("UPDATE character_stats SET value=1000010 WHERE character_id=$1 AND stat_id='strength'",[hero.id]);
 await pool.query('UPDATE characters SET level=200,experience=0 WHERE id=$1',[hero.id]);

 // Wyłączone (stan po migracji): brak strony, brak kary EXP i presji.
 assert.deepEqual(await service.read(player.id,hero.id),{enabled:false});
 await assert.rejects(service.read(randomUUID(),hero.id),/not_found/);
 await assert.rejects(service.rebirth(player.id,hero.id,0),/rebirth_disabled/);
 await grant(1000);
 assert.deepEqual(await level(),{level:200,experience:'1000'});
 await pool.query('UPDATE characters SET level=230 WHERE id=$1',[hero.id]);
 const {snapshot:off}=await loadPlayerState(pool,hero.id,revision,{mode:'pvm',pve:true});
 assert.equal(off.pressurePct,undefined);assert.equal(off.rebirth,undefined);
 assert.equal((await publicCharacterProfile(pool,hero.id)).profile.rebirths,undefined);

 // Włączenie jak w grze: nowa opublikowana rewizja (odczyty są zapamiętane pod id rewizji).
 const admin=await pool.connect();
 try{
  await admin.query('BEGIN');
  const {rows:[{id}]}=await admin.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[revision]);
  await admin.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[revision,id]);
  await admin.query("UPDATE content_definitions SET data=data||'{\"enabled\":true}'::jsonb WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='rebirth'",[id]);
  await admin.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[revision]);
  await admin.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
  await admin.query('COMMIT');revision=id;
 }finally{admin.release();}

 // Ściana: na 230 (30 ponad) zostaje 0,8% EXP; presja 20% tylko przy walce z mobami.
 await pool.query('UPDATE characters SET experience=0 WHERE id=$1',[hero.id]);
 await grant(100000);
 assert.equal((await level()).experience,'800');
 const {snapshot:on}=await loadPlayerState(pool,hero.id,revision,{mode:'pvm',pve:true}),{snapshot:pvp}=await loadPlayerState(pool,hero.id,revision,{mode:'pvp'});
 assert.equal(on.pressurePct,20);assert.equal(pvp.pressurePct,undefined);
 assert.ok(on.attributes.strength<pvp.attributes.strength);

 // „Moc postaci” nie liczy włączonej przemiany.
 const power=async()=>(await service.read(player.id,hero.id)).categories.find(x=>x.id==='power');
 const plain=await power();
 await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'kaioken',5) ON CONFLICT DO NOTHING",[hero.id]);
 await pool.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,'kaioken',now()+interval '1 hour')",[hero.id]);
 assert.ok((await loadPlayerState(pool,hero.id,revision,{mode:'pvm'})).snapshot.attributes.strength>pvp.attributes.strength);
 assert.deepEqual(await power(),plain);
 await pool.query('DELETE FROM character_transformation_state WHERE character_id=$1',[hero.id]);

 // „Przedmioty na +9”: miecz się liczy, wędka i Energia KI nie.
 for(const definitionId of ['miecz-testowy','wedka','energia-ki-test']){
  const {id}=await one("INSERT INTO inventory_items(character_id,definition_id,quality_id,upgrade_level,quantity) VALUES($1,$2,'common',8,1) RETURNING id",[hero.id,definitionId]);
  await pool.query('UPDATE inventory_items SET upgrade_level=9 WHERE id=$1',[id]);
 }
 assert.equal((await one("SELECT value::int AS n FROM character_rebirth_counters WHERE character_id=$1 AND metric='plus9'",[hero.id])).n,1);
 await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[hero.id]);
 await pool.query('DELETE FROM character_rebirth_plus9 WHERE character_id=$1',[hero.id]);
 await pool.query("DELETE FROM character_rebirth_counters WHERE character_id=$1 AND metric='plus9'",[hero.id]);

 // Liczniki z wyzwalaczy.
 await pool.query('INSERT INTO character_power_tower(character_id) VALUES($1)',[hero.id]);
 for(const floor of [7,0,5])await pool.query('UPDATE character_power_tower SET floor=$2 WHERE character_id=$1',[hero.id,floor]);
 const item=randomUUID();
 await pool.query("INSERT INTO inventory_items(id,character_id,definition_id,quantity,upgrade_level,quality_id) VALUES($1,$2,'kij',1,8,'common')",[item,hero.id]);
 for(const to of [9,8,9])await pool.query('UPDATE inventory_items SET upgrade_level=$2 WHERE id=$1',[item,to]);

 const before=await service.read(player.id,hero.id),value=id=>before.categories.find(c=>c.id===id).value;
 assert.equal(value('towerFloors'),12);assert.equal(value('plus9'),1);assert.equal(value('overLevel'),30);
 assert.equal(before.canRebirth,true);

 // Cudze konto: nie odczyta, nie odrodzi i nie ruszy drzewka.
 const other=await auth.register('rbo_'+suffix,'test-password');
 await assert.rejects(service.read(other.id,hero.id),/not_found/);
 await assert.rejects(service.rebirth(other.id,hero.id,0),/not_found/);
 await assert.rejects(service.tree(other.id,hero.id,{action:'unlock',path:'intelligence',node:0,level:0}),/not_found/);

 // Zajęta postać się nie odradza; każda zajętość osobno.
 const blocked=async(error,insert,args,table)=>{
  await pool.query(insert,[hero.id,...args]);
  await assert.rejects(service.rebirth(player.id,hero.id,0),error,insert);
  await pool.query('DELETE FROM '+table+' WHERE character_id=$1',[hero.id]);
 };
 const battle="INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state) VALUES($1,$2,$3,$4,$5)",loot='{"pendingLoot":[{}]}';
 await blocked(/rebirth_loot/,battle,[revision,'x','finished',loot],'active_world_battles');
 await blocked(/rebirth_tower_loot/,battle,[revision,'power-tower:climb','finished',loot],'active_world_battles');
 await blocked(/rebirth_battle/,battle,[revision,'x','running','{}'],'active_world_battles');
 await blocked(/rebirth_tower_battle/,battle,[revision,'power-tower:climb','running','{}'],'active_world_battles');
 const job="INSERT INTO training_jobs(character_id,kind,starts_at,ends_at,status) VALUES($1,$2,now(),now()+interval '1 hour','active')";
 await blocked(/rebirth_training/,job,['attribute'],'training_jobs');
 await blocked(/rebirth_spirit/,job,['spirit'],'training_jobs');
 await blocked(/rebirth_travel/,"INSERT INTO character_travel(character_id,map_id,x,y,arrives_at) VALUES($1,'x',0,0,now()+interval '1 hour')",[],'character_travel');
 // [T-019] Wiersze, których nic nie kasuje, nie blokują: porzucona i ukończona wspinaczka z questa,
 // zaplanowany trening bez trwającego (nie ma czego kończyć). Zostają do udanego odrodzenia niżej.
 await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id) VALUES($1,'x',$2)",[hero.id,revision]);
 for(const [index,state] of [[0,{tick:7}],[1,{tick:90,cleared:true}]])
  await pool.query("INSERT INTO character_tower_sessions(character_id,quest_id,step_index,session_id,state) VALUES($1,'x',$2,$3,$4)",[hero.id,index,randomUUID(),JSON.stringify(state)]);
 await pool.query("INSERT INTO training_queue(character_id,attribute,hours) VALUES($1,'strength',1)",[hero.id]);

 // „Chwała” liczy się od zera: startowe 500 i spadek poniżej nie dają postępu.
 const fame=async value=>{
  if(value!==undefined)await pool.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'fame',$2) ON CONFLICT(character_id,metric) DO UPDATE SET value=$2",[hero.id,value]);
  return (await service.read(player.id,hero.id)).categories.find(x=>x.id==='fame').value;
 };
 assert.equal(await fame(),0);assert.equal(await fame(400),0);assert.equal(await fame(730),230);assert.equal(await fame(500),0);

 // Dwa kliknięcia naraz: oba czekają na blokadę postaci, przechodzi jedno.
 const holder=await pool.connect();
 let results;
 try{
  await holder.query('BEGIN');await holder.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero.id]);
  const both=Promise.allSettled([service.rebirth(player.id,hero.id,0),service.rebirth(player.id,hero.id,0)]);
  await new Promise(done=>setTimeout(done,300));
  await holder.query('COMMIT');results=await both;
 }finally{holder.release();}
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 assert.equal(results.find(r=>r.status==='rejected').reason.message,'rebirth_conflict');
 assert.deepEqual(await level(),{level:1,experience:'0'});
 assert.equal(await stat('strength'),before.stats.after.strength);
 assert.ok(before.stats.after.strength<1000010*0.26);
 assert.equal((await one('SELECT count(*)::int AS n FROM character_rebirths WHERE character_id=$1',[hero.id])).n,1);

 const after=await service.read(player.id,hero.id);
 assert.equal(after.count,1);assert.equal(after.wall,400);assert.ok(after.points>0);assert.equal(after.canRebirth,false);
 // Liczniki liczą od poprzedniego odrodzenia.
 assert.equal(after.categories.find(c=>c.id==='towerFloors').value,0);
 await assert.rejects(service.rebirth(player.id,hero.id,1),/rebirth_locked/);
 assert.equal((await publicCharacterProfile(pool,hero.id)).profile.rebirths,1);
 // Drzewko: węzły bez siły i kosztu nie są do kupienia. Ustawiamy węzły 1–2 i reset jak w kreatorze.
 const publish=async change=>{
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[{id}]}=await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[revision]);
   await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[revision,id]);
   const {rows:[{data}]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND definition_id='rebirth'",[id]);
   change(data);validateRebirthRules(data);
   await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND definition_id='rebirth'",[id,JSON.stringify(data)]);
   await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[revision]);
   await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[id]);
   await c.query('COMMIT');revision=id;
  }finally{c.release();}
 };
 await publish(data=>{data.tree.paths.intelligence[0].cost=0;});
 await assert.rejects(service.tree(player.id,hero.id,{action:'unlock',path:'intelligence',node:0,level:0}),/tree_node_closed/);
 await publish(data=>{
  data.tree.resetZeni=50;
  for(const nodes of Object.values(data.tree.paths))Object.assign(nodes[0],{value:100,step:0,cost:2});
  Object.assign(data.tree.paths.intelligence[1],{effect:'spirit',value:3,step:0,levels:1,cost:1});
  data.tree.paths.intelligence[2].effect='';
 });
 const unlock=(node,path='intelligence',level=0)=>service.tree(player.id,hero.id,{action:'unlock',path,node,level});
 // Dwa kliknięcia naraz kupują jeden węzeł.
 const gate=await pool.connect();
 let bought;
 try{
  await gate.query('BEGIN');await gate.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[hero.id]);
  const both=Promise.allSettled([unlock(0),unlock(0)]);
  await new Promise(done=>setTimeout(done,300));
  await gate.query('COMMIT');bought=await both;
 }finally{gate.release();}
 assert.deepEqual(bought.map(r=>r.status).sort(),['fulfilled','rejected']);
 assert.equal(bought.find(r=>r.status==='rejected').reason.message,'rebirth_conflict');
 await assert.rejects(unlock(1,'strength'),/tree_path_locked/);
 const tree=(await unlock(1)).tree;
 assert.equal(tree.path,'intelligence');assert.deepEqual(tree.levels.slice(0,3),[1,1,0]);assert.equal(tree.free,after.points-3);
 await assert.rejects(unlock(2),/tree_node_closed/);
 // Węzeł 2 ma jeden poziom, węzeł 1 po jednym odrodzeniu najwyżej jeden z jednego.
 await assert.rejects(unlock(1,'intelligence',1),/tree_node_closed/);
 assert.equal((await rebirthBonuses(pool,hero.id)).spirit,Math.round(((after.bonuses.spirit??0)+3)*1000)/1000);

 // Węzeł 1: Zenkai Power po walce PvM, do statystyki wylosowanej z pięciu.
 const {snapshot:treed}=await loadPlayerState(pool,hero.id,revision,{mode:'pvm',pve:true});
 assert.equal(treed.rebirth.zenkaiPvm,100);
 const roll=await pool.connect();
 try{await rollPvmZenkai(roll,{character_id:hero.id,revision_id:revision},treed,10,()=>0);}finally{roll.release();}
 assert.ok(Number((await one('SELECT zenkai_strength FROM character_power_tower WHERE character_id=$1',[hero.id])).zenkai_strength)>0);

 // Reset za Zeni: bez pieniędzy odmowa, z pieniędzmi punkty wracają, ścieżka zostaje.
 const reset=()=>service.tree(player.id,hero.id,{action:'reset',path:'intelligence',node:0,level:2});
 await assert.rejects(reset(),/insufficient_funds/);
 await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'zeni',80) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=80",[hero.id]);
 const cleared=(await reset()).tree;
 assert.ok(cleared.levels.every(n=>n===0));assert.equal(cleared.path,'intelligence');assert.equal(cleared.free,after.points);
 assert.equal((await one("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='zeni'",[hero.id])).balance,'30');
 // +50% EXP (i ułamek z bonusu „Poziom ponad ścianę”).
 await grant(100);
 assert.ok(['150','155'].includes((await level()).experience));
});

test('[T-009] ścieżka Energii KI: poziomy, umiejętności w układzie, trening i walka',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix='ki'+Date.now().toString(36),auth=new AuthService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await new CharacterService(pool).create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 // Migracja wpisała do opublikowanej treści to samo, co domyślne zasady w kodzie (nazwy można zmieniać w kreatorze).
 const {rows:[published]}=await pool.query("SELECT r.id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.definition_id='rebirth'");
 validateRebirthRules(published.data);
 // Węzeł 1 zmienił już pierwszy test tego pliku (kolejne rewizje kopiują jego zmianę).
 assert.deepEqual(published.data.tree.paths.ki.slice(1),defaultRebirthRules.tree.paths.ki.slice(1));
 assert.deepEqual(published.data.tree.paths.endurance.slice(1),defaultRebirthRules.tree.paths.endurance.slice(1));
 assert.deepEqual(published.data.tree.paths.strength.slice(1),defaultRebirthRules.tree.paths.strength.slice(1));
 assert.deepEqual(published.data.tree.paths.speed.slice(1),defaultRebirthRules.tree.paths.speed.slice(1));
 // Węzeł 2 i 3 Inteligencji zmienił pierwszy test.
 assert.deepEqual(published.data.tree.paths.intelligence.slice(3),defaultRebirthRules.tree.paths.intelligence.slice(3));
 assert.deepEqual(published.data.tree.kiRules,defaultRebirthRules.tree.kiRules);
 // Nowa rewizja z włączonym odrodzeniem.
 const c=await pool.connect();let revision;
 try{
  await c.query('BEGIN');
  revision=(await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[published.id])).rows[0].id;
  await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[published.id,revision]);
  await c.query("UPDATE content_definitions SET data=data||'{\"enabled\":true}'::jsonb WHERE revision_id=$1 AND definition_id='rebirth'",[revision]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[published.id]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[revision]);
  await c.query('COMMIT');
 }finally{c.release();}
 const snapshot=async()=>(await loadPlayerState(pool,hero.id,revision,{mode:'pvp'})).snapshot;
 const plain=await snapshot();
 await pool.query("INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,1,100,'{}','{}')",[hero.id]);
 assert.deepEqual({...await snapshot(),rebirth:undefined},{...plain,rebirth:undefined},'bez węzłów ta sama postać do walki');
 const unlock=(node,level)=>service.tree(player.id,hero.id,{action:'unlock',path:'ki',node,level});
 await assert.rejects(unlock(1,0),/tree_node_closed/,'poprzedni węzeł zamknięty');
 await unlock(0,0);await unlock(0,1);
 await assert.rejects(unlock(0,2),/tree_node_closed/,'2 poziomy na odrodzenie');
 await assert.rejects(unlock(0,1),/rebirth_conflict/);
 for(let node=1;node<16;node++)await unlock(node,0);
 await unlock(10,1);
 const view=(await service.read(player.id,hero.id)).tree;
 assert.equal(view.free,100-20);/* węzeł 1 kosztuje tu 2 */assert.deepEqual(view.levels,[2,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1]);
 const treed=await snapshot();
 assert.deepEqual(Object.keys(treed.kiTree).sort(),['auraOrder','drainBase','kiAttack','kiAura','kiAwaken','kiDisintegrate','kiDominance','kiDrain','kiEndurance','kiIgnore','kiMind','kiOverload','kiShare','kiZap','perEndurance','perStrength','shares','skillOrder','worldBossImmune']);
 assert.equal(treed.kiTree.kiDrain.cost,4500);assert.equal(treed.rebirth.overLevel,50);
 // Układ walki dostaje ruchy kupionych węzłów.
 const layout=await combatLayoutHandler({authenticate:async()=>({id:player.id})},pool)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero.id+'/combat-layout/pvp');
 assert.deepEqual(layout.body.tree,[{id:'zap'},{id:'drain'},{id:'overload'}]);
 assert.equal((await loadTrainingModifiers(pool,hero.id,revision)).kiTrainingPct,2);
 // Rewizja sprzed migracji 233 (trzymają ją trwające walki), włączona: czyta się, zamiast rzucać invalid_content_definition.
 const old=await pool.connect();let oldRevision;
 try{
  await old.query('BEGIN');
  oldRevision=(await old.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[revision])).rows[0].id;
  await old.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[revision,oldRevision]);
  const {rows:[{data}]}=await old.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND definition_id='rebirth'",[oldRevision]);
  delete data.tree.levelsPerRebirth;delete data.tree.kiRules;
  for(const nodes of Object.values(data.tree.paths))for(const n of nodes)for(const key of ['step','levels','extra','kiCost','kiCostStep','cooldown'])delete n[key];
  await old.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND definition_id='rebirth'",[oldRevision,JSON.stringify(data)]);
  await old.query('COMMIT');
 }finally{old.release();}
 const past=(await loadPlayerState(pool,hero.id,oldRevision,{mode:'pvm',pve:true})).snapshot;
 assert.ok(Object.values(past.rebirth).every(Number.isFinite));
 // Układ PvP: umiejętność drzewka staje się ruchem w pojedynku.
 const moves=[...Array(21).fill(null)];moves[0]='tree:drain';
 await saveCombatLayout(pool,hero.id,revision,'pvp',moves);
 assert.deepEqual((await loadCombatLayoutMoves(pool,hero.id,revision,'pvp'))[0],{kind:'tree',id:'drain'});
 // Mapa: parametry ścieżki trafiają na postać w walce.
 const state={hero:{hp:1,ki:1,waveEnabled:false}};
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.kiZap.value,20);assert.equal(state.hero.kiAwake,false);assert.equal(state.hero.kiTree.manual,undefined);
 // Wyłącznik samoczynnych umiejętności jest zapamiętany dla postaci i trafia do walki na mapie.
 assert.equal((await service.tree(player.id,hero.id,{action:'auto',path:'ki',node:0,level:0})).tree.auto,false);
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.manual,true);
 assert.equal((await service.read(player.id,hero.id)).tree.auto,false);
 assert.equal((await service.tree(player.id,hero.id,{action:'auto',path:'ki',node:0,level:1})).tree.auto,true);
});

test('[T-011] ścieżka Wytrzymałości: zakup, umiejętności w układzie, trening i walka',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix='en'+Date.now().toString(36),auth=new AuthService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await new CharacterService(pool).create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 // Rewizja z włączonym odrodzeniem została po poprzednim teście.
 const {rows:[{id:revision}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 await pool.query("INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,1,100,'{}','{}')",[hero.id]);
 for(let node=0;node<16;node++)await service.tree(player.id,hero.id,{action:'unlock',path:'endurance',node,level:0});
 const {snapshot}=await loadPlayerState(pool,hero.id,revision,{mode:'pvp'});
 assert.deepEqual(Object.keys(snapshot.kiTree).filter(k=>k.startsWith('end')).sort(),['endBastion','endCharge','endDrain','endFury','endMountain','endReflect','endRegen','endSecond','endStone','endStrength','endWave','endWill']);
 const layout=await combatLayoutHandler({authenticate:async()=>({id:player.id})},pool)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero.id+'/combat-layout/pvp');
 assert.deepEqual(layout.body.tree,[{id:'wave'},{id:'regen'},{id:'charge'}]);
 const moves=[...Array(21).fill(null)];moves[0]='tree:charge';
 await saveCombatLayout(pool,hero.id,revision,'pvp',moves);
 assert.deepEqual((await loadCombatLayoutMoves(pool,hero.id,revision,'pvp'))[0],{kind:'tree',id:'charge'});
 assert.equal((await loadTrainingModifiers(pool,hero.id,revision)).enduranceTrainingPct,1.5);
 const state={hero:{hp:1,ki:1,waveEnabled:false}};
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.endCharge.value,100.1);
 assert.equal((await service.tree(player.id,hero.id,{action:'auto',path:'endurance',node:0,level:0})).tree.auto,false);
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.manual,true);
});

test('[T-012] ścieżka Siły: zakup, umiejętności w układzie, trening i walka',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix='st'+Date.now().toString(36),auth=new AuthService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await new CharacterService(pool).create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 const {rows:[{id:revision}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 await pool.query("INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,5,200,'{}','{}')",[hero.id]);
 // Po 10 poziomów: od 10. Słaby Punkt ma dwa punkty.
 for(let node=0;node<16;node++)for(let level=0;level<10;level++)await service.tree(player.id,hero.id,{action:'unlock',path:'strength',node,level});
 const {snapshot}=await loadPlayerState(pool,hero.id,revision,{mode:'pvp'});
 assert.deepEqual(Object.keys(snapshot.kiTree).filter(k=>k.startsWith('str')).sort(),['strCrush','strDaze','strFinish','strFrenzy','strGiant','strRage','strSurge','strThird','strTwin','strVigor','strWeak','strWrath']);
 assert.deepEqual(snapshot.kiTree.weak,{rolls:11,hits:3,points:2});
 const layout=await combatLayoutHandler({authenticate:async()=>({id:player.id})},pool)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero.id+'/combat-layout/pvp');
 assert.deepEqual(layout.body.tree,[{id:'crush'},{id:'daze'},{id:'rage'}]);
 const moves=[...Array(21).fill(null)];moves[0]='tree:rage';
 await saveCombatLayout(pool,hero.id,revision,'pvp',moves);
 assert.deepEqual((await loadCombatLayoutMoves(pool,hero.id,revision,'pvp'))[0],{kind:'tree',id:'rage'});
 assert.equal((await loadTrainingModifiers(pool,hero.id,revision)).strengthTrainingPct,6);
 const state={hero:{hp:1,ki:1,waveEnabled:false}};
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.strRage.value,11);
 assert.equal((await service.read(player.id,hero.id)).tree.kiRules.weakShownTopPct,30);
});

test('[T-014] ścieżka Inteligencji: zakup, umiejętności w układzie, trening i walka',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 t.after(()=>pool.end());
 const suffix='in'+Date.now().toString(36),auth=new AuthService(pool),service=new RebirthService(pool);
 const player=await auth.register('rb_'+suffix,'test-password'),hero=await new CharacterService(pool).create(player.id,{name:'Rb '+suffix,raceId:'saiyan'});
 // Pierwszy test tego pliku podmienił węzły 2 i 3: tu nowa rewizja ze ścieżką znów domyślną.
 const c=await pool.connect();let revision;
 try{
  await c.query('BEGIN');
  const {rows:[{id:previous,data}]}=await c.query("SELECT r.id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.definition_id='rebirth'");
  revision=(await c.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[previous])).rows[0].id;
  await c.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[previous,revision]);
  data.tree.paths.intelligence=defaultRebirthRules.tree.paths.intelligence;
  await c.query("UPDATE content_definitions SET data=$2 WHERE revision_id=$1 AND definition_id='rebirth'",[revision,JSON.stringify(data)]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[previous]);
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[revision]);
  await c.query('COMMIT');
 }finally{c.release();}
 await pool.query("INSERT INTO character_rebirth(character_id,count,points,bonuses,baselines) VALUES($1,5,200,'{}','{}')",[hero.id]);
 for(let node=0;node<16;node++)for(let level=0;level<10;level++)await service.tree(player.id,hero.id,{action:'unlock',path:'intelligence',node,level});
 const {snapshot}=await loadPlayerState(pool,hero.id,revision,{mode:'pvp'});
 assert.deepEqual(Object.keys(snapshot.kiTree).filter(k=>k.startsWith('int')).sort(),['intBonus','intDuel','intFirst','intGenius','intInsight','intLast','intMirror','intParalyze','intRead','intShield','intStance','intSteal']);
 const layout=await combatLayoutHandler({authenticate:async()=>({id:player.id})},pool)({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+hero.id+'/combat-layout/pvp');
 assert.deepEqual(layout.body.tree,[{id:'mirror'},{id:'stance'},{id:'paralyze'}]);
 const moves=[...Array(21).fill(null)];moves[0]='tree:paralyze';
 await saveCombatLayout(pool,hero.id,revision,'pvp',moves);
 assert.deepEqual((await loadCombatLayoutMoves(pool,hero.id,revision,'pvp'))[0],{kind:'tree',id:'paralyze'});
 assert.equal((await loadTrainingModifiers(pool,hero.id,revision)).intTrainingPct,6);
 const state={hero:{hp:1,ki:1,waveEnabled:false}};
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.intParalyze.value,70);assert.equal(state.hero.kiTree.intDuel.value,11);assert.equal(state.hero.insight,false);
 // Boss grupowy to nie „sam na sam”.
 state.shared=true;
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.intDuel,undefined);
 assert.equal((await service.tree(player.id,hero.id,{action:'auto',path:'intelligence',node:0,level:0})).tree.auto,false);
 await refreshWorldPlayer(pool,state,{character_id:hero.id,revision_id:revision},{random:()=>.999});
 assert.equal(state.hero.kiTree.manual,true);
});

