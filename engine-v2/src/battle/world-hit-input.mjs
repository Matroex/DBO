import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
const base={technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
export function sampleAttack(range,random){
 const {min,max}=range;
 if(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<min)throw Error('Invalid attack range');
 if(min===max)return min;
 const n=random();if(!Number.isFinite(n)||n<0||n>=1)throw Error('Invalid random sample');
 return min+n*(max-min);
}
export function worldHitInputs(player,enemy,random){
 const e=enemy.stats,b=player.bonuses;
 const gear=(...keys)=>sumEquipment(player.equipment,keys);
 return {
 outgoing(wave){return {...base,attack:wave?0:sampleAttack(player.attack,random),armor:e.defense,attackerSpeed:player.attributes.speed,defenderSpeed:e.speed,technique:wave,penetrationPct:b.armorPenetration,criticalChancePct:wave?b.techniqueCritChance:b.critChance,criticalBonusPct:wave?b.techniqueCritDamage:b.critDamage,criticalReductionPct:e.criticalDamageReduction??0,averageDamagePct:gear(wave?'averageTechniqueDamagePct':'averageDamagePct'),techniqueReductionPct:e.techniqueReductionPct??0};},
 incoming(){return {...base,attack:e.attack,armor:player.armor,attackerSpeed:e.speed,defenderSpeed:player.attributes.speed,penetrationPct:e.armorPenetration??0,criticalChancePct:e.critChance??0,criticalBonusPct:e.critDamage??0,criticalReductionPct:b.criticalDamageReduction};}
 };
}
