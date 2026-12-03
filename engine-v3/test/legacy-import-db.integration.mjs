import {arenaSelection} from '../src/battle/arena-selection.mjs';
import {fightArena} from '../src/battle/arena-service.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {importLegacyTestAccount,importLegacyAccount} from '../tools/import-legacy-test-account.mjs';
test('disposable legacy import persists once, preserves exact wallet and rolls back conflicts',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),login='import_'+randomUUID().slice(0,8);
  const account=await auth.register(login,'test-password');
  const legacyId=randomUUID(),character={id:legacyId,name:'Imported',race:'Saiyan',level:15,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}};
  const save={dboidle_inventory_v1_:JSON.stringify(['dragon-ball-dust','dragon-ball-dust']),dboidle_inventory_positions_v1_:JSON.stringify({items:['dragon-ball-dust','dragon-ball-dust'],positions:[{page:1,cell:3},null]}),dboidle_gold_v1_:'99999999999999999999',dboidle_spiritual_v1_:JSON.stringify({level:2,points:1.5,bonuses:{stats:1},session:null,log:['LV 2: Wszystkie statystyki +1']}),dboidle_smith_exp_v1_:'100',dboidle_skills_v1_:JSON.stringify({medytacja:1,ogluszenie:1,kowalstwo:1}),dboidle_technique_quest_unlock_v1_:JSON.stringify({fala_uderzeniowa:true}),dboidle_techniques_v1_:JSON.stringify({fala_uderzeniowa:2}),dboidle_combat_layout_v1_:JSON.stringify({story:['tech:fala_uderzeniowa','skill:ogluszenie',...Array(19).fill(null)]})};
  character.stats.questDefenseBonus=50;
  character.questRewards={'lagoon-training-dummies-10-v1':true,'mountain-wanderer-stats-v1':true,'mountain-wanderer-defense-v1':true};
  save.dboidle_mountain_wanderer_v1_=JSON.stringify({state:'bean-completed',kills:50});
  save.dboidle_equipped_v1_=JSON.stringify({'Główny':{pas:'starter-white-belt~1~p~bdefense:100:0'}});
  const startedAt=Date.now()-7200000;
  save.dboidle_training_v1_=JSON.stringify({body:{attribute:'Siła',hours:1,levelAtStart:15,reward:17,startedAt,endsAt:startedAt+3600000}});
  save.dboidle_upgrade_slot_v1_=JSON.stringify({ref:'starter-white-belt~2',position:{page:1,cell:4}});
  save.dboidle_daily_v1_=JSON.stringify({day:'2026-01-01',kills:15,bosses:3,quests:1,claimed:[true,true,true],points:1});
  save.dboidle_dragon_wallet_v1_=JSON.stringify({coins:12,activityPoints:7,signs:[]});
  save.dboidle_dashboard_v1_=JSON.stringify({battlePoints:1234,fame:-20,bosses:5,pvpWins:7,tournaments:2});
  save.dboidle_forest_boss_wins_daily_v1_=JSON.stringify({byBoss:{centralForest:{day:'2026-11-30',used:3,lastWin:Date.parse('2026-11-30T12:00:00Z')}}});
  save.dboidle_quest_laguna_v1_=JSON.stringify({state:'completed',kills:10});
  save.dboidle_quest_laguna_belt_v1_=JSON.stringify({state:'dialog'});
  save.dboidle_world_v1_=JSON.stringify({location:'laguna',x:725,y:552,dir:'right'});
  save.dboidle_pve_settings_v1_=JSON.stringify({red:true,redAt:55,blue:false,blueAt:35,green:true,greenMinutes:20,techniques:['fala_uderzeniowa']});
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old',characters:[{character,save}]}]};
  const input={bundle,legacyLogin:'old',accountId:account.id};
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:1,replayed:0});
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:0,replayed:1});
  const {rows:[hero]}=await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id]);
  const profile=await new CharacterService(pool).get(account.id,hero.id);
  assert.equal(profile.wallets.dragon_coin,'12');
  assert.equal((await pool.query('SELECT points::text FROM character_daily_activity_totals WHERE character_id=$1',[hero.id])).rows[0].points,'7');
  assert.equal((await pool.query("SELECT claimed_mask FROM character_daily_activities WHERE character_id=$1 AND activity_day='2026-01-01'",[hero.id])).rows[0].claimed_mask,7);
  assert.equal(profile.dashboardMetrics.battlePoints,'1234');assert.equal(profile.dashboardMetrics.fame,'-20');
  assert.equal(profile.dashboardMetrics.tournaments,'2');assert.equal(profile.battleStats.bossWins,'5');assert.equal(profile.battleStats.pvpWins,'7');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM battle_records WHERE character_id=$1',[hero.id])).rows[0].n,0);
  assert.deepEqual((await pool.query('SELECT boss_id,used,victory_day::text AS day FROM legacy_boss_daily_usage WHERE character_id=$1',[hero.id])).rows,[{boss_id:'centralforest:boss',used:3,day:'2026-11-30'}]);
  const trainer=new TrainingService(pool),job=await trainer.status(account.id,hero.id);
  assert.equal(job.ready,true);assert.deepEqual(job.parameters,{attribute:'strength',hours:1,levelAtStart:15,reward:17});
  assert.equal((await pool.query("SELECT value::text FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[hero.id])).rows[0].value,'4.00000000');
  await trainer.finish(account.id,hero.id,job.id);await trainer.finish(account.id,hero.id,job.id);
  assert.equal((await pool.query("SELECT value::text FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[hero.id])).rows[0].value,'21.00000000');
  const {rows:[location]}=await pool.query('SELECT map_id,position_x,position_y FROM character_world_location WHERE character_id=$1',[hero.id]);
  assert.equal(location.map_id,'laguna');assert.equal(Number(location.position_x),725);assert.equal(Number(location.position_y),552);
  const {rows:[settings]}=await pool.query('SELECT settings FROM character_world_settings WHERE character_id=$1',[hero.id]);
  assert.deepEqual(settings.settings,{waveEnabled:true,techniqueId:'fala_uderzeniowa',beans:{red:true,redAt:55,blue:false,blueAt:35,green:true,greenMinutes:20}});
  const {rows:quests}=await pool.query('SELECT quest_id,step_index,completed FROM character_quest_progress WHERE character_id=$1 ORDER BY quest_id',[hero.id]);
  assert.deepEqual(quests,[{quest_id:'lagoon-training-dummies',step_index:2,completed:true},{quest_id:'lagoon-white-belt',step_index:2,completed:false},{quest_id:'mountain-wanderer',step_index:4,completed:true}]);
  assert.equal((await pool.query("SELECT value::text FROM character_quest_bonuses WHERE character_id=$1 AND bonus_id='questDefenseBonus'",[hero.id])).rows[0].value,'50');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM character_quest_step_claims WHERE character_id=$1',[hero.id])).rows[0].n,8);
  assert.equal((await pool.query('SELECT counter FROM character_quest_step_counters WHERE character_id=$1 AND quest_id=$2 AND step_index=1',[hero.id,'lagoon-training-dummies'])).rows[0].counter,'10');
  const {rows:[wallet]}=await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id]);
  assert.equal(wallet.balance,'99999999999999999999');
  const {rows:items}=await pool.query('SELECT definition_id,quality_id,quantity,bag_slot FROM inventory_items WHERE character_id=$1 AND bag_slot IS NOT NULL ORDER BY bag_slot',[hero.id]);
  assert.equal(items.length,2);assert.deepEqual(items[0],{definition_id:'dragon-ball-dust',quality_id:'common',quantity:'2',bag_slot:63});assert.equal(items[1].definition_id,'starter-white-belt');assert.equal(items[1].bag_slot,64);
  const {rows:[worn]}=await pool.query("SELECT definition_id,upgrade_level,attributes FROM inventory_items WHERE character_id=$1 AND equipment_slot='main:pas'",[hero.id]);
  assert.deepEqual(worn,{definition_id:'starter-white-belt',upgrade_level:1,attributes:{reinforced:true,plans:[['defense',100,0]]}});
  assert.equal((await pool.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[hero.id])).rows[0].experience,100);
  assert.equal((await pool.query('SELECT * FROM character_skills WHERE character_id=$1',[hero.id])).rowCount,3);
  assert.equal((await pool.query('SELECT level FROM character_techniques WHERE character_id=$1',[hero.id])).rows[0].level,2);
  assert.equal((await pool.query('SELECT moves FROM character_combat_layouts WHERE character_id=$1',[hero.id])).rows[0].moves[0],'tech:fala_uderzeniowa');
  const {rows:[spirit]}=await pool.query('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1',[hero.id]);
  assert.deepEqual(spirit,{level:2,points:'1.50',bonuses:{stats:1}});
  assert.deepEqual((await pool.query('SELECT entries FROM legacy_test_spirit_history WHERE character_id=$1',[hero.id])).rows[0].entries,['LV 2: Wszystkie statystyki +1']);
  const service=new SpiritService(pool,{loadModifiers:async()=>({}),random:()=>0});
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query('UPDATE character_spirit_progress SET points=7 WHERE character_id=$1',[hero.id]);
  await pool.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'spirit',now()-interval '2 minutes',now()-interval '1 minute','active','{}'::jsonb)",[hero.id,revision.id]);
  const firstStatus=await service.status(account.id,hero.id);
  assert.equal(firstStatus.state.level,3);
  assert.deepEqual(firstStatus.history,[{level:3,bonus:'stats'}]);
  assert.deepEqual(firstStatus.legacyHistory,['LV 2: Wszystkie statystyki +1']);
  const afterReload=await new SpiritService(pool).status(account.id,hero.id);
  assert.equal(afterReload.session,null);
  assert.deepEqual(afterReload.history,firstStatus.history);
  assert.deepEqual(afterReload.legacyHistory,firstStatus.legacyHistory);
  const stranger=await auth.register('other_'+randomUUID().slice(0,8),'test-password');
  await assert.rejects(service.status(stranger.id,hero.id),/character_missing/);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM character_spirit_advancements WHERE character_id=$1',[hero.id])).rows[0].n,1);
  const changed=structuredClone(bundle);changed.accounts[0].characters[0].save.dboidle_gold_v1_='100';
  await assert.rejects(importLegacyTestAccount(pool,{...input,bundle:changed}),/legacy_import_conflict/);
  assert.equal((await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id])).rowCount,1);
 }finally{await pool.end();}
});

