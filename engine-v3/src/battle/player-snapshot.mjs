import {curve,defaultCurveK} from '../../dist/domain/combat.js';
import {projectStreak,streakStats} from '../character/streak.mjs';
import {guildFrom} from '../character/guild-bonuses.mjs';
import {warsawToday} from '../character/guild-hq-rules.mjs';
import {legacyGuildRules,validateGuildRules} from '../content/guild-rules.mjs';
import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {spiritBonuses} from '../character/spirit.mjs';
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
import {statBonus} from '../../dist/domain/turn.js';
import {medalTotals} from '../character/medals.mjs';
import {transformationFrom} from '../character/transformation-state.mjs';
import {validateFormPool,formPoolValues} from '../client/form-pool.mjs';
import {validateAscensionRules,defaultAscensionRules} from '../content/ascension-rules.mjs';
import {effectiveInheritance} from '../inventory/lineage.mjs';
import {loadMarkRules,markStats} from '../inventory/marks.mjs';
import {storedMarks,takesMarks} from '../client/marks.mjs';
import {sumEquipment,readBonus,combatBonuses,planAttributeMultiplier} from '../../dist/domain/equipment-bonuses.js';
export async function loadResolvedEquipment(c,characterId,revisionId,scaling,signRules,loadout='main'){
 return resolveEquipment(c,await readCharacterState(c,characterId),revisionId,scaling,signRules,loadout);
}
// Cały stan postaci jednym zapytaniem. Niczego nie pamiętamy między rozliczeniami; treść gry bierze content-cache.
// at: chwila, dla której liczy się przemiana (start treningu z kolejki); null = teraz.
async function readCharacterState(c,characterId,at=null){
 const {rows:[state]}=await c.query(`SELECT c.id,c.level,c.race_id,
 (SELECT json_object_agg(stat_id,value) FROM character_stats WHERE character_id=c.id) AS stats,
 (SELECT json_object_agg(bonus_id,value) FROM character_quest_bonuses WHERE character_id=c.id) AS quest_bonuses,
 (SELECT json_build_object('zenkai_strength',zenkai_strength,'zenkai_speed',zenkai_speed,'zenkai_endurance',zenkai_endurance,'zenkai_intelligence',zenkai_intelligence,'zenkai_ki',zenkai_ki) FROM character_power_tower WHERE character_id=c.id) AS zenkai,
 (SELECT json_object_agg(skill_id,level) FROM character_skills WHERE character_id=c.id) AS skills,
 (SELECT json_build_object('level',g.level,'buildings',g.buildings,'hq_upgrades',(SELECT jsonb_object_agg(u.key,u.level) FROM guild_hq_upgrades u WHERE u.guild_id=g.id),'hq_buffs',(SELECT b.active FROM guild_hq_buffs b WHERE b.guild_id=g.id AND b.day=${warsawToday})) FROM guild_members m JOIN guilds g ON g.id=m.guild_id WHERE m.character_id=c.id) AS guild,
 (SELECT bonuses FROM character_spirit_progress WHERE character_id=c.id) AS spirit,
 (SELECT json_agg(json_build_object('definition_id',definition_id,'quality_id',quality_id,'upgrade_level',upgrade_level,'attributes',attributes,'equipment_slot',equipment_slot) ORDER BY equipment_slot) FROM inventory_items WHERE character_id=c.id AND equipment_slot IS NOT NULL) AS worn,
 (SELECT json_agg(title_id) FROM character_titles WHERE character_id=c.id AND active) AS titles,
 (SELECT json_agg(json_build_object('medal_id',medal_id,'tier',tier)) FROM character_medals WHERE character_id=c.id) AS medals,
 (SELECT json_build_object('days',days,'shields',shields,'missed',(now() AT TIME ZONE 'Europe/Warsaw')::date-checked_day-1) FROM character_streaks WHERE character_id=c.id) AS streak,
 (SELECT json_build_object('technique_id',s.technique_id,'active_until',s.active_until,'level',t.level,'race_id',c.race_id,'bonuses',(SELECT json_object_agg(b.bonus_id,b.level) FROM character_form_bonuses b WHERE b.character_id=c.id AND b.technique_id=s.technique_id)) FROM character_transformation_state s JOIN character_techniques t ON t.character_id=s.character_id AND t.technique_id=s.technique_id WHERE s.character_id=c.id AND s.active_until>COALESCE($2::timestamptz,now()) AND ($2::timestamptz IS NULL OR s.activated_at<=$2::timestamptz)) AS transformation,
 (SELECT json_agg(json_build_object('technique_id',t.technique_id,'level',t.level,'from_book',t.from_book,'ascension',a.kind) ORDER BY t.technique_id) FROM character_techniques t LEFT JOIN character_ascensions a ON a.character_id=t.character_id AND a.technique_id=t.technique_id WHERE t.character_id=c.id) AS techniques
 FROM characters c WHERE c.id=$1`,[characterId,at]);
 return state;
}
// Przedmioty, tytuł, medale, seria i sety z już odczytanego stanu postaci.
async function resolveEquipment(c,state,revisionId,scaling,signRules,loadout){
 const equipped=state?.worn??[];
 const worn=equipped.filter(i=>i.equipment_slot.startsWith(loadout+':')||i.equipment_slot===orbSlotKey);
 // Aktywny tytuł działa jak dodatkowy przedmiot, w obu zestawach.
 // Dziedziczenie z historii przekuć liczone z aktualnej zawartości (lineage), nie ze starej kopii.
 const lineageIds=worn.flatMap(i=>Array.isArray(i.attributes?.lineage)?i.attributes.lineage.map(s=>s.id):[]);
 const titleIds=state?.titles??[];
 const definitions=await revisionDefinitions(c,revisionId,'item',[...worn.map(i=>i.definition_id),...lineageIds,...titleIds]);
 const lineageDefs=lineageIds.length?definitions:null;
 const titles=titleIds.flatMap(id=>definitions.has(id)?[definitions.get(id)]:[]);
 // Bonusy z medali działają jak dodatkowy przedmiot (podobnie jak tytuł), w obu zestawach.
 const medals=await medalTotals(c,state?.medals??[]);
 const series=streakStats(projectStreak(state?.streak).days);
 // Sety liczą się z zestawu PvP, a działają tam, gdzie wskazuje ich bonus.
 const pvp=equipped.filter(i=>i.equipment_slot.startsWith('pvp:')).map(i=>i.definition_id);
 const setRules=pvp.length?(await revisionDefinitions(c,revisionId,'combat_rules',['item_sets'])).get('item_sets'):undefined;
 const sets=setBonuses(setRules,setRules?pvp:[],loadout==='pvp'?'pvp':'pvm').map(resolved=>({resolved,sign:{}}));
 // Wersja zawartości bez reguł znaków (stare walki) = znaki bez bonusów.
 const markRules=worn.some(i=>storedMarks(i.attributes).length)?await loadMarkRules(c,revisionId):null;
 return sets.concat(Object.keys(series).length?[{resolved:series,sign:{},title:true}]:[]).concat(Object.keys(medals).length?[{resolved:medals,sign:{},title:true}]:[]).concat(titles.map(t=>({resolved:{...t.base},sign:{},title:true}))).concat(worn.flatMap(i=>{
  const d=definitions.get(i.definition_id);if(!d||!Array.isArray(d.qualityIds))throw Error('Missing equipped item definition');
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
 return sumRolled(rows,keys);
}
function sumRolled(rows,keys){
 const out={};
 for(const row of rows){
  const item=resolveStoredPlans({},row.data.slot,row.attributes??{},row.definition_id);
  for(const key of keys)if(Number.isFinite(item[key]))out[key]=(out[key]??0)+item[key];
 }
 return out;
}
// [46b] Redukcje czytane z ekwipunku poza dist/domain: najpierw suma ze wszystkich źródeł, potem krzywa.
// „Statystyki przeciwnika” dokładają się do każdej z pięciu redukcji. raw: sumy przed krzywą dla ekranu Statystyki.
export function curveReductions(equipment,k=defaultCurveK){
 const sum=key=>equipment.reduce((n,item)=>n+(Number(item[key])||0),0);
 const all=sum('enemyStatsReductionPct'),raw={};
 for(const key of ['enemyAttackReductionPct','monsterDamageReductionPct','bossDamageReductionPct'])raw[key]=sum(key);
 for(const stat of ['Strength','Speed','Endurance','Intelligence','Ki'])raw['enemy'+stat+'ReductionPct']=all+sum('enemy'+stat+'ReductionPct');
 const curved=Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,curve(value,k)]));
 const rest=equipment.map(item=>Object.fromEntries(Object.entries(item).filter(([key])=>key!=='enemyStatsReductionPct'&&!Object.hasOwn(curved,key))));
 // Redukcje trafień liczy krzywą dopiero silnik walki; tu tylko sumy do pokazania, razem tak, jak działają.
 const damage=sum('damageReductionPct');
 raw.damageReductionPct=damage;
 for(const r of ['saiyan','earthling','namekian','frostDemon','majin'])if(sum('raceReduction_'+r))raw['raceReduction_'+r]=damage+sum('raceReduction_'+r);
 if(sum('weaponReduction'))raw.weaponReduction=damage+sum('weaponReduction');
 raw.techniqueReductionPct=sum('techniqueReductionPct')+sum('enemyTechniqueAttackReductionPct');
 raw.extraTechniqueReductionPct=sum('extraTechniqueReductionPct');
 raw.techniqueCriticalReductionPct=sum('techniqueCriticalReductionPct');
 return {equipment:rest.concat(curved),raw:Object.fromEntries(Object.entries(raw).filter(([,value])=>value>0))};
}
const playerRules=(c,revisionId)=>revisionContent(c,revisionId,'player-rules',async()=>{
 const rules=Object.fromEntries(await revisionDefinitions(c,revisionId,'combat_rules',['attributes','vitals','item_scaling','sign_bonuses','passive_skills','hit']));
 return {a:validateAttributeRules(rules.attributes),v:validateVitalRules(rules.vitals),scaling:validateItemScalingRules(rules.item_scaling),signs:rules.sign_bonuses,passive:rules.passive_skills,curveK:rules.hit?.reductionCurveK??defaultCurveK};
});
const guildRules=(c,revisionId)=>revisionContent(c,revisionId,'guild-rules',async()=>validateGuildRules((await revisionDefinitions(c,revisionId,'combat_rules',['guild_rules'])).get('guild_rules')??legacyGuildRules()));
export async function loadPlayerSnapshot(c,characterId,revisionId,options){
 return (await loadPlayerState(c,characterId,revisionId,options)).snapshot;
}
// Snapshot i wiersze posiadanych technik z tego samego odczytu.
export async function loadPlayerState(c,characterId,revisionId,{mode='pvm',squad=false,at=null}={}){
 if(!['pvm','pvp'].includes(mode))throw Error('Invalid snapshot mode');
 const state=await readCharacterState(c,characterId,at);
 if(!state)throw Error('Character missing');
 const character={id:state.id,level:state.level,race_id:state.race_id};
 const stats=Object.fromEntries(Object.entries(state.stats??{}).map(([k,v])=>[k,Number(v)]));
 const rawEndurance=stats.endurance??0,rawKi=stats.ki??0;
 const questBonuses=Object.fromEntries(Object.entries(state.quest_bonuses??{}).map(([k,v])=>[k,Number(v)]));
 for(const [key,value] of Object.entries(questBonuses))stats[key]=(stats[key]??0)+value;
 // Zenkai Power z Wieży Mocy: trwały dodatek do pięciu statystyk.
 for(const [key,value] of Object.entries(state.zenkai??{}))stats[key.slice(7)]=(stats[key.slice(7)]??0)+Number(value);
 const skillRanks=state.skills??{};
 const guild=guildFrom(state.guild,await guildRules(c,revisionId));
 const spirit=spiritBonuses(state.spirit);
 const {a,v,scaling,signs,passive,curveK}=await playerRules(c,revisionId);
 const skills=passiveSkillBonuses(skillRanks,passive);
 const loaded=await resolveEquipment(c,state,revisionId,scaling,signs,mode==='pvp'?'pvp':'main');
 // Pojedyncze atrybuty z przedmiotów dochodzą do statystyk; „ki” na sprzęcie to maks. KI, atrybut KI daje tylko tytuł.
 for(const t of loaded)for(const k of ['strength','speed','endurance','intelligence',...t.title?['ki']:[]])stats[k]=(stats[k]??0)+(Number(t.resolved[k])||0);
 const items=loaded.map(i=>i.resolved);
 if(mode==='pvm'){
  const worn=(state.worn??[]).filter(i=>i.equipment_slot.startsWith('pvp:'));
  const defs=await revisionDefinitions(c,revisionId,'item',worn.map(i=>i.definition_id));
  items.push(sumRolled(worn.flatMap(i=>defs.has(i.definition_id)?[{...i,data:defs.get(i.definition_id)}]:[]),outsideDuelKeys));
 }
 const gear=(...keys)=>sumEquipment(items,keys);
 const attributes=Object.fromEntries(['strength','speed','endurance','intelligence','ki'].map(k=>[k,effectiveAttribute(stats[k]??0,planAttributeMultiplier(items,k),spirit.stats,gear('allStats'),skills.stats,guild.stats,guild.statsPct)]));
 for(const {orb} of loaded)if(orb)attributes[orb]*=1+orbBonusPct/100;
 // Przemiana włączona w PvM mnoży pięć statystyk; w PvP nie (tam działa jako ruch w walce).
 // [42a] W walkach gildyjnych (squad) też nie.
 const active=mode==='pvm'&&!squad?state.transformation:null;
 const tf=active?transformationFrom(active,(await revisionDefinitions(c,revisionId,'technique',[active.technique_id])).get(active.technique_id)):null;
 // [43a] Pula bonusów włączonej formy. Forma z pulą nie ma własnego mnożnika: daje go bonus „stats”.
 let formPool={};
 if(tf?.poolCurrency){
  const pool=(await revisionDefinitions(c,revisionId,'combat_rules',['form_pool'])).get('form_pool');
  if(pool)formPool=formPoolValues(validateFormPool(pool),active.bonuses);
  tf.statMultiplier=Math.max(1,formPool.stats??1);
  guild.mobLevel=(guild.mobLevel??0)+(formPool.mobLevel??0);
 }
 if(tf){const bonus=statBonus(tf.effects,attributes);for(const k of Object.keys(attributes))attributes[k]*=tf.statMultiplier*(1+bonus[k]/100);}
 const attack=pvmAttackRange(a,attributes.strength,(readBonus(stats,['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'])??0)+gear('attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct')+gear('pvmAttackPct'),spirit.attack,(readBonus(stats,['attack','physicalAttack','physicalAttackPower','attackPower'])??0)+guild.attack,stats.attackMin??0,stats.attackMax??0,skills.attack,items.map(i=>({flat:readBonus(i,['attack','physicalAttack','physicalAttackPower','attackPower'])??0,min:i.attackMin,max:i.attackMax,range:i.attackRange,planPvm:i.planAttackPvm})));
 const attackFor=strength=>mode==='pvp'?pvpAttack(a,strength,(readBonus(stats,['attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'])??0)+gear('attackValuePct','attackBonusPct','attackPct','attackPowerPct','physicalAttackPct','bonusAttackPct'),spirit.attack,gear('pvpAttack'),gear('attackMax','attackMin','attack','physicalAttack','physicalAttackPower','attackPower'),gear('attackRange'),gear('planAttackPvp'),skills.attack,guild.attack):null;
 const armorFor=endurance=>defense(a,endurance,skills.defense,gear('defense'),stats.questDefenseBonus??0,gear('defensePct'),guild.defensePct);
 const rolled=key=>items.reduce((n,i)=>n+([...i.planBonuses??[],...i.lostBonuses??[]].reduce((sum,r)=>r[0]===key?sum+r[1]:sum,0)),0);
 const mods=(flat,pct,skillFlat=0,guildPct=0,guildFlat=0,questFlat=0,gmOverride,gmPlanFlat=0)=>({gearFlat:flat,gmOverride,gmPlanFlat,skillFlat,questFlat,gearPct:pct,guildPct,guildFlat});
 const vitalsFor=(endurance,ki)=>modifiedVitals(v,endurance,ki,mods(gear('hp','maxHp','health'),gear('hpPct','maxHpPct'),skills.hp,guild.hpPct,guild.hp,(stats.questMaxHp??0)+(stats.wishMaxHp??0),stats.gmMaxHp,rolled('hp')),mods(gear('kiPoints','maxKi','maxMp','mana','ki'),gear('kiPct','maxKiPct'),0,guild.kiPct,guild.ki,(stats.questMaxKi??0)+(stats.wishMaxKi??0),stats.gmMaxKi,rolled('maxKi')),mode);
 const competitiveAttack=attackFor(attributes.strength),armor=armorFor(attributes.endurance),vitals=vitalsFor(attributes.endurance,attributes.ki);
 if(tf?.effects?.maxHp)vitals.maxHp*=1+tf.effects.maxHp.pct/100;
 // Recalculate derived values with the same rules, leaving flat equipment bonuses unchanged.
 const doubled=mode==='pvp'&&(squad||gear('doubleAllPct')||gear('doubleStrongestPct'))?{
  competitiveAttack:attackFor(2*attributes.strength),armor:armorFor(2*attributes.endurance),
  ...vitalsFor(2*attributes.endurance,2*attributes.ki)
 }:null;
 const bonuses=combatBonuses([stats],items,skills);
 bonuses.critDamage+=formPool.critDamagePct??0;bonuses.techniqueCritDamage+=formPool.techCritDamagePct??0;
 // [b] % do bazowych obrażeń Boskiej techniki, z punktów Boskiej KI.
 const divinePct=state.techniques?.some(t=>t.ascension==='divine')?(stats.divineKi??0)*validateAscensionRules((await revisionDefinitions(c,revisionId,'combat_rules',['ascension'])).get('ascension')??defaultAscensionRules).divinePctPerPoint:0;
 const reductions=curveReductions(items,curveK),raw=reductions.raw;
 // [46b] Krytyki technik: silnik sumuje obie redukcje przed krzywą, i to tylko w PvP.
 if(mode==='pvp'&&raw.techniqueCriticalReductionPct)raw.techniqueCriticalReductionPct+=bonuses.criticalDamageReduction;
 else delete raw.techniqueCriticalReductionPct;
 // Zestaw PvP nie ma własnych wierszy na ekranie Statystyki, więc jego sumy dochodzą tutaj.
 if(mode==='pvp')for(const [key,value] of Object.entries({armorPenetration:bonuses.armorPenetration,stunChance:bonuses.stunChance,criticalDamageReduction:bonuses.criticalDamageReduction,enemyDefensePct:gear('enemyDefensePct'),enemyCurrentHpPct:gear('enemyCurrentHpPct')}))if(value>0)raw[key]=value;
 return {snapshot:{reductions:{k:curveK,raw:reductions.raw},...divinePct&&{divinePct},...Object.keys(formPool).length&&{formPool},...mode==='pvp'&&{baseHp:v.baseHp+rawEndurance*v.hpPerEndurance,baseKi:v.baseKi+rawKi*v.kiPerKi},...doubled&&{doubled},...tf&&{transformation:tf},orbAttribute:loaded.find(i=>i.orb)?.orb??null,character,attributes,attack,competitiveAttack,stats,armor,questBonuses:{attackSpeedPct:stats.questAttackSpeedPct??0,techniqueDamagePct:stats.questTechniqueDamagePct??0},...vitals,bonuses,skills,spirit,guild,equipment:reductions.equipment},techniques:state.techniques??[]};
}
