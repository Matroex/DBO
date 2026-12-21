import {readBonus,sumEquipment} from '../../dist/domain/equipment-bonuses.js';
// Shared legacy formula: fixed technique attack plus the mode-specific endpoint.
export function resolveTechniqueBonuses(p){
 const base=(...keys)=>readBonus(p.stats,keys)??0;
 const gear=(...keys)=>sumEquipment(p.equipment,keys);
 const fixed=base('techniqueAttack','techniquePower')+gear('techniqueAttack','techniquePower')+p.skills.techniqueAttack;
 return {
  techniquePvm:fixed+base('techniqueAttackMin')+gear('techniqueAttackMin'),
  techniquePvp:fixed+base('techniqueAttackMax')+gear('techniqueAttackMax'),
  techniqueValuePct:gear('techniqueValuePct'),
  techniqueDamagePct:base('techniqueDamageBonusPct')+gear('techniqueDamageBonusPct')+gear('techniqueDamagePct')+p.questBonuses.techniqueDamagePct
 };
}
