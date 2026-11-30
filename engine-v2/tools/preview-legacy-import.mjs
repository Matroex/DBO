import {legacyItemId} from './legacy-item-id.mjs';
import {legacyCombatKeys,legacyArena,legacyFinishedBattle} from './legacy-combat.mjs';
import {legacyTowerKeys,legacyHighTower} from './legacy-high-tower.mjs';
import {sessionKeys,legacyTraining,legacyUpgradeSlot,reviewLegacyZen,legacyPendingCraft} from './legacy-sessions.mjs';
import {activityKeys,legacyActivities} from './legacy-activities.mjs';
import {legacyItemAttributes} from './legacy-item-attributes.mjs';
import {questKeys,legacyQuests,legacyQuestBonuses,legacyPickupClaims} from './legacy-quests.mjs';
import {worldKeys,legacyWorld,legacyImportMaps} from './legacy-world.mjs';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {progressKeys,legacyProgress} from './legacy-progress.mjs';
import {qualityOrder,defaultItemQuality,isEquipmentSlot} from '../src/content/item-definition.mjs';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const attributes=['strength','speed','endurance','intelligence','ki'];
const raceIds=new Map([['saiyan','saiyan'],['ziemianin','ziemianin'],['demon mrozu','demon-mrozu'],['nameczanin','nameczanin'],['majin','majin']]);
export const legacyRaceId=name=>typeof name==='string'?raceIds.get(name.trim().toLowerCase()):undefined;
const decimal=x=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0?String(x):typeof x==='string'&&/^\d{1,40}$/.test(x)?BigInt(x).toString():null;
export const knownKeys={...progressKeys,...worldKeys,...questKeys,...activityKeys,...sessionKeys,...legacyTowerKeys,...legacyCombatKeys,inventory:'dboidle_inventory_v1_',positions:'dboidle_inventory_positions_v1_',equipment:'dboidle_equipped_v1_',gold:'dboidle_gold_v1_',zeni:'dboidle_premium_v1_',dragon:'dboidle_dragon_wallet_v1_'};
export function decodeLegacyItemRef(ref){
 if(typeof ref!=='string'||!ref.length||ref.length>4096)return null;
 const value=ref==='starter-white-belt-plus-one'?'starter-white-belt~1':ref;
 const m=/^([a-z0-9][a-z0-9_.:-]{0,127})(?:~(\d+)(?:~q([0-4]))?)?((?:~r[^~]+)?(?:~p)?(?:~b[^~]+)?)$/i.exec(value);
 if(!m||!Number.isSafeInteger(Number(m[2]??0)))return null;
 return {id:legacyItemId(m[1]),level:Number(m[2]??0),quality:m[3]===undefined?null:qualityOrder[Number(m[3])],hasModifiers:!!m[4],modifiers:m[4]};
}
// Dry run only: do not import browser-supplied balances, privileges, credentials or state.
export function previewLegacyImport(bundle,definitions,{maps=[]}={}){
 if(!record(bundle)||bundle.format!=='dboidle-test-export-v1'||!Array.isArray(bundle.accounts)||!bundle.accounts.length||!Array.isArray(bundle.catalog))throw Error('invalid_export');
 const items=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 const names=new Set(),ids=new Set(),logins=new Set(),rows=[];
 for(const account of bundle.accounts){
  if(!record(account)||typeof account.login!=='string'||!account.login.trim()||!Array.isArray(account.characters)||!account.characters.length)throw Error('invalid_export_account');
  const login=account.login.trim().toLowerCase();if(logins.has(login))throw Error('duplicate_export_account');logins.add(login);
  for(const entry of account.characters){
   if(!record(entry)||!record(entry.character)||!record(entry.save))throw Error('invalid_export_character');
   const c=entry.character,save=entry.save;
   if(typeof c.id!=='string'||!c.id||typeof c.name!=='string'||!c.name.trim())throw Error('invalid_export_identity');
   if(ids.has(c.id))throw Error('duplicate_export_identity');
   ids.add(c.id);
   const issues=new Set(),unmappedFields=Object.keys(save).filter(k=>!Object.values(knownKeys).includes(k)).sort();
   const name=c.name.trim().toLowerCase();if(names.has(name))issues.add('duplicate_character_name');names.add(name);
   if(c.name.trim().length<3||c.name.trim().length>64)issues.add('invalid_character_name');
   if(!legacyRaceId(c.race))issues.add('unsupported_race');
   if(!Number.isSafeInteger(c.level)||c.level<1||c.level>2147483647)issues.add('invalid_level');
   if(c.exp!==undefined&&decimal(c.exp)===null)issues.add('invalid_experience');
   if(!record(c.stats)||attributes.some(k=>decimal(c.stats[k])===null))issues.add('invalid_attributes');
   const read=(key,fallback)=>{
    if(!Object.hasOwn(save,key))return fallback;
    if(typeof save[key]!=='string'){issues.add('invalid_save_field:'+key);return fallback;}
    try{return JSON.parse(save[key]);}catch{issues.add('invalid_save_field:'+key);return fallback;}
   };
   const bag=read(knownKeys.inventory,[]),layout=read(knownKeys.positions,null),equipment=read(knownKeys.equipment,{});
   let itemCount=0;
   const checkRef=(ref,slot)=>{
    itemCount++;
    const x=decodeLegacyItemRef(ref);if(!x){issues.add('invalid_item_reference');return;}
    const d=items.get(x.id);
    if(!d){issues.add('missing_item_definition:'+x.id);return;}
    const q=x.quality??defaultItemQuality(d);
    if(!q||!d.qualityIds?.includes(q))issues.add('unsupported_item_quality:'+x.id);
    if(x.hasModifiers)try{legacyItemAttributes(x,d);}catch{issues.add('item_modifier_mapping_required:'+x.id);}
    if(x.level>2147483647||x.level>0&&(d.stackable||!isEquipmentSlot(d.slot)))issues.add('invalid_item_level:'+x.id);
    if(slot!==undefined&&(d.slot!==slot||d.stackable||!isEquipmentSlot(slot)))issues.add('equipment_slot_mapping_required:'+x.id);
   };
   if(!Array.isArray(bag)||bag.length>6000)issues.add('invalid_inventory');
   else{
    for(const ref of bag)checkRef(ref);
    if(layout!==null){
     if(!record(layout)||!Array.isArray(layout.items)||!Array.isArray(layout.positions)||layout.items.length!==bag.length||layout.positions.length!==bag.length||layout.items.some((ref,i)=>ref!==bag[i]))issues.add('inventory_layout_mapping_required');
     else for(const pos of layout.positions)if(pos!==null&&(!record(pos)||!Number.isInteger(pos.page)||pos.page<0||pos.page>=100||!Number.isInteger(pos.cell)||pos.cell<0||pos.cell>=60))issues.add('invalid_inventory_position');
    }
   }
   try{
    const selected=legacyUpgradeSlot(save);
    if(selected){
     const d=items.get(decodeLegacyItemRef(selected.ref)?.id);
     checkRef(selected.ref);
     if(!d||d.stackable!==false||!isEquipmentSlot(d.slot))issues.add('legacy_upgrade_slot_invalid');
     if(Array.isArray(bag)&&bag.length>=6000)issues.add('invalid_inventory');
    }
   }catch(e){issues.add(e.message);}
   if(!record(equipment))issues.add('invalid_equipment');
   else for(const [set,slots] of Object.entries(equipment)){
    if(!['Główny','PvP'].includes(set)||!record(slots)){issues.add('invalid_equipment_set');continue;}
    for(const [slot,ref] of Object.entries(slots))if(ref!=null&&ref!=='')checkRef(ref,slot);
   }
   for(const field of [knownKeys.gold,knownKeys.zeni])if(Object.hasOwn(save,field)&&decimal(save[field])===null)issues.add('invalid_currency:'+field);
   const dragon=read(knownKeys.dragon,{coins:0});
   if(!record(dragon)||decimal(dragon.coins)===null)issues.add('invalid_currency:'+knownKeys.dragon);
   try{if(legacyPendingCraft(save,definitions,legacyRaceId(c.race)))itemCount++;}catch(e){issues.add(e.message);}
   try{legacyTraining(save,c.level);}catch(e){issues.add(e.message);}
   try{reviewLegacyZen(save);}catch(e){issues.add(e.message);}
   try{legacyActivities(save,definitions);}catch(e){issues.add(e.message);}
   try{legacyHighTower(save,c.level,definitions);}catch(e){issues.add(e.message);}
   try{legacyArena(save,c.id);}catch(e){issues.add(e.message);}
   try{legacyFinishedBattle(save,definitions);}catch(e){issues.add(e.message);}
   let progress;try{progress=legacyProgress(save,c.level,definitions);}catch{issues.add('legacy_progress_mapping_invalid');}
   if(progress){try{legacyWorld(save,progress,maps);}catch(e){issues.add(e.message);}try{const quests=legacyQuests(save,definitions,progress);legacyQuestBonuses(c,quests);legacyPickupClaims(c,quests,definitions,save);}catch(e){issues.add(e.message);}}
   rows.push({index:rows.length+1,itemCount,issues:[...issues].sort(),unmappedFields});
  }
 }
 return {mode:'read_only_preview',importImplemented:false,accounts:bundle.accounts.length,characters:rows.length,requiresManualReview:rows.filter(r=>r.issues.length||r.unmappedFields.length).length,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.argv[2]||!process.env.DATABASE_URL)throw Error('Usage: DATABASE_URL=... node tools/preview-legacy-import.mjs export.json');
 const bundle=JSON.parse(await readFile(process.argv[2],'utf8'));
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:1,connectionTimeoutMillis:5000});
 try{
  const {rows}=await pool.query("SELECT d.kind,d.definition_id AS id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND (d.kind IN ('item','technique','quest','enemy','pickup','recipe') OR (d.kind='combat_rules' AND d.definition_id='boss_daily'))");
  if(!rows.some(d=>d.kind==='item'))throw Error('missing_published_catalog');
  const maps=await legacyImportMaps(pool,bundle);
  console.log(JSON.stringify(previewLegacyImport(bundle,rows,{maps}),null,2));
 }finally{await pool.end();}
}
