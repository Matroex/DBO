import {validateMarketRules} from './market-rules.mjs';
import {validateGuildRules} from './guild-rules.mjs';
import {validateCompetitiveRules} from './competitive-rules.mjs';
import {validateDailyRules} from './daily-rules.mjs';
import {validateUsableRules} from './usable-rules.mjs';
import {validateWorldClockRules} from '../../dist/domain/world-clock.js';
import {validateWorldStatusRules,validateBeanRules,validateRegenRules} from '../../dist/domain/world-effects.js';
import {validateWorldMobRules} from '../../dist/domain/world-mob.js';
import {validateMobXpRules} from '../../dist/domain/mob-rewards.js';
import {validateActiveSkillRules} from '../../dist/domain/turn.js';
import {validatePassiveRules} from '../battle/passive-skills.mjs';
import {validateSignBonuses} from '../../dist/domain/signs.js';
import {validateMarkRules} from './mark-rules.mjs';
import {validateChestRules} from './chest-rules.mjs';
import {validateZeniRules} from './zeni-pack-rules.mjs';
import {validateCardRules} from './card-rules.mjs';
import {validateRebirthRules} from './rebirth-rules.mjs';
import {validateKnowledgeRules} from './knowledge-rules.mjs';
import {validateAscensionRules} from './ascension-rules.mjs';
import {validateTechniqueBookRules} from './technique-book-rules.mjs';
import {validateItemScalingRules} from '../../dist/domain/item-scaling.js';
import {validateMovementRules} from '../battle/world-travel-policy.mjs';
import {validateTravelRules} from './travel-rules.mjs';
import {validateShopRules} from './shop-rules.mjs';
import {validateForgeRules} from './forge-rules.mjs';
import {validateHunterRules} from './hunter-rules.mjs';
import {validateFishingRules} from './fishing-rules.mjs';
import {validateStorageRules} from './storage-rules.mjs';
import {validateSkillRules} from '../character/skill-tree.mjs';
import {validateSpiritRules} from '../character/spirit.mjs';
import {validateTrainingRules} from '../character/training.mjs';
import {validateExperienceRules} from '../../dist/domain/progression.js';
import {raceIds,validateStarterRules} from '../../dist/domain/content.js';
import {validateCombatRules} from '../../dist/domain/combat.js';
import {validateTechniqueRules} from '../../dist/domain/techniques.js';
import {validateDuelRules} from '../../dist/domain/duel.js';
import {validateVitalRules} from '../../dist/domain/vitals.js';
import {validateAttributeRules} from '../../dist/domain/attributes.js';
import {validateSmithProfessionRules} from '../../dist/domain/smith-profession.js';
import {validatePowerTowerRules} from './power-tower-rules.mjs';
import {validateHighTowerRules} from './high-tower-rules.mjs';
import {validateUpgradeCatalog,validateQualityCatalog,validateUpgradeTuning} from './upgrade-definition.mjs';
import {validateCraftCatalog} from './craft-definition.mjs';
import {validateItemDefinition} from './item-definition.mjs';
import {validatePlanConfig} from '../inventory/plan-rules.mjs';
import {validateItemSets} from '../client/item-sets.mjs';
import {validateWorldBosses,validateGroupBosses} from './world-boss-rules.mjs';
import {validatePickup} from './map-pickups.mjs';
import {validateMedalRules} from '../character/medal-rules.mjs';
import {validateParticleRules} from '../character/particles.mjs';
import {validateFormPool} from '../client/form-pool.mjs';
import {validateTechniqueDefinition} from '../character/technique-catalog.mjs';
// Typed draft editing. Never execute user-supplied formulas or scripts.
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const number=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const integer=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>number(v,min,max)&&Number.isSafeInteger(v);
const label=v=>typeof v==='string'&&v.trim().length>0&&v.length<=200;
const id=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(v);
const need=(ok)=>{if(!ok)throw Error('invalid_content_definition');};
const stats=['strength','speed','endurance','intelligence','ki'];
function drops(rows){need(Array.isArray(rows)&&rows.length<=1000);for(const r of rows)need(record(r)&&id(r.itemId)&&integer(r.quantity,1)&&number(r.chancePct,0,100)&&(r.smithBonus===undefined||typeof r.smithBonus==='boolean'));}
const rewardKinds=['none','item','stat-all','stat-defense','exp','gold','premium','technique-damage-pct','missing-exp-pct','level-exp-pct','max-hp','max-ki','attack-speed-pct','dragon-coins','stat-ki','stat-strength','stat-speed','stat-endurance','stat-intelligence','divine-ki','technique-unlock','technique-ascension','random-orb'];
function reward(type,item,amount){
 need(rewardKinds.includes(type)&&(type==='max-hp'?integer(amount,-2147483647,2147483647):type==='missing-exp-pct'?number(amount,0,100):type==='level-exp-pct'?number(amount,0,1000000):integer(amount,0)));
 if(type==='item')need(id(item)&&amount>0);
 if(type==='technique-unlock')need(id(item)&&amount===1);
 if(type==='technique-ascension')need(amount===1);
 if(type==='random-orb')need(amount===1);
}
function quest(data){
 need(id(data.id)&&label(data.name)&&id(data.mapId)&&Array.isArray(data.steps)&&data.steps.length>0&&data.steps.length<=500);
 if(data.legacyPrerequisite!==undefined&&data.legacyPrerequisite!==null){const p=data.legacyPrerequisite;need(record(p)&&id(p.kind)&&p.kind!==data.id&&(p.stage===undefined||integer(p.stage,1,500)));}
 for(const s of data.steps){
  need(record(s)&&id(s.mapId)&&typeof s.dialog==='string'&&s.dialog.length<=20000&&label(s.button));
  need(['none','story','level','kill','boss','item','upgrade','quest','climb','quest-victory','spirit-point','white-belt','training','loot','catch-monkey','hit-grasshopper'].includes(s.requirement)&&integer(s.count,1));
  if(['item','boss','loot'].includes(s.requirement))need(id(s.target));
  if(s.requirement==='loot')need(s.drop!==undefined&&!s.additionalItems?.length&&!s.teleport);
  // Drop fabularny: zawsze jedna sztuka.
  if(s.drop!==undefined)need(['item','loot'].includes(s.requirement)&&s.count===1&&record(s.drop)&&id(s.drop.mapId)&&id(s.drop.enemyId)&&number(s.drop.chancePct,0,100));
  if(s.requirement==='climb')need(s.target==='high-tower'&&record(s.climb)&&label(s.climb.startButton)&&label(s.climb.goal)&&s.climb.rewardOnClear===true);
  if(['catch-monkey','hit-grasshopper'].includes(s.requirement))need(s.count===1&&record(s.game)&&integer(s.game.seconds,10,600)&&integer(s.game.speed,50,150));
  if(s.requirement==='white-belt')need(s.target==='starter-white-belt'&&s.inventoryOnly===true&&s.count===1);
  if(s.requirement==='kill')need(label(s.target));
  if(s.requirement==='quest-victory')need(id(s.requiredQuestId)&&s.requiredQuestId!==data.id&&integer(s.requiredStepIndex,0,499));
  if(s.requirement==='quest')need(id(s.requiredQuestId)&&s.requiredQuestId!==data.id);
  if(s.scriptedDefeat!==undefined)need(typeof s.scriptedDefeat==='boolean'&&(!s.scriptedDefeat||s.requirement==='none'));
  if(s.requirement==='story')validateStudioDefinition('enemy',{...s.enemy,mode:'story',mapId:s.mapId,questId:data.id,stepIndex:0});
  if(s.requirement==='upgrade'){const p=s.upgradePolicy;need(s.count===1);const selection=p?.selection??'specific',mode=p?.mode??'exact';need(['any','specific'].includes(selection)&&['absolute','relative','exact'].includes(mode));if(selection==='any')need(mode!=='exact'&&Array.isArray(p.slots)&&p.slots.length>0&&p.slots.every(id));else need(id(s.target));if(mode==='exact')need(integer(s.upgradeFrom,0,9)&&integer(s.upgradeTo,s.upgradeFrom+1,10));else need(integer(p.value,1,10));}
  if(s.additionalItems!==undefined)need(Array.isArray(s.additionalItems)&&s.additionalItems.every(r=>record(r)&&id(r.itemId)&&integer(r.quantity,1)));
  if(s.rewards!==undefined){need(Array.isArray(s.rewards)&&s.rewards.length<=100);for(const r of s.rewards){need(record(r));reward(r.type,r.item,r.amount);if(r.race!==undefined)need(raceIds.includes(r.race));if(r.enhancement!==undefined)need(r.type==='item'&&integer(r.enhancement,0,10));}}
  else reward(s.rewardType??'none',s.rewardItem,s.rewardAmount??0);
  if(s.point)need(record(s.point)&&number(s.point.x,0,6400)&&number(s.point.y,0,3200));
  if(s.teleport)need(record(s.teleport)&&id(s.teleport.mapId)&&s.teleport.mode==='spawn'&&number(s.teleport.x,0,6400)&&number(s.teleport.y,0,3200));
  if(s.killVariants!==undefined)need(Array.isArray(s.killVariants)&&s.killVariants.every(v=>integer(v,0,2)));
 }
}
export function validateStudioDefinition(kind,data,definitionId){
 need(record(data));
 if(kind==='race'){need(raceIds.includes(definitionId)&&label(data.name)&&typeof data.creationEnabled==='boolean');}
 else if(kind==='starter_rules'){
  try{validateStarterRules(data);}catch{throw Error('invalid_content_definition');}
  need(record(data.stats)&&Object.keys(data.stats).length===5&&stats.every(k=>integer(data.stats[k])));
  need(integer(data.level,1,2147483647)&&integer(data.maxSlots,5,10)&&integer(data.slots,5,data.maxSlots)&&integer(data.slotCost));
 }else if(kind==='enemy'){
  need(label(data.name)&&id(data.mapId)&&integer(data.level,1,2147483647));
  if(data.mode==='story'){
   need(id(data.questId)&&integer(data.stepIndex)&&label(data.race));
   need([...stats,'attack','defense','maxKi'].every(k=>number(data[k]))&&number(data.hp,1));
  }else if(data.mode==='mob'){
   need(integer(data.variant,1,3)&&data.level<=1000000);
   if(data.combat!==undefined){need(record(data.combat));for(const [key,value] of Object.entries(data.combat))need([...stats,'attack','defense','hp','gold','stunResistancePct'].includes(key)&&number(value,key==='hp'?1:0,key==='stunResistancePct'?100:Number.MAX_SAFE_INTEGER));}
   if(data.drops!==undefined)drops(data.drops);
   if(definitionId!==undefined)need(definitionId===data.mapId.toLowerCase()+':mob:'+(data.variant-1));
  }
  else if(data.mode==='boss'){
   need(data.level<=1000000);
   // [55] Wymagane tylko HP; zapisana statystyka to wyjątek od wzoru z poziomu.
   need(record(data.stats)&&[...stats,'attack','defense'].every(k=>data.stats[k]===undefined||number(data.stats[k]))&&number(data.stats.hp,1)&&integer(data.gold)&&integer(data.exp));
   drops(data.drops);
   if(definitionId!==undefined)need(definitionId===data.mapId.toLowerCase()+':boss');
   if(data.special!==undefined){
    need(record(data.special));
    const s=data.special;
    if(s.firstHalfHpAttackMultiplier!==undefined)need(number(s.firstHalfHpAttackMultiplier,1,100));
    if(s.healAmount!==undefined)need(integer(s.healAmount,0,2147483647));
    if(s.healIntervalMs!==undefined)need(integer(s.healIntervalMs,100,86400000));
    if(s.healAmount>0)need(integer(s.healIntervalMs,100,86400000));
   }
  }else need(false);
 }else if(kind==='loot_table'){
  if(definitionId?.startsWith('world_')){drops(data.rows);if(data.minimumPlayerLevel!==undefined)need(integer(data.minimumPlayerLevel,1,2147483647));}
  else drops(data.entries);
 }
 else if(kind==='quest'){quest(data);if(definitionId!==undefined)need(data.id===definitionId);}
 else if(kind==='recipe'){if(definitionId==='equipment-upgrades')validateUpgradeCatalog(data);else validateCraftCatalog(data);}
 else if(kind==='combat_rules'&&['vitals','attributes'].includes(definitionId)){try{(definitionId==='vitals'?validateVitalRules:validateAttributeRules)(data);}catch{throw Error('invalid_content_definition');}}
 else if(kind==='combat_rules'&&['hit','techniques','duel'].includes(definitionId)){try{({hit:validateCombatRules,techniques:validateTechniqueRules,duel:validateDuelRules}[definitionId])(data);}catch{throw Error('invalid_content_definition');}}
 else if(kind==='combat_rules'&&definitionId==='sign_bonuses'){need(Object.keys(data).length<=10000);for(const [key,rows] of Object.entries(data)){need(id(key)&&!['constructor','prototype','__proto__'].includes(key));try{validateSignBonuses(rows);}catch{throw Error('invalid_content_definition');}}}
 else if(kind==='combat_rules'&&definitionId==='item_scaling'){try{validateItemScalingRules(data);}catch{throw Error('invalid_content_definition');}}
 else if(kind==='combat_rules'&&definitionId==='upgrade_rules'){validateUpgradeTuning(data);}
 else if(kind==='combat_rules'&&definitionId==='power_tower'){validatePowerTowerRules(data);}
 else if(kind==='combat_rules'&&definitionId==='high_tower'){validateHighTowerRules(data);}
 else if(kind==='combat_rules'&&definitionId==='item_sets'){validateItemSets(data);}
 else if(kind==='combat_rules'&&definitionId==='world_bosses'){validateWorldBosses(data);}
 else if(kind==='combat_rules'&&definitionId==='group_bosses'){validateGroupBosses(data);}
 else if(kind==='combat_rules'&&definitionId==='medals'){validateMedalRules(data);}
 else if(kind==='combat_rules'&&definitionId==='particles'){validateParticleRules(data);}
 else if(kind==='combat_rules'&&definitionId==='form_pool'){validateFormPool(data);}
 else if(kind==='combat_rules'&&definitionId==='market_rules'){validateMarketRules(data);}
 else if(kind==='combat_rules'&&definitionId==='guild_rules'){validateGuildRules(data);}
 else if(kind==='combat_rules'&&definitionId==='competitive_rules'){validateCompetitiveRules(data);}
 else if(kind==='combat_rules'&&definitionId==='daily_activities'){validateDailyRules(data);}
 else if(kind==='combat_rules'&&definitionId==='usable_items'){validateUsableRules(data);}
 else if(kind==='combat_rules'&&definitionId==='world_clock'){validateWorldClockRules(data);}
 else if(kind==='combat_rules'&&definitionId==='world_status_effects'){validateWorldStatusRules(data);}
 else if(kind==='combat_rules'&&definitionId==='world_beans'){validateBeanRules(data);}
 else if(kind==='combat_rules'&&definitionId==='world_regeneration'){validateRegenRules(data);}
 else if(kind==='combat_rules'&&definitionId==='world_mob_stats'){validateWorldMobRules(data);}
 else if(kind==='combat_rules'&&definitionId==='mob_xp'){try{validateMobXpRules(data);}catch{throw Error('invalid_content_definition');}}
 else if(kind==='combat_rules'&&definitionId==='active_skills'){validateActiveSkillRules(data);}
 else if(kind==='combat_rules'&&definitionId==='passive_skills'){validatePassiveRules(data);}
 else if(kind==='combat_rules'&&definitionId==='movement'){validateMovementRules(data);}
 else if(kind==='combat_rules'&&definitionId==='travel'){validateTravelRules(data);}
 else if(kind==='combat_rules'&&definitionId==='shops'){validateShopRules(data);}
 else if(kind==='combat_rules'&&definitionId==='blacksmiths'){validateForgeRules(data);}
 else if(kind==='combat_rules'&&definitionId==='headhunters'){validateHunterRules(data);}
 else if(kind==='combat_rules'&&definitionId==='fishing'){validateFishingRules(data);}
 else if(kind==='combat_rules'&&definitionId==='keepers'){validateStorageRules(data);}
 else if(kind==='combat_rules'&&definitionId==='technique_books'){validateTechniqueBookRules(data);}
 else if(kind==='combat_rules'&&definitionId==='ascension'){validateAscensionRules(data);}
 else if(kind==='combat_rules'&&definitionId==='mark_rules'){validateMarkRules(data);}
 else if(kind==='combat_rules'&&definitionId==='chest_rules'){validateChestRules(data);}
 else if(kind==='combat_rules'&&definitionId==='zeni_packs'){validateZeniRules(data);}
 else if(kind==='combat_rules'&&definitionId==='card_rules'){validateCardRules(data);}
 else if(kind==='combat_rules'&&definitionId==='rebirth'){validateRebirthRules(data);}
 else if(kind==='combat_rules'&&definitionId==='knowledge'){validateKnowledgeRules(data);}
 else if(kind==='combat_rules'&&definitionId==='skills'){validateSkillRules(data);}
 else if(kind==='combat_rules'&&definitionId==='spirit'){validateSpiritRules(data);}
 else if(kind==='combat_rules'&&definitionId==='training'){validateTrainingRules(data);}
 else if(kind==='combat_rules'&&definitionId==='experience'){try{validateExperienceRules(data);}catch{throw Error('invalid_content_definition');}}
 else if(kind==='combat_rules'&&definitionId==='boss_daily'){need(integer(data.maxWins,1,1000)&&data.timeZone==='Europe/Warsaw');}
 else if(kind==='smith_rules'){validateSmithProfessionRules(data);}
 else if(kind==='quality_rules'){validateQualityCatalog(data);}
 else if(kind==='item'){validateItemDefinition(data);}
 else if(kind==='plan_rules'){validatePlanConfig(data);}
 else if(kind==='pickup'){validatePickup(data,definitionId??data.id);}
 else if(kind==='technique'){validateTechniqueDefinition(data,definitionId??data.id);}
 else throw Error('unsupported_content_kind');
 return structuredClone(data);
}
export const editableStudioKinds=Object.freeze(['race','starter_rules','enemy','loot_table','quest','technique','pickup','plan_rules','item','recipe','quality_rules','smith_rules','combat_rules']);