test('editor quest progress is imported once from the published catalog without paying historical rewards',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=randomUUID().slice(0,8);
  const account=await new AuthService(pool).register('editorimport_'+suffix,'test-password');
  const character={id:randomUUID(),name:'Editor '+suffix,race:'Saiyan',level:65,stats:{strength:504,speed:505,endurance:506,intelligence:502,ki:502},questRewards:{'gm-quest:nowy-quest-2:1':true}};
  const save={dboidle_gm_quest_v1_:JSON.stringify({'nowy-quest-2':JSON.stringify({stage:2,kills:0,won:true}),'nowy-quest-3':JSON.stringify({stage:4,kills:0})})};
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old-editor',characters:[{character,save}]}]};
  const input={bundle,legacyLogin:'old-editor',accountId:account.id};
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:1,replayed:0});
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:0,replayed:1});
  const {rows:[hero]}=await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id]);
  assert.deepEqual((await pool.query('SELECT quest_id,step_index,completed FROM character_quest_progress WHERE character_id=$1 ORDER BY quest_id',[hero.id])).rows,[
   {quest_id:'nowy-quest-2',step_index:2,completed:false},
   {quest_id:'nowy-quest-3',step_index:4,completed:false}
  ]);
  assert.deepEqual((await pool.query('SELECT quest_id,step_index,counter::text FROM character_quest_step_counters WHERE character_id=$1 ORDER BY quest_id,step_index',[hero.id])).rows,[
   {quest_id:'nowy-quest-2',step_index:1,counter:'1000'},
   {quest_id:'nowy-quest-2',step_index:2,counter:'1'}
  ]);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM character_quest_step_claims WHERE character_id=$1',[hero.id])).rows[0].n,6);
  assert.equal((await pool.query("SELECT value::text FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[hero.id])).rows[0].value,'504.00000000');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM battle_records WHERE character_id=$1',[hero.id])).rows[0].n,0);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id IN ('small-dragon-balls','red-ribbon-badge','dragon-radar','quest-turtle-stone')",[hero.id])).rows[0].n,0);
 }finally{await pool.end();}
});

