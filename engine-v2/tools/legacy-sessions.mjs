import {trainingHours} from '../src/character/training.mjs';
export const sessionKeys={training:'dboidle_training_v1_',upgradeSlot:'dboidle_upgrade_slot_v1_',zenEffects:'dboidle_zen_effects_v1_'};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fail=code=>{throw Error(code);};
function read(save,key,fallback,code){
 if(!Object.hasOwn(save,key))return fallback;
 if(typeof save[key]!=='string')fail(code);
 try{return JSON.parse(save[key]);}catch{fail(code);}
}
const attrs={body:{'Siła':'strength','Szybkość':'speed','Wytrzymałość':'endurance'},soul:{'Inteligencja':'intelligence','KI':'ki'}};
const safeTime=n=>Number.isSafeInteger(n)&&n>=0&&n<=253402300799999;
export function legacyTraining(save,level,{now=Date.now()}={}){
 const code='legacy_training_mapping_invalid';
 const x=read(save,sessionKeys.training,{},code);
 if(!record(x)||Object.keys(x).some(k=>!Object.hasOwn(attrs,k)))fail(code);
 const sessions=Object.entries(x);
 // Legacy could leave two completed/unclaimed jobs; V2 has one active job.
 if(sessions.length>1)fail('legacy_training_multiple_unclaimed');
 if(!sessions.length)return null;
 const [group,t]=sessions[0];
 if(!record(t)||Object.keys(t).some(k=>!['attribute','hours','levelAtStart','reward','startedAt','endsAt'].includes(k)))fail(code);
 if(!Object.hasOwn(attrs[group],t.attribute)||!trainingHours.includes(t.hours)||!Number.isSafeInteger(t.levelAtStart)||t.levelAtStart<1||t.levelAtStart>level||!Number.isSafeInteger(t.reward)||t.reward<1||!safeTime(t.startedAt)||!safeTime(t.endsAt)||t.startedAt>now||t.endsAt-t.startedAt!==t.hours*3600000)fail(code);
 return {startsAt:new Date(t.startedAt).toISOString(),endsAt:new Date(t.endsAt).toISOString(),parameters:{attribute:attrs[group][t.attribute],hours:t.hours,reward:t.reward,levelAtStart:t.levelAtStart}};
}
export function legacyUpgradeSlot(save){
 const code='legacy_upgrade_slot_invalid';
 const x=read(save,sessionKeys.upgradeSlot,null,code);
 if(x===null)return null;
 if(!record(x)||Object.keys(x).some(k=>!['ref','position'].includes(k))||typeof x.ref!=='string'||!x.ref)fail(code);
 const p=x.position??null;
 if(p!==null&&(!record(p)||Object.keys(p).some(k=>!['page','cell'].includes(k))||!Number.isInteger(p.page)||p.page<0||p.page>=100||!Number.isInteger(p.cell)||p.cell<0||p.cell>=60))fail(code);
 return {ref:x.ref,position:p};
}
export function reviewLegacyZen(save,{now=Date.now()}={}){
 const code='legacy_zen_effect_invalid';
 const x=read(save,sessionKeys.zenEffects,{},code);
 if(!record(x)||Object.entries(x).some(([k,v])=>!['green','purple'].includes(k)||!safeTime(v)))fail(code);
 const limits={green:600000,purple:3600000};
 if(Object.entries(x).some(([k,v])=>v>now+limits[k]))fail(code);
 return Object.fromEntries(Object.entries(x).filter(([,v])=>v>now));
}
