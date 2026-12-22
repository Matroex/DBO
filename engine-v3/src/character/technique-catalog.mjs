import {validateTechniqueUpgrades} from './technique-upgrade-rules.mjs';
import {transformationForms} from './transformations.mjs';
// Przemiana ma dokładnie 5 poziomów. PvM: mnożnik statystyk i czas w minutach; PvP: koszt KI i % aktualnego HP, bonus do obrażeń na tury, cooldown w turach,
// mnożnik „obrażeń zwrotnych” (każde kolejne użycie w walce mnoży korzyści i koszty).
const numberIn=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function validateTransformationLevels(levels){
 const fail=()=>{throw Error('invalid_technique_definition');};
 if(!Array.isArray(levels)||levels.length!==5)fail();
 return levels.map(l=>{
  const keys=['costKi','costHpPct','statMultiplier','damagePct','durationMinutes','durationRounds','cooldownRounds','backlashMultiplier'];
  if(!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).length!==keys.length||keys.some(k=>!Object.hasOwn(l,k)))fail();
  if(!Number.isSafeInteger(l.costKi)||l.costKi<0||!numberIn(l.costHpPct,0,95)||!numberIn(l.statMultiplier,1,100)||!numberIn(l.damagePct,0,1000)||!Number.isSafeInteger(l.durationMinutes)||l.durationMinutes<1||l.durationMinutes>1440||!Number.isSafeInteger(l.durationRounds)||l.durationRounds<1||l.durationRounds>21||!Number.isSafeInteger(l.cooldownRounds)||l.cooldownRounds<0||l.cooldownRounds>100||!numberIn(l.backlashMultiplier,1,10))fail();
  return {...l};
 });
}
// Server-only technique catalog and ownership lookup.
export function validateTechniqueDefinition(data,id){
 if(!data||typeof data!=='object'||Array.isArray(data)||data.id!==id||typeof id!=='string'||!/^[a-z0-9][a-z0-9_.:-]{0,127}$/.test(id)||typeof data.name!=='string'||!data.name.trim()||data.name.length>200||!Number.isSafeInteger(data.cost)||data.cost<0||!Number.isFinite(data.baseDamage)||data.baseDamage<0||data.baseDamage>Number.MAX_SAFE_INTEGER)throw Error('invalid_technique_definition');
 const cooldownMs=data.cooldownMs===undefined?20000:data.cooldownMs;
 if(!Number.isSafeInteger(cooldownMs)||cooldownMs<0||cooldownMs>86400000)throw Error('invalid_technique_definition');
 const cooldownRounds=data.cooldownRounds===undefined?undefined:data.cooldownRounds;
 if(cooldownRounds!==undefined&&(!Number.isSafeInteger(cooldownRounds)||cooldownRounds<0||cooldownRounds>100000))throw Error('invalid_technique_definition');
 const upgrades=data.upgrades===undefined?undefined:validateTechniqueUpgrades(data.upgrades);
 // kind: 'active' (domyślnie) albo 'transformation' (pasywna przemiana z wyglądem formId).
 const kind=data.kind===undefined?'active':data.kind;
 if(!['active','transformation'].includes(kind)||(kind==='transformation'?!transformationForms.some(f=>f.id===data.formId):data.formId!==undefined))throw Error('invalid_technique_definition');
 if(data.description!==undefined&&(typeof data.description!=='string'||data.description.length>600))throw Error('invalid_technique_definition');
 const levels=kind==='transformation'?validateTransformationLevels(data.levels):undefined;
 return {id,name:data.name,cost:data.cost,baseDamage:data.baseDamage,cooldownMs,...(data.description===undefined?{}:{description:data.description}),...(kind==='transformation'?{kind,formId:data.formId,levels}:{}),...(cooldownRounds===undefined?{}:{cooldownRounds}),...(upgrades===undefined?{}:{upgrades})};
}
export function activeAtLevel(t){
 if(t.id!=='dzialo_ki')return t;
 const i=t.level-1;
 if(!Number.isInteger(i)||i<0||i>4)throw Error('invalid_technique_definition');
 return {...t,cost:[t.cost,300,500,1000,5000][i],baseDamage:[t.baseDamage,200,500,1000,1500][i],shots:[1,2,3,4,7][i]};
}
// Domyślnie tylko techniki aktywne (walka, układ, ulepszenia); przemiany pobiera się z { transformations: true }.
// all: obie rodzaje (układ walki PvP i ulepszanie). Przemiana dostaje z poziomu postaci koszt i cooldown (cost, cooldownRounds) i bieżące wartości (current).
export async function loadOwnedTechniques(c,characterId,revisionId,{transformations=false,all=false}={}){
 const {rows}=await c.query("SELECT t.technique_id,t.level,d.data FROM character_techniques t LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 AND (t.technique_id<>'dzialo_ki' OR EXISTS (SELECT 1 FROM characters ch WHERE ch.id=t.character_id AND ch.race_id='demon-mrozu')) ORDER BY t.technique_id",[characterId,revisionId]);
 return ownedTechniques(rows,{transformations,all});
}
// Wiersze {technique_id,level,data} → techniki postaci.
export function ownedTechniques(rows,{transformations=false,all=false}={}){
 return rows.map(r=>{
  const t={...validateTechniqueDefinition(r.data,r.technique_id),level:r.level};
  if(t.kind!=='transformation')return activeAtLevel(t);
  const current=t.levels[Math.min(5,Math.max(1,r.level))-1];
  return {...t,cost:current.costKi,cooldownRounds:current.cooldownRounds,current};
 }).filter(t=>all||(t.kind==='transformation')===transformations);
}

export async function unlockQuestTechnique(c,{characterId,revisionId,techniqueId,amount}){
 if(amount!==1||typeof techniqueId!=='string')throw Error('quest_reward_unsupported');
 const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=$2",[revisionId,techniqueId]);
 try{validateTechniqueDefinition(def?.data,techniqueId);}catch{throw Error('quest_reward_unsupported');}
 if(techniqueId==='dzialo_ki'&&!(await c.query("SELECT 1 FROM characters WHERE id=$1 AND race_id='demon-mrozu'",[characterId])).rowCount)return {techniqueId,unlocked:false};
 const result=await c.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,1) ON CONFLICT(character_id,technique_id) DO NOTHING',[characterId,techniqueId]);
 return {techniqueId,unlocked:result.rowCount===1};
}
