import {streak,streakStats} from '../character/streak.mjs';
import {loadGuildBonuses} from '../character/guild-bonuses.mjs';
import {loadSpiritBonuses} from '../character/spirit.mjs';
import {passiveSkillBonuses} from './passive-skills.mjs';
import {resolveStoredPlans} from './stored-plans.mjs';
import {fitsEquipmentSet,orbSlotKey} from '../client/item-categories.mjs';
import {setBonuses} from '../client/item-sets.mjs';
import {orbAttributes,orbBonusPct} from '../inventory/ki-orb.mjs';
import {wheelBonuses} from '../inventory/ki-energy.mjs';
import {validateAttributeRules,effectiveAttribute,pvmAttackRange,pvpAttack,defense,modifiedVitals} from '../../dist/domain/attributes.js';
import {validateVitalRules} from '../../dist/domain/vitals.js';
import {qualityRecipeTier} from '../../dist/domain/quality-upgrade.js';
import {validateItemScalingRules,scaleItem,isEndlessEquipment} from '../../dist/domain/item-scaling.js';
import {resolveSignBonuses} from '../../dist/domain/signs.js';
import {medalBonusTotals} from '../character/medals.mjs';
import {activeTransformation} from '../character/transformation-state.mjs';
import {effectiveInheritance} from '../inventory/lineage.mjs';
import {loadMarkRules,markStats} from '../inventory/marks.mjs';
import {storedMarks,takesMarks} from '../client/marks.mjs';
import {sumEquipment,readBonus,combatBonuses,planAttributeMultiplier} from '../../dist/domain/equipment-bonuses.js';
export async function loadResolvedEquipment(c,characterId,revisionId,scaling,signRules,loadout='main'){
 const worn=(await c.query("SELECT i.definition_id,i.quality_id,i.upgrade_level,i.attributes,d.data FROM inventory_items i LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=i.definition_id WHERE i.character_id=$1 AND (i.equipment_slot LIKE $3 OR i.equipment_slot=$4) ORDER BY i.equipment_slot",[characterId,revisionId,loadout+':%',orbSlotKey])).rows;
 // Aktywny tytuł działa jak dodatkowy przedmiot, w obu zestawach.
 // Dziedziczenie z historii przekuć liczone z aktualnej zawartości (lineage), nie ze starej kopii.
 const lineageIds=[...new Set(worn.flatMap(i=>Array.isArray(i.attributes?.lineage)?i.attributes.lineage.map(s=>s.id):[]))];
 const lineageDefs=lineageIds.length?new Map((await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND definition_id=ANY($2::text[])",[revisionId,lineageIds])).rows.map(r=>[r.definition_id,r.data])):null;
 const titles=(await c.query("SELECT d.data FROM character_titles t JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=t.title_id WHERE t.character_id=$1 AND t.active",[characterId,revisionId])).rows;
 // Bonusy z medali działają jak dodatkowy przedmiot (podobnie jak tytuł), w obu zestawach.
 const medals=await medalBonusTotals(c,characterId);
 const series=streakStats((await streak(c,characterId)).days);
 // Sety liczą się z zestawu PvP, a działają tam, gdzie wskazuje ich bonus.
 const sets=(await loadSetBonuses(c,characterId,revisionId,loadout==='pvp'?'pvp':'pvm')).map(resolved=>({resolved,sign:{}}));
 // Wersja zawartości bez reguł znaków (stare walki) = znaki bez bonusów.
 const markRules=worn.some(i=>storedMarks(i.attributes).length)?await loadMarkRules(c,revisionId):null;
 return sets.concat(Object.keys(series).length?[{resolved:series,sign:{},title:true}]:[]).concat(Object.keys(medals).length?[{resolved:medals,sign:{},title:true}]:[]).concat(titles.map(t=>({resolved:{...t.data.base},sign:{},title:true}))).concat(worn.flatMap(i=>{
  const d=i.data;if(!d||!Array.isArray(d.qualityIds))throw Error('Missing equipped item definition');
  // Kula Energii KI nie ma statystyk przedmiotu i nie skaluje się jakością: daje swój atrybut i bonusy energii z koła (w PvM i PvP).
  if(d.slot==='energia')return [{resolved:wheelBonuses(i.attributes?.wheel),sign:{},orb:orbAttributes[i.definition_id]}];
  if(!d.qualityIds.includes(i.quality_id))throw Error('Invalid equipped item quality');
  if(!fitsEquipmentSet(i.definition_id,d,loadout))return [];
  const q=qualityRecipeTier(i.quality_id);
  const base=scaleItem(scaling,d.base??{},q,i.upgrade_level,true,true,effectiveInheritance(scaling,lineageDefs,i),d.category==='pvp'||isEndlessEquipment(i.definition_id),d.growth,i.definition_id);
  const sign=Object.hasOwn(signRules??{},i.definition_id)?resolveSignBonuses(scaling,signRules[i.definition_id],i.upgrade_level):{};
  const resolved=resolveStoredPlans({...base,...sign},d.slot,i.attributes,i.definition_id);
  // Rodzaj broni dla bonusu „Redukcja obrażeń od broni: bicz, miecz, kij” (laska liczy się jak kij, ostrze i szabla jak miecz; broń uniwersalna jak każda).
  if(d.slot==='bron'&&(/-(whip|blade|staff|universal)$/.test(i.definition_id)||/bicz|miecz|kij|lask|ostrze|szabla/i.test(d.name??'')))resolved.weaponWhipSwordStaff=1;
  const marks=markRules&&takesMarks(d)?markStats(markRules,i.attributes).map(stats=>({resolved:stats,sign:{}})):[];
  return [{resolved,sign},...marks];
 }));
}
export async function loadSetBonuses(c,characterId,revisionId,mode){
 const {rows}=await c.query("SELECT i.definition_id,d.data FROM inventory_items i JOIN content_definitions d ON d.revision_id=$2 AND d.kind='combat_rules' AND d.definition_id='item_sets' WHERE i.character_id=$1 AND i.equipment_slot LIKE 'pvp:%'",[characterId,revisionId]);
 return setBonuses(rows[0]?.data,rows.map(r=>r.definition_id),mode);
}
// Bonusy zwojów z zestawu PvP, które działają poza walką (trening, ulepszanie, regeneracja).
export const outsideDuelKeys=['trainingBaseBonusPercent','trainingResultPct','upgradeChancePct','hpRegenPct','kiRegenPct'];
// Suma samych wylosowanych bonusów (1-4 i 5-7) jednego zestawu, bez statystyk bazowych.
export async function rolledBonuses(c,characterId,revisionId,loadout,keys){
 const {rows}=await c.query("SELECT i.definition_id,i.attributes,d.data FROM inventory_items i JOIN content_definitions d ON d.revision_id=$2 AND d.kind='item' AND d.definition_id=i.definition_id WHERE i.character_id=$1 AND i.equipment_slot LIKE $3",[characterId,revisionId,loadout+':%']);
 const out={};
 for(const row of rows){
  const item=resolveStoredPlans({},row.data.slot,row.attributes??{},row.definition_id);
  for(const key of keys)if(Number.isFinite(item[key]))out[key]=(out[key]??0)+item[key];
 }
 return out;
}
export async function loadPlayerSnapshot(c,characterId,revisionId,{mode='pvm',squad=false}={}){
 if(!['pvm','pvp'].includes(mode))throw Error('Invalid snapshot mode');
 const character=(await c.query('SELECT id,level,race_id FROM characters WHERE id=$1',[characterId])).rows[0];
 if(!character)throw Error('Character missing');
 const stats=Object.fromEntries((await c.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1',[characterId])).rows.map(x=>[x.stat_id,Number(x.value)]));
 const rawEndurance=stats.endurance??0,rawKi=stats.ki??0;
 const questBonuses=Object.fromEntries((await c.query('SELECT bonus_id,value FROM character_quest_bonuses WHERE character_id=$1',[characterId])).rows.map(x=>[x.bonus_id,Number(x.value)]));
 for(const [key,value] of Object.entries(questBonuses))stats[key]=(stats[key]??0)+value;
 // Zenkai Power z Wieży Mocy: trwały dodatek do pięciu statystyk.
 const zenkai=(await c.query('SELECT zenkai_strength,zenkai_speed,zenkai_endurance,zenkai_intelligence,zenkai_ki FROM character_power_tower WHERE character_id=$1',[characterId])).rows[0];
 for(const [key,value] of Object.entries(zenkai??{}))stats[key.slice(7)]=(stats[key.slice(7)]??0)+Number(value);
 const skillRanks=Object.fromEntries((await c.query('SELECT skill_id,level FROM character_skills WHERE character_id=$1',[characterId])).rows.map(x=>[x.skill_id,x.level]));
 const guild=await loadGuildBonuses(c,characterId,revisionId);
 const spirit=await loadSpiritBonuses(c,characterId);
 const rules=Object.fromEntries((await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('attributes','vitals','item_scaling','sign_bonuses','passive_skills')",[revisionId])).rows.map(x=>[x.definition_id,x.data]));
 const skills=passiveSkillBonuses(skillRanks,rules.passive_skills);
 const a=validateAttributeRules(rules.attributes),v=validateVitalRules(rules.vitals),scaling=validateItemScalingRules(rules.item_scaling);
 const loaded=await loadResolvedEquipment(c,characterId,revisionId,scaling,rules.sign_bonuses,mode==='pvp'?'pvp':'main');
 // Pojedyncze atrybuty z przedmiotów dochodzą do statystyk; „ki” na sprzęcie to maks. KI, atrybut KI daje tylko tytuł.
 for(const t of loaded)for(const k of ['strength','speed','endurance','intelligence',...t.title?['ki']:[]])stats[k]=(stats[k]??0)+(Number(t.resolved[k])||0);
 const items=loaded.map(i=>i.resolved);
 if(mode==='pvm')items.push(await rolledBonuses(c,characterId,revisionId,'pvp',outsideDuelKeys));
 const gear=(...keys)=>sumEquipment(items,keys);
 const attributes=Object.fromEntries(['strength','speed','endurance','intelligence','ki'].map(k=>[k,effectiveAttribute(stats[k]??0,planAttributeMultiplier(items,k),spirit.stats,gear('allStats'),skills.stats,guild.stats,guild.statsPct)]));
 for(const {orb} of loaded)if(orb)attributes[orb]*=1+orbBonusPct/100;
 // Przemiana włączona w PvM mnoży pięć statystyk; w PvP nie (tam działa jako ruch w walce).
 const tf=mode==='pvm'?await activeTransformation(c,characterId,revisionId):null;
 if(tf&&tf.statMultiplier!==1)for(const k of Object.keys(attributes))attributes[k]*=tf.statMultiplier;
 const attack=pvmAttackRange(a,attributes.strength,(readBonus(stats,['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'])??0)+gear('attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct')+gear('pvmAttackPct'),spirit.attack,(readBonus(stats,['attack','physicalAttack','physicalAttackPower','attackPower'])??0)+guild.attack,stats.attackMin??0,stats.attackMax??0,skills.attack,items.map(i=>({flat:readBonus(i,['attack','physicalAttack','physicalAttackPower','attackPower'])??0,min:i.attackMin,max:i.attackMax,range:i.attackRange,planPvm:i.planAttackPvm})));
 const attackFor=strength=>mode==='pvp'?pvpAttack(a,strength,(readBonus(stats,['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'])??0)+gear('attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'),spirit.attack,gear('pvpAttack'),gear('attackMax','attackMin','attack','physicalAttack','physicalAttackPower','attackPower'),gear('attackRange'),gear('planAttackPvp'),skills.attack,guild.attack):null;
 const armorFor=endurance=>defense(a,endurance,skills.defense,gear('defense'),stats.questDefenseBonus??0,gear('defensePct'),guild.defensePct);
 const rolled=key=>items.reduce((n,i)=>n+([...i.planBonuses??[],...i.lostBonuses??[]].reduce((sum,r)=>r[0]===key?sum+r[1]:sum,0)),0);
 const mods=(flat,pct,skillFlat=0,guildPct=0,guildFlat=0,questFlat=0,gmOverride,gmPlanFlat=0)=>({gearFlat:flat,gmOverride,gmPlanFlat,skillFlat,questFlat,gearPct:pct,guildPct,guildFlat});
 const vitalsFor=(endurance,ki)=>modifiedVitals(v,endurance,ki,mods(gear('hp','maxHp','health'),gear('hpPct','maxHpPct'),skills.hp,guild.hpPct,guild.hp,(stats.questMaxHp??0)+(stats.wishMaxHp??0),stats.gmMaxHp,rolled('hp')),mods(gear('kiPoints','maxKi','maxMp','mana','ki'),gear('kiPct','maxKiPct'),0,guild.kiPct,guild.ki,(stats.questMaxKi??0)+(stats.wishMaxKi??0),stats.gmMaxKi,rolled('maxKi')),mode);
 const competitiveAttack=attackFor(attributes.strength),armor=armorFor(attributes.endurance),vitals=vitalsFor(attributes.endurance,attributes.ki);
 // Recalculate derived values with the same rules, leaving flat equipment bonuses unchanged.
 const doubled=mode==='pvp'&&(squad||gear('doubleAllPct')||gear('doubleStrongestPct'))?{
  competitiveAttack:attackFor(2*attributes.strength),armor:armorFor(2*attributes.endurance),
  ...vitalsFor(2*attributes.endurance,2*attributes.ki)
 }:null;
 return {...mode==='pvp'&&{baseHp:v.baseHp+rawEndurance*v.hpPerEndurance,baseKi:v.baseKi+rawKi*v.kiPerKi},...doubled&&{doubled},...tf&&{transformation:tf},orbAttribute:loaded.find(i=>i.orb)?.orb??null,character,attributes,attack,competitiveAttack,stats,armor,questBonuses:{attackSpeedPct:stats.questAttackSpeedPct??0,techniqueDamagePct:stats.questTechniqueDamagePct??0},...vitals,bonuses:combatBonuses([stats],items,skills),skills,spirit,guild,equipment:items};
}
