import {validateFishingRules,fishingItemIds} from './fishing-rules.mjs';
import {fitsItemRace,allowedItemRaces} from '../client/item-categories.mjs';
import {matchesQuestEnemyName,matchesQuestKill,baseMobId} from './quest-enemy-name.mjs';
import {validateCompetitiveRules,competitiveReferenceIssues} from './competitive-rules.mjs';
import {validateDailyRules,dailyReferenceIssues} from './daily-rules.mjs';
import {validateUsableRules,usableReferenceIssues} from './usable-rules.mjs';
import {validateChestRules,chestReferenceIssues} from './chest-rules.mjs';
import {validateHighTowerRules,highTowerReferenceIssues} from './high-tower-rules.mjs';
import {questUpgradeDestination} from './quest-upgrade.mjs';
import {isDeferredQuestItem} from './deferred-quest-items.mjs';
import {validateCraftCatalog,craftReferenceIssues} from './craft-definition.mjs';
import {validateStudioDefinition,editableStudioKinds} from './studio-validators.mjs';
import {raceLabels} from '../../public/race-labels.mjs';
import {builtInMaps} from '../character/built-in-maps.mjs';
import {particlePrefix} from '../character/particles.mjs';
// Read-only preflight. Catalogs must come from the server, not the browser.
export function auditStudioContent(definitions,maps){
 const issues=[],warnings=[],quests=new Map(),items=new Set(),techniques=new Set();
 // Kwatera i planety są wbudowane w kod, więc edytor świata ich nie zna, a treść może się do nich odwoływać.
 const mapIds=new Set([...maps,...builtInMaps().map(entry=>entry.map)].map(m=>m.id));
 const add=(id,step,code,target)=>issues.push({id,step,code,target});
 for(const d of definitions){
  if(d.kind==='quest')quests.set(d.id,d.data);
  if(d.kind==='item')items.add(d.id);
  // Cząsteczki dropią jak przedmioty („particle:<id>”), ale ich lista jest w zasadach, nie wśród przedmiotów.
  if(d.kind==='combat_rules'&&d.id==='particles')for(const p of d.data?.particles??[])items.add(particlePrefix+p?.id);
  if(d.kind==='plan_rules'&&d.data?.id!==d.id)add(d.id,null,'identity_mismatch',d.data?.id);
  if(d.kind==='technique'){techniques.add(d.id);if(d.data?.id!==d.id)add(d.id,null,'identity_mismatch',d.data?.id);}
  if(editableStudioKinds.includes(d.kind)&&(d.kind!=='combat_rules'||['ascension','boss_daily','vitals','attributes','hit','techniques','duel','experience','training','spirit','skills','movement','item_scaling','sign_bonuses','passive_skills','active_skills','mob_xp','world_mob_stats','world_regeneration','world_beans','world_status_effects','world_clock','travel','shops','blacksmiths','headhunters','keepers','chest_rules','zeni_packs','card_rules','rebirth','usable_items','fishing','daily_activities','competitive_rules','guild_rules','market_rules','upgrade_rules','medals','particles','keepers','mark_rules','power_tower','form_pool','technique_books','high_tower','knowledge'].includes(d.id))&&(d.kind!=='recipe'||['smith-crafting','equipment-upgrades'].includes(d.id)))try{validateStudioDefinition(d.kind,d.data,d.id);}catch(e){add(d.id,null,'invalid_definition',e.details?.cards?.map(c=>c.name+' ['+c.id+']: „'+c.sentence+'”').join('; ')??d.kind);}
 }
 for(const d of definitions.filter(d=>d.kind==='pickup')){
  const p=d.data;
  if(p?.id!==d.id)add(d.id,null,'identity_mismatch',p?.id);
  if(!mapIds.has(p?.mapId))add(d.id,null,'missing_map',p?.mapId);
  if(!items.has(p?.itemId))add(d.id,null,'missing_item',p?.itemId);
  const map=maps.find(m=>m.id===p?.mapId);
  if(map&&Number.isFinite(map.sizeX)&&Number.isFinite(map.sizeY)&&(p?.x>map.sizeX*32||p?.y>map.sizeY*32))add(d.id,null,'pickup_outside_map',p.mapId);
  if(p&&p.when!=='always'){
   const q=quests.get(p.questId);
   if(!q)add(d.id,null,'missing_quest',p.questId);
   else if(p.when!=='complete'&&!q.steps?.[p.stage])add(d.id,null,'missing_pickup_step',p.questId+':'+p.stage);
  }
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='sign_bonuses'))for(const key of Object.keys(d.data??{}))if(!items.has(key))add(d.id,null,'missing_sign_item',key);
 const itemCatalog=new Map(definitions.filter(d=>d.kind==='item').map(d=>[d.id,d.data]));
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='usable_items')){
  let rules;try{rules=validateUsableRules(d.data);}catch{continue;}
  for(const issue of usableReferenceIssues(rules,itemCatalog))add(d.id,null,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='chest_rules')){
  let rules;try{rules=validateChestRules(d.data);}catch{continue;}
  for(const issue of chestReferenceIssues(rules,itemCatalog))add(d.id,null,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='fishing')){
  let rules;try{rules=validateFishingRules(d.data);}catch{continue;}
  for(const id of fishingItemIds(rules))if(!itemCatalog.has(id))add(d.id,null,'missing_fishing_item',id);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='daily_activities')){
  let rules;try{rules=validateDailyRules(d.data);}catch{continue;}
  for(const issue of dailyReferenceIssues(rules,itemCatalog))add(d.id,issue.step,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='competitive_rules')){
  let rules;try{rules=validateCompetitiveRules(d.data);}catch{continue;}
  for(const issue of competitiveReferenceIssues(rules,itemCatalog))add(d.id,null,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='high_tower')){
  let rules;try{rules=validateHighTowerRules(d.data);}catch{continue;}
  for(const issue of highTowerReferenceIssues(rules,itemCatalog))add(d.id,null,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='power_tower')){
  const rows=[...d.data?.drops?.flatMap?.(r=>[...r.mob??[],...r.boss??[]])??[],...d.data?.rewards?.flatMap?.(r=>r.items??[])??[]];
  for(const row of rows)if(!items.has(row?.itemId))add(d.id,null,'missing_item',row?.itemId);
 }
 const races=new Set(definitions.filter(d=>d.kind==='race').map(d=>d.id));
 const raceDefinitions=definitions.filter(d=>d.kind==='race');
 if(raceDefinitions.length&&!raceDefinitions.some(d=>d.data?.creationEnabled===true))add('race',null,'no_enabled_creation_race',null);
 for(const d of definitions.filter(d=>d.kind==='item'))for(const race of allowedItemRaces(d.data))if(!races.has(race))add(d.id,null,'missing_item_race',race);
 for(const d of definitions.filter(d=>d.kind==='recipe'&&d.id==='smith-crafting')){
  let catalog;try{catalog=validateCraftCatalog(d.data);}catch{continue;}
  for(const [id,recipe] of Object.entries(catalog))for(const issue of craftReferenceIssues(recipe,itemCatalog,races))add(id,null,issue.code,issue.target);
 }
 for(const d of definitions.filter(d=>d.kind==='quality_rules'&&d.id==='equipment-quality')){
  for(const r of Array.isArray(d.data?.recipes)?d.data.recipes:[])for(const m of Array.isArray(r?.materials)?r.materials:[])if(!items.has(m?.id))add(d.id,null,'missing_recipe_material',m?.id);
 }
 for(const d of definitions.filter(d=>d.kind==='recipe'&&d.id==='equipment-upgrades')){
  for(const kind of ['upgradeRecipes','evolutions'])for(const [key,r] of Object.entries(d.data?.[kind]??{})){
   const [race,source]=key.split(':');
   if(!races.has(race))add(d.id,null,'missing_recipe_race',race);
   const item=itemCatalog.get(source);
   if(!item||item.stackable!==false)add(d.id,null,'missing_upgrade_source',source);
   if(r?.target){const target=itemCatalog.get(r.target);if(!target||target.stackable!==false||target.slot!==item?.slot||!fitsItemRace(target,race))add(d.id,null,'incompatible_upgrade_target',r.target);}
   for(const m of Array.isArray(r?.materials)?r.materials:[])if(!items.has(m?.id))add(d.id,null,'missing_recipe_material',m?.id);
  }
 }
 for(const d of definitions.filter(d=>d.kind==='enemy'&&['mob','boss'].includes(d.data?.mode))){
  if(!mapIds.has(d.data.mapId))add(d.id,null,'missing_map',d.data.mapId);
  for(const drop of Array.isArray(d.data.drops)?d.data.drops:[])if(!items.has(drop?.itemId))add(d.id,null,'missing_drop_item',drop?.itemId);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='world_bosses'))for(const boss of d.data?.bosses??[]){
  if(!items.has(boss.essence))add(d.id,null,'missing_drop_item',boss.essence);
  for(const row of boss.loot??[])if(!items.has(row?.itemId))add(d.id,null,'missing_drop_item',row?.itemId);
  for(const map of boss.maps??[])if(!mapIds.has(map))add(d.id,null,'missing_map',map);
 }
 for(const d of definitions.filter(d=>d.kind==='combat_rules'&&d.id==='group_bosses'))for(const boss of d.data?.bosses??[]){
  for(const row of boss.loot??[])if(!items.has(row?.itemId))add(d.id,null,'missing_drop_item',row?.itemId);
  for(const map of boss.maps??[])if(!mapIds.has(map))add(d.id,null,'missing_map',map);
 }
 for(const d of definitions.filter(d=>d.kind==='loot_table')){
  const rows=d.data?.rows??d.data?.entries;
  for(const drop of Array.isArray(rows)?rows:[])if(!items.has(drop?.itemId))add(d.id,null,'missing_drop_item',drop?.itemId);
 }
 const edges=new Map();
 for(const [id,q] of quests){
  if(q?.id!==id)add(id,null,'identity_mismatch',q?.id);
  if(!mapIds.has(q?.mapId))add(id,null,'missing_map',q?.mapId);
  const deps=[];edges.set(id,deps);
  function dependency(target,step,victoryIndex,completionStage){
   if(!quests.has(target)){add(id,step,'missing_quest',target);return;}
   deps.push(target);
   const steps=quests.get(target)?.steps;
   if(victoryIndex!==undefined&&steps?.[victoryIndex]?.requirement!=='story')add(id,step,'missing_story_step',target+':'+victoryIndex);
   if(completionStage!==undefined&&steps?.length!==completionStage)add(id,step,'legacy_stage_mismatch',target);
  }
  if(q?.legacyPrerequisite)dependency(q.legacyPrerequisite.kind,null,undefined,q.legacyPrerequisite.stage);
  if(!Array.isArray(q?.steps))continue;
  for(const [i,s] of q.steps.entries()){
   if(!s||typeof s!=='object')continue;
   if(!mapIds.has(s.mapId))add(id,i,'missing_map',s.mapId);
   if(s.teleport&&!mapIds.has(s.teleport.mapId))add(id,i,'missing_teleport_map',s.teleport.mapId);
   const outside=(point,mapId)=>{
    const map=maps.find(m=>m.id===mapId);
    return point&&map&&Number.isFinite(map.sizeX)&&Number.isFinite(map.sizeY)&&(point.x<0||point.y<0||point.x>map.sizeX*32||point.y>map.sizeY*32);
   };
   if(outside(s.point,s.mapId))add(id,i,'quest_point_outside_map',s.mapId);
   if(outside(s.teleport,s.teleport?.mapId))add(id,i,'teleport_outside_map',s.teleport.mapId);
   if(s.drop&&!definitions.some(d=>d.kind==='enemy'&&d.id===s.drop.enemyId&&['mob','boss'].includes(d.data?.mode)&&d.data.mapId===s.drop.mapId))add(id,i,'missing_drop_enemy',s.drop.enemyId);
   if(['item','white-belt','loot'].includes(s.requirement)&&!items.has(s.target)&&!isDeferredQuestItem(id,i,s.target))add(id,i,'missing_item',s.target);
   if(s.requirement==='boss'&&!definitions.some(d=>d.kind==='enemy'&&d.id===s.target&&d.data?.mode==='boss'&&d.data.mapId===s.mapId))add(id,i,'missing_boss',s.target);
   // Kill counters use the displayed enemy name and map, not the definition ID.
   if(s.requirement==='kill'){
    const candidates=definitions.filter(d=>d.kind==='enemy'&&d.data?.mode==='mob'&&matchesQuestEnemyName(s.target,d.data.name)&&d.data.mapId===s.mapId);
    if(!candidates.length)add(id,i,'missing_kill_enemy',s.target);
    else if(Array.isArray(s.killVariants)&&s.killVariants.length){
     const base=candidates.find(d=>d.data.variant===1&&baseMobId(d.id,d.data.mapId,1)===d.id);
     const matching=definitions.filter(d=>d.kind==='enemy'&&d.data?.mode==='mob'&&matchesQuestKill(s,{...d.data,baseName:base&&baseMobId(d.id,d.data.mapId,d.data.variant)===base.id?base.data.name:undefined}));
     for(const v of new Set(s.killVariants))if(!matching.some(d=>d.data.variant===v+1))add(id,i,'missing_kill_variant',s.target+':'+v);
    }
   }
   if(s.requirement==='upgrade'){
    const candidates=s.upgradePolicy?.selection==='any'?[...itemCatalog]:[[s.target,itemCatalog.get(s.target)]];
    if(!candidates.some(([itemId,data])=>data&&Array.from({length:10},(_,level)=>level).some(level=>questUpgradeDestination(s,{...data,id:itemId},level)!==null)))add(id,i,'missing_upgrade_candidate',s.upgradePolicy?.selection==='any'?(Array.isArray(s.upgradePolicy.slots)?s.upgradePolicy.slots.join(','):null):s.target);
   }
   if(s.requirement==='quest'||s.requirement==='quest-victory')dependency(s.requiredQuestId,i,s.requirement==='quest-victory'?s.requiredStepIndex:undefined);
   for(const r of Array.isArray(s.additionalItems)?s.additionalItems:[])if(!items.has(r?.itemId))add(id,i,'missing_item',r?.itemId);
   const rewards=Array.isArray(s.rewards)?s.rewards:[{type:s.rewardType,item:s.rewardItem}];
   // Tylko ostrzeżenie: nie blokuje publikacji.
   if(rewards.some(r=>r?.race!==undefined&&r.type!=='none')){
    const missing=Object.keys(raceLabels).filter(race=>!rewards.some(r=>r&&r.type!=='none'&&(r.race===undefined||r.race===race)));
    if(missing.length)warnings.push({id,step:i,code:'missing_race_reward',target:missing.map(race=>raceLabels[race]).join(', ')});
   }
   for(const r of rewards){
    if(r?.type==='item'&&!items.has(r.item))add(id,i,'missing_reward_item',r.item);
    if(r?.type==='item'&&r.enhancement>0&&itemCatalog.get(r.item)?.stackable===true)add(id,i,'invalid_reward_enhancement',r.item);
    if(r?.type==='technique-unlock'&&!techniques.has(r.item))add(id,i,'missing_technique',r.item);
   }
  }
 }
 // Conservative quest-level cycle check: even a partial victory dependency is
 // flagged for human review; this is not yet a step-level execution graph.
 const active=new Set(),done=new Set();
 function visit(id){
  if(done.has(id))return;
  active.add(id);
  for(const dep of edges.get(id)??[]){
   if(active.has(dep))add(id,null,'dependency_cycle',dep);
   else visit(dep);
  }
  active.delete(id);done.add(id);
 }
 for(const id of quests.keys())visit(id);
 return {ok:issues.length===0,questCount:quests.size,issues,warnings};
}
