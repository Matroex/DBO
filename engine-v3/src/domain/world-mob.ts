export interface WorldMobRules {strengthPerLevel:number;lagunaStrengthPerLevel:number;speedPerLevel:number;endurancePerLevel:number;attackPerStrength:number;defensePerEndurance:number;hpPerLevel:number;hpBonusThreshold:number;hpBonus:number;goldPerLevel:number}
export function validateWorldMobRules(input:unknown):WorldMobRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const data=input as Record<string,unknown>;
 const keys=['strengthPerLevel','lagunaStrengthPerLevel','speedPerLevel','endurancePerLevel','attackPerStrength','defensePerEndurance','hpPerLevel','hpBonusThreshold','hpBonus','goldPerLevel'] as const;
 if(!keys.every(k=>{const n=data[k];return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e12&&(k!=='hpPerLevel'||n>0)&&(k!=='hpBonusThreshold'||Number.isSafeInteger(n));}))throw Error('invalid_content_definition');
 return Object.fromEntries(keys.map(k=>[k,data[k]])) as unknown as WorldMobRules;
}
export function worldMobStats(r:WorldMobRules,mapId:string,level:number){
 r=validateWorldMobRules(r);
 if(!Number.isSafeInteger(level)||level<1||Object.values(r).some(n=>!Number.isFinite(n)||n<0))throw Error('Invalid mob rules or level');
 const strength=level*(mapId==='laguna'?r.lagunaStrengthPerLevel:r.strengthPerLevel),speed=level*r.speedPerLevel,endurance=level*r.endurancePerLevel;
 return {strength,speed,endurance,intelligence:0,ki:0,power:0,attack:strength*r.attackPerStrength,defense:endurance*r.defensePerEndurance,hp:level*r.hpPerLevel+(level>=r.hpBonusThreshold?r.hpBonus:0),gold:level*r.goldPerLevel};
}
