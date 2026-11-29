import {validateCombatLayout,resolveCombatLayout} from '../src/battle/combat-layout.mjs';
import {validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
export const progressKeys={skills:'dboidle_skills_v1_',smith:'dboidle_smith_exp_v1_',techniques:'dboidle_techniques_v1_',unlocks:'dboidle_technique_quest_unlock_v1_',layout:'dboidle_combat_layout_v1_'};
const req={medytacja:[],trening:['medytacja'],ogluszenie:['medytacja'],kowalstwo:['medytacja'],mistrz:['trening','ki'],ki:['trening','ogluszenie','kowalstwo'],kowalstwo2:['kowalstwo','ki'],postawa:['ki'],bron:['postawa'],uderzenie:['postawa'],wszystko:['postawa'],pogromca:['wszystko'],krwawe:['pogromca']};
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function read(save,key){
 if(!Object.hasOwn(save,key))return {};
 if(typeof save[key]!=='string')throw Error('legacy_progress_invalid');
 const value=JSON.parse(save[key]);
 if(!record(value))throw Error('legacy_progress_invalid');
 return value;
}
export function legacyProgress(save,level,definitions){
 const skills=read(save,progressKeys.skills);
 if(Object.entries(skills).some(([id,rank])=>!Object.hasOwn(req,id)||!Number.isInteger(rank)||rank<0||rank>10))throw Error('legacy_skills_invalid');
 if(Object.values(skills).reduce((a,b)=>a+b,0)>Math.floor(level/5)||Object.entries(skills).some(([id,rank])=>rank>0&&req[id].some(k=>!(skills[k]>=1))))throw Error('legacy_skills_invalid');
 const raw=save[progressKeys.smith]??'0';
 if(typeof raw!=='string'||!/^\d{1,4}$/.test(raw)||Number(raw)>4350)throw Error('legacy_smith_invalid');
 const smith=Number(raw);
 const unlocks=read(save,progressKeys.unlocks),ranks=read(save,progressKeys.techniques);
 const catalog=new Map(definitions.filter(d=>d.kind==='technique').map(d=>[d.id,d.data]));
 if(Object.entries(unlocks).some(([id,flag])=>typeof flag!=='boolean'||!catalog.has(id))||Object.entries(ranks).some(([id,rank])=>unlocks[id]!==true||!Number.isInteger(rank)||rank<1||rank>5))throw Error('legacy_techniques_invalid');
 const techniques=Object.entries(unlocks).filter(([,flag])=>flag).map(([id])=>({...validateTechniqueDefinition(catalog.get(id),id),level:ranks[id]??1}));
 const layout=read(save,progressKeys.layout);
 const layouts=Object.entries(layout).map(([mode,moves])=>{
  if(!['story','pvp'].includes(mode))throw Error('legacy_layout_invalid');
  const normalized=validateCombatLayout(moves);
  resolveCombatLayout(normalized,skills,techniques);
  return {mode,moves:normalized};
 });
 return {skills,smith,techniques,layouts};
}
