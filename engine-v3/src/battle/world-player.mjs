import {resolveTechniqueBonuses} from './technique-bonuses.mjs';
import {ownedTechniques} from '../character/technique-catalog.mjs';
import {loadPlayerState} from './player-snapshot.mjs';
import {revisionContent,revisionDefinitions} from '../content/content-cache.mjs';
import {sumEquipment,characterBonus} from '../../dist/domain/equipment-bonuses.js';
import {regeneration,legacyRegenRules,validateRegenRules} from '../../dist/domain/world-effects.js';
// Apply authoritative character state without resetting damage, cooldowns or consumed KI.
export async function refreshWorldPlayer(c,state,row){
 const {snapshot:p,techniques}=await loadPlayerState(c,row.character_id,row.revision_id);
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const h=state.hero;
 const definitions=await revisionDefinitions(c,row.revision_id,'technique',techniques.map(t=>t.technique_id));
 const owned=ownedTechniques(techniques.map(t=>({...t,data:definitions.get(t.technique_id)})),{raceId:p.character.race_id});
 const wave=owned.find(t=>t.id===(h.techniqueId??'fala_uderzeniowa'));
 h.waveDefinition=wave?{level:wave.level,...(wave.shots?{shots:wave.shots}:{}),singleTarget:wave.singleTarget,...(wave.kiAttackFactor===undefined?{}:{kiAttackFactor:wave.kiAttackFactor}),
  cost:wave.costKiPct?Math.round(p.maxKi*wave.costKiPct/100):wave.cost,baseDamage:wave.baseDamage*(1+gear('techniqueBasePct')/100),cooldownMs:wave.cooldownMs}:null;
 Object.assign(h,{maxHp:p.maxHp,maxKi:p.maxKi,speed:p.attributes.speed,attack:p.attack.min,attackMax:p.attack.max,
  attackSpeedPct:characterBonus([p.stats],p.equipment,['attackSpeedPct','attackSpeed'])+p.questBonuses.attackSpeedPct,techniqueKi:p.attributes.ki,techniqueIntelligence:p.attributes.intelligence,
  ...resolveTechniqueBonuses(p),
  stunPct:p.bonuses.stunChance,bleedPct:p.bonuses.bleedChance,bossDamagePct:gear('bossDamageBonusPct','bossDamagePct')});
 h.hp=Math.max(0,Math.min(h.hp,h.maxHp));h.ki=Math.max(0,Math.min(h.ki,h.maxKi));
 const regenRules=await revisionContent(c,row.revision_id,'regen-rules',async()=>validateRegenRules((await revisionDefinitions(c,row.revision_id,'combat_rules',['world_regeneration'])).get('world_regeneration')??legacyRegenRules));
 return {snapshot:p,regen:regeneration(p.character.level,p.guild.regen,gear('hpRegenPct'),gear('kiRegenPct'),regenRules),
  monsterReductionPct:gear('monsterDamageReductionPct'),bossReductionPct:gear('bossDamageReductionPct')};
}
