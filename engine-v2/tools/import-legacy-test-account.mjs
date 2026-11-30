import {legacyArena,legacyFinishedBattle,persistLegacyCombat} from './legacy-combat.mjs';
import {legacyHighTower,persistLegacyHighTower} from './legacy-high-tower.mjs';
import {saveZenExpiry} from '../src/character/zen-effects.mjs';
import {legacyTraining,legacyUpgradeSlot,reviewLegacyZen,legacyPendingCraft,persistLegacyPendingCraft} from './legacy-sessions.mjs';
import {legacyActivities,persistLegacyActivities} from './legacy-activities.mjs';
import {legacyItemAttributes} from './legacy-item-attributes.mjs';
import {legacyQuests,persistLegacyQuests,legacyQuestBonuses,legacyPickupClaims,persistLegacyPickupClaims} from './legacy-quests.mjs';
import {legacyWorld,legacyImportMaps} from './legacy-world.mjs';
import {saveWorldSettings} from '../src/battle/world-settings.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {previewLegacyImport,knownKeys,decodeLegacyItemRef,legacyRaceId} from './preview-legacy-import.mjs';
import {defaultItemQuality,isEquipmentSlot} from '../src/content/item-definition.mjs';
import {validateItemScalingRules,isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {legacyProgress} from './legacy-progress.mjs';
import {changeWallet} from '../src/economy/wallet.mjs';
const stats=['strength','speed','endurance','intelligence','ki'];
const json=(save,key,fallback)=>Object.hasOwn(save,key)?JSON.parse(save[key]):fallback;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const fingerprint=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
// Import only explicitly supported state. Refuse the entire selected account on any unmapped data.
export function buildLegacyImportPlan(bundle,definitions,legacyLogin,{maps=[]}={}){
 const accounts=bundle?.accounts?.filter(a=>typeof a.login==='string'&&a.login.toLowerCase()===legacyLogin.toLowerCase())??[];
 if(accounts.length!==1)throw Error('legacy_account_missing_or_ambiguous');
 const selected={...bundle,accounts};
 const preview=previewLegacyImport(selected,definitions,{maps});
 if(preview.requiresManualReview)throw Error('legacy_import_review_required');
 const items=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 const scaling=validateItemScalingRules(definitions.find(d=>d.kind==='combat_rules'&&d.id==='item_scaling')?.data);
 return accounts[0].characters.map(({character:c,save})=>{
  const allowed=new Set(['id','name','race','level','stats','exp','childCode','questRewards']);
  if(Object.keys(c).some(k=>!allowed.has(k))||Object.keys(c.stats).some(k=>![...stats,'questDefenseBonus','questMaxHp','questAttackSpeedPct','questTechniqueDamagePct'].includes(k)))throw Error('legacy_character_fields_unmapped');
  if(c.childCode!==undefined&&(typeof c.childCode!=='string'||c.childCode.length>256))throw Error('invalid_legacy_child_code');
  const inventory=json(save,knownKeys.inventory,[]),layout=json(save,knownKeys.positions,null),equipment=json(save,knownKeys.equipment,{});
  const occupied=new Set(),bag=[];
  const convert=(ref,bagSlot,equipmentSlot)=>{
   const x=decodeLegacyItemRef(ref),d=items.get(x.id);
   if(x.level>(isEndlessEquipment(x.id)?2147483647:scaling.maxUpgrade))throw Error('legacy_item_level_unsupported');
   if(equipmentSlot&&(!isEquipmentSlot(d.slot)||(d.requiredLevel??1)>c.level||d.requiredRace&&d.requiredRace!==legacyRaceId(c.race)))throw Error('legacy_equipment_requirements');
   return {definitionId:x.id,qualityId:x.quality??defaultItemQuality(d),level:x.level,quantity:1,bagSlot,equipmentSlot,attributes:legacyItemAttributes(x,d)};
  };
  // Duplicate legacy refs may share a visual anchor. Stackable identical refs are coalesced;
  // individual equipment instances must occupy distinct cells.
  const stackGroups=new Map(),pending=[];
  for(const [i,ref] of inventory.entries()){
   const item=convert(ref,null,null),d=items.get(item.definitionId),pos=layout?.positions[i];
   const cell=pos?pos.page*60+pos.cell:null;
   if(d.stackable&&stackGroups.has(ref)){
    const previous=stackGroups.get(ref);previous.item.quantity++;
    if(cell!==null&&previous.cell!==null&&cell!==previous.cell)throw Error('legacy_stack_positions_conflict');
    if(previous.cell===null)previous.cell=cell;
    continue;
   }
   const row={item,cell};pending.push(row);if(d.stackable)stackGroups.set(ref,row);
  }
  const selected=legacyUpgradeSlot(save);
  if(selected){
   const item=convert(selected.ref,null,null),d=items.get(item.definitionId);
   if(d.stackable!==false||!isEquipmentSlot(d.slot))throw Error('legacy_upgrade_slot_invalid');
   const cell=selected.position?selected.position.page*60+selected.position.cell:null;
   // Return to the original cell unless another item already occupies it.
   pending.push({item,cell:cell!==null&&pending.some(row=>row.cell===cell)?null:cell});
  }
  for(const row of pending)if(row.cell!==null){
   if(occupied.has(row.cell))throw Error('legacy_inventory_position_conflict');
   occupied.add(row.cell);row.item.bagSlot=row.cell;
  }
  let free=0;
  for(const row of pending){
   if(row.item.bagSlot===null){
    while(occupied.has(free))free++;
    if(free>=6000)throw Error('legacy_inventory_full');
    row.item.bagSlot=free;occupied.add(free++);
   }
   bag.push(row.item);
  }
  for(const [set,slots] of Object.entries(equipment))for(const [slot,ref] of Object.entries(slots)){
   if(ref==null||ref==='')continue;
   bag.push(convert(ref,null,(set==='Główny'?'main':'pvp')+':'+slot));
  }
  const progress=legacyProgress(save,c.level,definitions),world=legacyWorld(save,progress,maps);
  const quests=legacyQuests(save,definitions,progress),questBonuses=legacyQuestBonuses(c,quests);
  return {world,quests,questBonuses,arena:legacyArena(save,c.id),finishedBattle:legacyFinishedBattle(save,definitions),highTower:legacyHighTower(save,c.level,definitions),pendingCraft:legacyPendingCraft(save,definitions,legacyRaceId(c.race)),pickupClaims:legacyPickupClaims(c,quests,definitions,save),training:legacyTraining(save,c.level),zenEffects:reviewLegacyZen(save),activity:legacyActivities(save,definitions),legacyId:c.id,hash:fingerprint({character:c,save}),name:c.name.trim(),raceId:legacyRaceId(c.race),level:c.level,experience:String(c.exp??0),childCode:c.childCode??'',stats:Object.fromEntries(stats.map(k=>[k,c.stats[k]])),progress,items:bag,wallets:{gold:save[knownKeys.gold]??'0',zeni:save[knownKeys.zeni]??'0',dragon_coin:String(json(save,knownKeys.dragon,{coins:0}).coins)}};
 });
}
export function importLegacyTestAccount(pool,input){
 return importLegacyAccount(pool,input,{targetDatabase:'dboidle_import_lab'});
}

// Shared operator import. The caller names the expected database before any write.
export async function importLegacyAccount(pool,{bundle,legacyLogin,accountId},{targetDatabase,dryRun=false}={}){
 if(typeof targetDatabase!=='string'||!targetDatabase||targetDatabase.length>63)throw Error('legacy_import_database_required');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows:[database]}=await c.query('SELECT current_database() AS name');
  if(database?.name!==targetDatabase)throw Error(targetDatabase==='dboidle_import_lab'?'legacy_import_requires_disposable_database':'legacy_import_database_mismatch');
  await c.query('SELECT pg_advisory_xact_lock(21472040)');
  const {rows:[account]}=await c.query('SELECT id,character_limit FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
  if(!account)throw Error('legacy_target_account_missing');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published' FOR SHARE");
  if(!revision)throw Error('missing_published_catalog');
  const {rows:definitions}=await c.query("SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1",[revision.id]);
  // Prevent map publication from changing the trusted geometry during this import.
  await c.query('SELECT pg_advisory_xact_lock(21472038)');
  const maps=await legacyImportMaps(c,{accounts:bundle.accounts.filter(a=>typeof a.login==='string'&&a.login.toLowerCase()===legacyLogin.toLowerCase())});
  const plan=buildLegacyImportPlan(bundle,definitions,legacyLogin,{maps});
  const {rows:used}=await c.query('SELECT slot FROM characters WHERE account_id=$1',[accountId]);
  const slots=new Set(used.map(r=>r.slot));let created=0,replayed=0;
  for(const entry of plan){
   const {rows:[previous]}=await c.query('SELECT account_id,source_hash FROM legacy_test_imports WHERE legacy_id=$1',[entry.legacyId]);
   if(previous){if(previous.account_id!==accountId||previous.source_hash!==entry.hash)throw Error('legacy_import_conflict');replayed++;continue;}
   let slot=0;while(slots.has(slot))slot++;
   if(slot>=account.character_limit)throw Error('legacy_account_slots_full');slots.add(slot);
   const {rows:[hero]}=await c.query('INSERT INTO characters(account_id,name,race_id,slot,level,experience,child_code,creation_revision_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',[accountId,entry.name,entry.raceId,slot,entry.level,entry.experience,entry.childCode,revision.id]);
   for(const [key,value] of Object.entries(entry.stats))await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[hero.id,key,value]);
   for(const [currency,balance] of Object.entries(entry.wallets)){
    await c.query('INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,$2,0)',[hero.id,currency]);
    if(BigInt(balance)>0n)await changeWallet(c,{characterId:hero.id,currencyId:currency,delta:BigInt(balance),operationId:randomUUID(),reason:'legacy save import'});
   }
   for(const item of entry.items)await c.query('INSERT INTO inventory_items(character_id,definition_id,quality_id,upgrade_level,quantity,bag_slot,equipment_slot,attributes) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',[hero.id,item.definitionId,item.qualityId,item.level,item.quantity,item.bagSlot,item.equipmentSlot,JSON.stringify(item.attributes)]);
   for(const [skill,rank] of Object.entries(entry.progress.skills))if(rank>0)await c.query('INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,$2,$3)',[hero.id,skill,rank]);
   if(entry.progress.smith>0)await c.query('INSERT INTO character_smith_progress(character_id,experience) VALUES($1,$2)',[hero.id,entry.progress.smith]);
   for(const technique of entry.progress.techniques)await c.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,$3)',[hero.id,technique.id,technique.level]);
   for(const layout of entry.progress.layouts)await c.query('INSERT INTO character_combat_layouts(character_id,mode,moves) VALUES($1,$2,$3::jsonb)',[hero.id,layout.mode,JSON.stringify(layout.moves)]);
   if(entry.progress.spirit){
    const {level,points,bonuses,log=[]}=entry.progress.spirit;
    await c.query('INSERT INTO character_spirit_progress(character_id,level,points,bonuses) VALUES($1,$2,$3,$4::jsonb)',[hero.id,level,points,JSON.stringify(bonuses)]);
    await c.query('INSERT INTO legacy_test_spirit_history(character_id,entries) VALUES($1,$2::jsonb)',[hero.id,JSON.stringify(log)]);
   }
   await c.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,$3,$4,clock_timestamp())",[hero.id,entry.world.position.mapId,entry.world.position.x,entry.world.position.y]);
   if(entry.world.settings)await saveWorldSettings(c,hero.id,entry.world.settings);
   await persistLegacyQuests(c,hero.id,revision.id,entry.quests);
   if(entry.pendingCraft)await persistLegacyPendingCraft(c,hero.id,revision.id,randomUUID(),entry.pendingCraft);
   await persistLegacyPickupClaims(c,hero.id,revision.id,entry.pickupClaims);
   await persistLegacyActivities(c,hero.id,entry.activity,revision.id);
   for(const [color,expiresAt] of Object.entries(entry.zenEffects))await saveZenExpiry(c,hero.id,color,expiresAt);
   if(entry.training)await c.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) VALUES($1,$2,'attribute',$3,$4,'active',$5::jsonb)",[hero.id,revision.id,entry.training.startsAt,entry.training.endsAt,JSON.stringify(entry.training.parameters)]);
   for(const [key,value] of Object.entries(entry.questBonuses))await c.query('INSERT INTO character_quest_bonuses(character_id,bonus_id,value) VALUES($1,$2,$3)',[hero.id,key,value]);
   await persistLegacyCombat(c,hero.id,revision.id,entry.arena,entry.finishedBattle);
   await persistLegacyHighTower(c,hero.id,revision.id,entry.highTower);
   await c.query('INSERT INTO legacy_test_imports(legacy_id,account_id,character_id,source_hash) VALUES($1,$2,$3,$4)',[entry.legacyId,accountId,hero.id,entry.hash]);created++;
  }
  await c.query(dryRun?'ROLLBACK':'COMMIT');return {created,replayed};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [file,legacyLogin,accountId]=process.argv.slice(2),raw=process.env.DATABASE_URL;
 if(process.env.DBO_IMPORT_CONFIRM!=='disposable'||!raw||!file||!legacyLogin||!accountId)throw Error('Explicit disposable import confirmation, file, legacy login and new account UUID required');
 const url=new URL(raw);
 if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.pathname!=='/dboidle_import_lab'||url.search||url.hash)throw Error('Only local dboidle_import_lab database permitted');
 const pool=new pg.Pool({connectionString:raw,max:1,connectionTimeoutMillis:5000});
 try{console.log(JSON.stringify(await importLegacyTestAccount(pool,{bundle:JSON.parse(await readFile(file,'utf8')),legacyLogin,accountId})));}finally{await pool.end();}
}
