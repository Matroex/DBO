export const legacyPassiveRules=Object.freeze({"stats":50,"attack":5,"trainingBase":1,"trainingResult":1,"critDamage":0.1,"techCritDamage":0.5,"techniqueAttack":10,"techCritChance":0.5,"hp":100,"defense":20,"doubleBossDrop":0.5,"mobGold":10,"mobExp":10,"doublePvmExp":1});
export function validatePassiveRules(r){
 const keys=Object.keys(legacyPassiveRules);
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==keys.length||!keys.every(k=>typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>=0&&r[k]<=1000000))throw Error('invalid_content_definition');
 return Object.fromEntries(keys.map(k=>[k,r[k]]));
}
export async function loadPassiveRules(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='passive_skills'",[revisionId]);
 return validatePassiveRules(row?.data??legacyPassiveRules);
}
export function passiveSkillBonuses(data={},rules=legacyPassiveRules){
 rules=validatePassiveRules(rules);
 const rank=id=>Math.max(0,Math.min(10,Math.trunc(Number(data[id])||0)));
 const second=id=>Math.max(0,rank(id)-5);
 return {
  stats:rules.stats*rank('medytacja'),attack:rules.attack*second('medytacja'),
  trainingBase:rules.trainingBase*rank('trening'),trainingResult:rules.trainingResult*second('trening'),
  upgrade:rank('kowalstwo'),materialDiscount:Number(rank('kowalstwo')>=6),
  quality:rank('kowalstwo2'),addBonus:second('kowalstwo2'),
  critDamage:rules.critDamage*rank('mistrz'),techCritDamage:rules.techCritDamage*second('mistrz'),
  techniqueAttack:rules.techniqueAttack*rank('ki'),techCritChance:rules.techCritChance*second('ki'),
  hp:rules.hp*rank('postawa'),defense:rules.defense*second('postawa'),
  doubleBossDrop:rules.doubleBossDrop*rank('wszystko'),mobGold:rules.mobGold*second('wszystko'),
  mobExp:rules.mobExp*rank('pogromca'),doublePvmExp:rules.doublePvmExp*second('pogromca')
 };
}