test('native northern pickup import preserves the pending ball and blocks duplicate pickup receipts',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=randomUUID().slice(0,8);
  const account=await new AuthService(pool).register('northimport_'+suffix,'test-password');
  const character={id:randomUUID(),name:'North '+suffix,race:'Saiyan',level:35,stats:{strength:504,speed:505,endurance:506,intelligence:502,ki:502,questMaxHp:30,questAttackSpeedPct:10},questRewards:Object.fromEntries(['general','injury','stats-first','attack-speed','stats-last','bag','heal','quest-red-staff','north-pickup-ball'].map(key=>['high-tower-journey-'+key,true]))};
  const save={
   dboidle_central_woodcutter_v1_:JSON.stringify({stage:4,won:true,rewarded:true}),
   dboidle_high_tower_journey_v1_:JSON.stringify({stage:21,cleared:false,version:3}),
   dboidle_north_journey_v1_:JSON.stringify({stage:3,kills:0,won:false}),
   dboidle_inventory_v1_:JSON.stringify(['quest-three-star-ball'])
  };
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old-north',characters:[{character,save}]}]};
  const input={bundle,legacyLogin:'old-north',accountId:account.id};
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:1,replayed:0});
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:0,replayed:1});
  const {rows:[hero]}=await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id]);
  assert.deepEqual((await pool.query('SELECT pickup_id FROM character_map_pickup_claims WHERE character_id=$1',[hero.id])).rows,[{pickup_id:'north-pickup-ball'}]);
  assert.equal((await pool.query("SELECT quantity::text FROM inventory_items WHERE character_id=$1 AND definition_id='quest-three-star-ball'",[hero.id])).rows[0].quantity,'1');
  assert.equal((await pool.query("SELECT step_index FROM character_quest_progress WHERE character_id=$1 AND quest_id='north-journey'",[hero.id])).rows[0].step_index,3);
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  // Isolated fixture: place the imported character at the pickup to exercise
  // the normal receipt gate, independently from world traversal testing.
  await pool.query("UPDATE character_world_location SET map_id='mountainLake',position_x=720,position_y=784 WHERE character_id=$1",[hero.id]);
  const {collectMapPickup,listMapPickups}=await import('../src/content/map-pickups.mjs');
  const c=await pool.connect();
  try{
   await c.query('BEGIN');
   assert.ok(!(await listMapPickups(c,{characterId:hero.id,revisionId:rev.id})).some(p=>p.id==='north-pickup-ball'));
   await assert.rejects(collectMapPickup(c,{characterId:hero.id,revisionId:rev.id,pickupId:'north-pickup-ball'}),/pickup_already_claimed/);
  }finally{await c.query('ROLLBACK');c.release();}
  assert.equal((await pool.query("SELECT quantity::text FROM inventory_items WHERE character_id=$1 AND definition_id='quest-three-star-ball'",[hero.id])).rows[0].quantity,'1');
 }finally{await pool.end();}
});

