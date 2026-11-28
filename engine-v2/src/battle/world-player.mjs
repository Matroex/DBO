import {loadOwnedTechniques} from '../character/technique-catalog.mjs';
import {loadPlayerSnapshot} from './player-snapshot.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
import {regeneration} from '../../dist/domain/world-effects.js';
// Apply authoritative character state without resetting damage, cooldowns or consumed KI.
export async function refreshWorldPlayer(c,state,row){
 const p=await loadPlayerSnapshot(c,row.character_id,row.revision_id);
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const h=state.hero;
 const owned=await loadOwnedTechniques(c,row.character_id,row.revision_id);
 const wave=owned.find(t=>t.id===(h.techniqueId??'fala_uderzeniowa'));
 h.waveDefinition=wave?{cost:wave.cost,baseDamage:wave.baseDamage,cooldownMs:wave.cooldownMs}:null;
 Object.assign(h,{maxHp:p.maxHp,maxKi:p.maxKi,speed:p.attributes.speed,attack:p.attack.min,attackMax:p.attack.max,
  attackSpeedPct:gear('attackSpeedPct','attackSpeed')+p.questBonuses.attackSpeedPct,techniqueKi:p.attributes.ki,
  techniquePvm:p.skills.techniqueAttack+gear('techniqueAttack','techniquePower'),
  techniqueValuePct:gear('techniqueValuePct'),techniqueDamagePct:gear('techniqueDamageBonusPct')+p.questBonuses.techniqueDamagePct,
  stunPct:p.bonuses.stunChance,bleedPct:p.bonuses.bleedChance,bossDamagePct:gear('bossDamageBonusPct','bossDamagePct')});
 h.hp=Math.max(0,Math.min(h.hp,h.maxHp));h.ki=Math.max(0,Math.min(h.ki,h.maxKi));
 return {snapshot:p,regen:regeneration(p.character.level,p.guild.regen,gear('hpRegenPct'),gear('kiRegenPct')),
  monsterReductionPct:gear('monsterDamageReductionPct'),bossReductionPct:gear('bossDamageReductionPct')};
}
