const round=(n:number)=>Math.round(n*100000)/100000;
export const legacyRegenRules=Object.freeze({"regenBase":1,"regenLevelStep":100,"hpRegenFactor":1,"kiRegenFactor":0.5});
export interface RegenRules {regenBase:number;regenLevelStep:number;hpRegenFactor:number;kiRegenFactor:number}
export function validateRegenRules(input:unknown):RegenRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const d=input as Record<string,unknown>,keys=Object.keys(legacyRegenRules);
 if(Object.keys(d).length!==keys.length||!keys.every(k=>{const n=d[k];return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000000&&(k!=='regenLevelStep'||Number.isInteger(n)&&n>=1);}))throw Error('invalid_content_definition');
 return {...d} as unknown as RegenRules;
}
export function regeneration(level:number,guildRegen:number,hpPct:number,kiPct:number,rules:RegenRules=legacyRegenRules){
 rules=validateRegenRules(rules);
 if(![level,guildRegen,hpPct,kiPct].every(Number.isFinite))throw Error('Invalid regeneration');
 const m=rules.regenBase+Math.floor(Math.max(1,level)/rules.regenLevelStep);
 return {hp:(m*rules.hpRegenFactor+guildRegen)*(1+hpPct/100),ki:m*rules.kiRegenFactor*(1+kiPct/100)};
}
export interface Vitals {hp:number;ki:number;maxHp:number;maxKi:number}
export function applyRegeneration(v:Vitals,amount:{hp:number;ki:number}){
 v.hp=round(Math.min(v.maxHp,v.hp+amount.hp));v.ki=round(Math.min(v.maxKi,v.ki+amount.ki));
}
export interface BleedingEnemy {hp:number;bleedTicks:number;bleedDamage:number;nextBleedAt:number|null}
export const legacyWorldStatusRules=Object.freeze({"bleedTicks":10,"bleedDamagePct":1,"bleedIntervalMs":1000,"stunDurationMs":3000});
export interface WorldStatusRules {bleedTicks:number;bleedDamagePct:number;bleedIntervalMs:number;stunDurationMs:number}
export function validateWorldStatusRules(input:unknown):WorldStatusRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const d=input as Record<string,unknown>;
 const read=(k:string,min:number,max:number,integer=false)=>{const n=d[k];if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isSafeInteger(n)))throw Error('invalid_content_definition');return n;};
 if(Object.keys(d).length!==4)throw Error('invalid_content_definition');
 return {bleedTicks:read('bleedTicks',1,1000,true),bleedDamagePct:read('bleedDamagePct',0,100),bleedIntervalMs:read('bleedIntervalMs',100,600000,true),stunDurationMs:read('stunDurationMs',0,600000,true)};
}
export function startBleed(e:BleedingEnemy,at:number,rules:WorldStatusRules=legacyWorldStatusRules){
 if(e.hp<=0||e.nextBleedAt!==null)return false;
 e.bleedTicks=rules.bleedTicks;e.bleedDamage=e.hp*(rules.bleedDamagePct/100);e.nextBleedAt=at+rules.bleedIntervalMs;return true;
}
export function tickBleed(e:BleedingEnemy,at:number,rules:WorldStatusRules=legacyWorldStatusRules){
 if(e.hp<=0||e.nextBleedAt===null||e.nextBleedAt>at)return 0;
 const damage=Math.min(e.hp,e.bleedDamage);e.hp=round(Math.max(0,e.hp-damage));
 e.bleedTicks--;e.nextBleedAt=e.bleedTicks>0?e.nextBleedAt+rules.bleedIntervalMs:null;return damage;
}
export interface BeanState extends Vitals {nextGreenAt:number;greenUntil:number}
export interface BeanOptions {green?:boolean;greenMinutes?:number;red?:boolean;redAt?:number;blue?:boolean;blueAt?:number}
export const legacyBeanRules=Object.freeze({"redRestorePct":10,"blueRestorePct":100,"greenDurationMs":600000});
export interface BeanRules {redRestorePct:number;blueRestorePct:number;greenDurationMs:number}
export function validateBeanRules(input:unknown):BeanRules{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('invalid_content_definition');
 const d=input as Record<string,unknown>;
 if(Object.keys(d).length!==3||!['redRestorePct','blueRestorePct'].every(k=>typeof d[k]==='number'&&Number.isFinite(d[k])&&(d[k] as number)>0&&(d[k] as number)<=100)||typeof d.greenDurationMs!=='number'||!Number.isSafeInteger(d.greenDurationMs)||d.greenDurationMs<1000||d.greenDurationMs>86400000)throw Error('invalid_content_definition');
 return {redRestorePct:d.redRestorePct as number,blueRestorePct:d.blueRestorePct as number,greenDurationMs:d.greenDurationMs};
}
export function autoBeans(v:BeanState,at:number,o:BeanOptions,consume:(color:'green'|'red'|'blue')=>boolean,rules:BeanRules=legacyBeanRules){
 const used:string[]=[];
 if(v.hp<=0)return used;
 if(o.green===true&&at>=v.nextGreenAt){
  if(at>=v.greenUntil&&consume('green')){v.greenUntil=at+rules.greenDurationMs;v.nextGreenAt=at+(o.greenMinutes||10)*60000;used.push('green');}
  else v.nextGreenAt=at+10000;
 }
 if(o.red!==false&&v.hp<=((o.redAt??80)/100)*v.maxHp&&consume('red')){v.hp=round(Math.min(v.maxHp,v.hp+rules.redRestorePct/100*v.maxHp));used.push('red');}
 if(o.blue!==false&&v.maxKi>0&&v.ki<=((o.blueAt??40)/100)*v.maxKi&&consume('blue')){v.ki=round(Math.min(v.maxKi,v.ki+rules.blueRestorePct/100*v.maxKi));used.push('blue');}
 return used;
}