test('legacy pending crafting can be claimed or discarded exactly once without charging again',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {listCrafts,finishCraft}=await import('../src/inventory/craft.mjs');
  const suffix=randomUUID().slice(0,8),account=await new AuthService(pool).register('craftimport_'+suffix,'test-password');
  const characters=['claim','discard'].map(action=>({character:{id:randomUUID(),name:action+' '+suffix,race:'Saiyan',level:10,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}},save:{dboidle_craft_pending_v1_:'smith-chi-1~0~q0',dboidle_gold_v1_:'12345',dboidle_smith_exp_v1_:'100'}}));
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old-craft',characters}]};
  const input={bundle,legacyLogin:'old-craft',accountId:account.id};
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:2,replayed:0});
  assert.deepEqual(await importLegacyTestAccount(pool,input),{created:0,replayed:2});
  const {rows:heroes}=await pool.query('SELECT id,name FROM characters WHERE account_id=$1',[account.id]);
  for(const hero of heroes){
   const action=hero.name.startsWith('claim')?'claim':'discard',ctx={accountId:account.id,characterId:hero.id};
   const before=await listCrafts(pool,ctx);
   assert.equal(before.pending.definitionId,'smith-chi-1');
   assert.equal(before.pending.legacyImported,true);
   const request={...ctx,operationId:before.pending.operationId,action};
   const first=await finishCraft(pool,request);
   assert.equal(first.status,action==='claim'?'claimed':'discarded');
   assert.deepEqual(await finishCraft(pool,request),first);
   assert.equal((await listCrafts(pool,ctx)).pending,null);
   assert.equal((await pool.query("SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id='smith-chi-1' AND quality_id='common'",[hero.id])).rows[0].n,action==='claim'?1:0);
   assert.equal((await pool.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id])).rows[0].balance,'12345');
   assert.equal((await pool.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[hero.id])).rows[0].experience,100);
  }
 }finally{await pool.end();}
});

