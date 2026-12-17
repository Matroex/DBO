import {validateTechniqueUpgrades} from './technique-upgrade-rules.mjs';
import {transformationForms} from './transformations.mjs';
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
 return {id,name:data.name,cost:data.cost,baseDamage:data.baseDamage,cooldownMs,...(kind==='transformation'?{kind,formId:data.formId}:{}),...(cooldownRounds===undefined?{}:{cooldownRounds}),...(upgrades===undefined?{}:{upgrades})};
}
// Domyślnie tylko techniki aktywne (walka, układ, ulepszenia); przemiany pobiera się z { transformations: true }.
export async function loadOwnedTechniques(c,characterId,revisionId,{transformations=false}={}){
 const {rows}=await c.query("SELECT t.technique_id,t.level,d.data FROM character_techniques t LEFT JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 ORDER BY t.technique_id",[characterId,revisionId]);
 return rows.map(r=>({...validateTechniqueDefinition(r.data,r.technique_id),level:r.level})).filter(t=>(t.kind==='transformation')===transformations);
}

export async function unlockQuestTechnique(c,{characterId,revisionId,techniqueId,amount}){
 if(amount!==1||typeof techniqueId!=='string')throw Error('quest_reward_unsupported');
 const {rows:[def]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=$2",[revisionId,techniqueId]);
 try{validateTechniqueDefinition(def?.data,techniqueId);}catch{throw Error('quest_reward_unsupported');}
 const result=await c.query('INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,$2,1) ON CONFLICT(character_id,technique_id) DO NOTHING',[characterId,techniqueId]);
 return {techniqueId,unlocked:result.rowCount===1};
}
