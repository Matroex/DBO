import {reconcileExperience,scaledExperience,validateExperienceRules} from '../../dist/domain/progression.js';
import {activeRebirthRules,expFactorPpm,withTree} from '../content/rebirth-rules.mjs';
// Stan postaci i zasady jednym odczytem; bez włączonego odrodzenia liczymy dokładnie jak dawniej.
async function load(client,characterId,revisionId,random){
 const q=await client.query('SELECT level,experience,(SELECT json_build_object(\'count\',count,\'bonuses\',bonuses,\'path\',tree_path,\'nodes\',tree_nodes,\'levels\',tree_levels) FROM character_rebirth WHERE character_id=characters.id) AS rebirth FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!q.rowCount)throw Error('Character missing');
 const config=await client.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id IN ('experience','rebirth')",[revisionId]);
 const data=Object.fromEntries(config.rows.map(r=>[r.definition_id,r.data]));
 if(!data.experience)throw Error('Experience rules missing');
 const rules=validateExperienceRules(data.experience),rebirth=activeRebirthRules(data.rebirth),own=q.rows[0].rebirth;
 const ppm=rebirth&&(level=>expFactorPpm(rebirth,own?.count??0,Number(withTree(own?.bonuses,rebirth.tree,own?.path,own?.nodes,own?.levels).overLevel??0),level));
 return {level:q.rows[0].level,experience:BigInt(q.rows[0].experience),scaled:!!ppm,
  gain:(level,experience,amount)=>ppm?scaledExperience(rules,level,experience,amount,ppm,random):reconcileExperience(rules,level,experience,amount)};
}
// Wiele nagród w jednej transakcji (rozliczenie walki): liczymy w pamięci, zapis przy save().
export async function experienceTracker(client,characterId,revisionId,random=Math.random){
 const state=await load(client,characterId,revisionId,random);
 let {level,experience}=state,dirty=false,last=0n;
 return {
  get level(){return level;},get experience(){return experience.toString();},
  // Ile EXP naprawdę przyznało ostatnie add() (po karze ściany i premiach).
  get last(){return last;},
  add(amount){const next=state.gain(level,experience,BigInt(amount)),up=next.level!==level;last=BigInt(state.scaled?next.accepted:amount);level=next.level;experience=BigInt(next.experience);dirty=true;return up;},
  async save(){if(!dirty)return;await client.query('UPDATE characters SET level=$2,experience=$3,state_version=state_version+1 WHERE id=$1',[characterId,level,experience.toString()]);dirty=false;}
 };
}
// Must run inside caller's transaction; amount is trusted server-calculated XP.
export async function grantExperience(client,characterId,revisionId,amount,random=Math.random){
 const state=await load(client,characterId,revisionId,random);
 const next=state.gain(state.level,state.experience,BigInt(amount));
 await client.query('UPDATE characters SET level=$2,experience=$3,state_version=state_version+1 WHERE id=$1',[characterId,next.level,next.experience.toString()]);
 return {level:next.level,experience:next.experience.toString(),accepted:next.accepted.toString()};
}