test('collector quest consumes exact materials and upgrades selected item once, including imported progress',async()=>{
 const {QuestService}=await import('../src/content/quest-service.mjs');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'dboidle_import_lab');
  const auth=new AuthService(pool),suffix=randomUUID().slice(0,8),account=await auth.register('collector_'+suffix,'test-password'),stranger=await auth.register('collector_other_'+suffix,'test-password');
  // Explicit disposable inventory fixture, not an end-to-end loot simulation.
  const materials=[['quest-turtle-stone',50],['small-dragon-balls',20],['red-ribbon-badge',50],['dragon-radar',50]];
  const inventory=materials.flatMap(([id,n])=>Array(n+1).fill(id));
  inventory.push('starter-white-belt~2','starter-white-belt~9');
  const character={id:randomUUID(),name:'Collector '+suffix,race:'Saiyan',level:65,stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}};
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old-collector',characters:[{character,save:{dboidle_inventory_v1_:JSON.stringify(inventory),dboidle_gold_v1_:'10000'}}]}]};
  await importLegacyTestAccount(pool,{bundle,legacyLogin:'old-collector',accountId:account.id});
  const {rows:[hero]}=await pool.query('SELECT id FROM characters WHERE account_id=$1',[account.id]);
  const service=new QuestService(pool),id='nowy-quest-3',args=[account.id,hero.id,id];
  await assert.rejects(service.start(...args),/quest_wrong_map/);
  await pool.query("UPDATE character_world_location SET map_id='armyBase',position_x=1144,position_y=65 WHERE character_id=$1",[hero.id]);
  assert.ok((await service.catalog(account.id,hero.id)).some(q=>q.id===id&&!q.started));
  assert.equal((await service.start(...args)).step_index,0);
  const journal=(await service.list(account.id,hero.id)).find(q=>q.quest_id===id);
  assert.equal(journal.name,'Wyzwanie Zbieracza');assert.equal(journal.total_steps,6);assert.equal(journal.map_id,'armyBase');
  const qty=async item=>(await pool.query('SELECT COALESCE(sum(quantity),0)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero.id,item])).rows[0].n;
  for(const [step,[item,n]] of materials.entries()){
   assert.equal(await qty(item),n+1);
   assert.equal((await service.claim(...args,step)).step_index,step+1);
   assert.equal(await qty(item),1);
   await assert.rejects(service.claim(...args,step),/quest_step_conflict/);
  }
  assert.equal((await service.catalog(account.id,hero.id)).find(q=>q.id===id).requirementReady,true);
  const candidates=await service.upgradeCandidates(...args,4),selected=candidates.find(i=>i.from===2&&i.to===9);
  assert.ok(selected);
  assert.ok(!candidates.some(i=>i.from>=9));
  await assert.rejects(service.claim(...args,4),/quest_upgrade_selection_required/);
  await assert.rejects(service.claim(...args,4,randomUUID()),/quest_upgrade_item_unavailable/);
  await assert.rejects(service.claim(stranger.id,hero.id,id,4,selected.id),/character_missing/);
  const before=(await pool.query('SELECT * FROM inventory_items WHERE id=$1',[selected.id])).rows[0];
  const outcomes=await Promise.allSettled([service.claim(...args,4,selected.id),service.claim(...args,4,selected.id)]);
  assert.equal(outcomes.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(outcomes.filter(r=>r.status==='rejected'&&r.reason.message==='quest_step_conflict').length,1);
  const after=(await pool.query('SELECT * FROM inventory_items WHERE id=$1',[selected.id])).rows[0];
  assert.equal(after.upgrade_level,9);
  for(const key of ['id','definition_id','bag_slot','quality_id','quantity','attributes'])assert.deepEqual(after[key],before[key]);
  const reforge=await qty('upgrade-reforger');
  assert.equal((await service.claim(...args,5)).completed,true);
  const completed=(await service.list(account.id,hero.id)).find(q=>q.quest_id===id);
  assert.equal(completed.name,'Wyzwanie Zbieracza');assert.equal(completed.completed,true);assert.equal(completed.map_id,null);
  assert.equal(await qty('upgrade-reforger'),reforge+1);
  await assert.rejects(service.claim(...args,5),/quest_step_conflict/);
  assert.equal(await qty('upgrade-reforger'),reforge+1);
  assert.equal((await pool.query("SELECT balance::text FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id])).rows[0].balance,'10000');
 }finally{await pool.end();}
});

test('operator rehearsal rolls back and apply preserves historical race, dungeon entry and unclaimed chest',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool);
  const account=await auth.register('import_work_'+randomUUID().slice(0,8),'test-password');
  const [{name:targetDatabase}]=(await pool.query('SELECT current_database() AS name')).rows;
  const opponent=await auth.register('import_peer_'+randomUUID().slice(0,8),'test-password');
  const legacyOpponent=randomUUID();
  const character={id:randomUUID(),name:'Tower migrant',race:'Nameczanin',level:50,
   stats:{strength:4,speed:5,endurance:6,intelligence:2,ki:2}};
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(new Date());
  const rival={...character,id:legacyOpponent,name:'Tower rival'};
  await importLegacyAccount(pool,{bundle:{format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'peer',characters:[{character:rival,save:{}}]}]},legacyLogin:'peer',accountId:opponent.id},{targetDatabase});
  const save={dboidle_high_tower_entry_day_v1_:JSON.stringify({day,used:1}),dboidle_high_tower_pending_v1_:'1',
   dboidle_arena_v1_:JSON.stringify({day,fights:4,refreshes:1,opponents:[legacyOpponent],opponentCooldowns:{[legacyOpponent]:Date.now()}}),
   dboidle_battle_v1_:JSON.stringify({status:'finished',exp:99,expCredited:true,gold:87,kills:1,loot:[{id:'dragon-ball-dust'},{id:'dragon-ball-dust'}]}),
   dboidle_turtle_first_drop_v1_:'1'};
  const bundle={format:'dboidle-test-export-v1',catalog:[],accounts:[{login:'old',characters:[{character,save}]}]};
  const input={bundle,legacyLogin:'old',accountId:account.id};
  await assert.rejects(importLegacyAccount(pool,input,{targetDatabase:'different_database'}),/legacy_import_database_mismatch/);
  assert.deepEqual(await importLegacyAccount(pool,input,{targetDatabase,dryRun:true}),{created:1,replayed:0});
  assert.equal((await pool.query('SELECT 1 FROM characters WHERE account_id=$1',[account.id])).rowCount,0);
  assert.deepEqual(await importLegacyAccount(pool,input,{targetDatabase}),{created:1,replayed:0});
  assert.deepEqual(await importLegacyAccount(pool,input,{targetDatabase}),{created:0,replayed:1});
  const {rows:[hero]}=await pool.query('SELECT id,race_id FROM characters WHERE account_id=$1',[account.id]);
  assert.equal(hero.race_id,'nameczanin');
  assert.equal((await pool.query('SELECT entry_day::text AS day FROM character_high_tower_entries WHERE character_id=$1',[hero.id])).rows[0].day,day);
  const {rows:[battle]}=await pool.query("SELECT status,state FROM active_world_battles WHERE character_id=$1 AND encounter_id='mountainlake:dungeon'",[hero.id]);
  assert.equal(battle.status,'finished');
  assert.deepEqual(battle.state.pendingLoot,[{definitionId:'high-tower-chest',qualityId:'uncommon',quantity:1}]);
  const {rows:[legacy]}=await pool.query("SELECT state FROM active_world_battles WHERE character_id=$1 AND encounter_id='legacy:finished'",[hero.id]);
  assert.deepEqual(legacy.state.pendingLoot,[{definitionId:'dragon-ball-dust',qualityId:'common',quantity:2}]);
  assert.equal((await new CharacterService(pool).get(account.id,hero.id)).wallets.gold,'87');
  assert.equal((await pool.query('SELECT experience::text FROM characters WHERE id=$1',[hero.id])).rows[0].experience,'0');
  const selected=await arenaSelection(pool,account.id,hero.id);
  assert.equal(selected.fights,4);
  assert.equal(selected.refreshes,1);
  assert.equal(selected.opponents.length,1);
  assert.equal(selected.opponents[0].name,'Tower rival');
  assert.ok(selected.opponents[0].cooldown_seconds>0);
  await assert.rejects(fightArena(pool,account.id,hero.id,{opponentId:selected.opponents[0].id,operationId:randomUUID()}),/arena_opponent_cooldown/);
  assert.equal((await pool.query('SELECT 1 FROM battle_records WHERE character_id=$1',[hero.id])).rowCount,0);
 }finally{await pool.end();}
});
