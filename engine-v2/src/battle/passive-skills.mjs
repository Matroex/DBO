export function passiveSkillBonuses(data={}){
 const rank=id=>Math.max(0,Math.min(10,Math.trunc(Number(data[id])||0)));
 const second=id=>Math.max(0,rank(id)-5);
 return {
  stats:50*rank('medytacja'),attack:5*second('medytacja'),
  trainingBase:rank('trening'),trainingResult:second('trening'),
  upgrade:rank('kowalstwo'),materialDiscount:Number(rank('kowalstwo')>=6),
  quality:rank('kowalstwo2'),addBonus:second('kowalstwo2'),
  critDamage:rank('mistrz')/10,techCritDamage:second('mistrz')/2,
  techniqueAttack:10*rank('ki'),techCritChance:second('ki')/2,
  hp:100*rank('postawa'),defense:20*second('postawa'),
  doubleBossDrop:rank('wszystko')/2,mobGold:10*second('wszystko'),
  mobExp:10*rank('pogromca'),doublePvmExp:second('pogromca')
 };
}
