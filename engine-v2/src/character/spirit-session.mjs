import {spiritMinute,spiritBonuses} from './spirit.mjs';
export const spiritDurations=Object.freeze([1,5,30,60,120]);

// Caller must hold the character row lock and own the transaction.
// All time and modifiers are supplied by trusted server code, never the client.
export async function settleSpiritJob(c,characterId,{cancel=false,modifiers={},random=Math.random}={}){
 const {rows:[job]}=await c.query("SELECT id,parameters,LEAST(ends_at,clock_timestamp()) AS cutoff,starts_at,ends_at FROM training_jobs WHERE character_id=$1 AND kind='spirit' AND status='active' FOR UPDATE",[characterId]);
 if(!job)return null;
 const processed=job.parameters.processed??0;
 const duration=(new Date(job.ends_at)-new Date(job.starts_at))/60000;
 if(!spiritDurations.includes(duration)||!Number.isSafeInteger(processed)||processed<0||processed>duration)throw Error('invalid_spirit_job');
 const elapsed=Math.max(processed,Math.min(duration,Math.floor((new Date(job.cutoff)-new Date(job.starts_at))/60000)));
 await c.query('INSERT INTO character_spirit_progress(character_id) VALUES($1) ON CONFLICT DO NOTHING',[characterId]);
 const {rows:[row]}=await c.query('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1 FOR UPDATE',[characterId]);
 let state={level:row.level,points:Number(row.points),bonuses:spiritBonuses(row.bonuses)};
 const advances=[];
 for(let i=processed;i<elapsed;i++){
  const result=spiritMinute(state,{...modifiers,random});state=result.state;advances.push(...result.advances);
 }
 const status=elapsed===duration?'completed':cancel?'cancelled':'active';
 await c.query('UPDATE character_spirit_progress SET level=$2,points=$3,bonuses=$4 WHERE character_id=$1',[characterId,state.level,state.points,JSON.stringify(state.bonuses)]);
 await c.query('UPDATE training_jobs SET status=$2,parameters=jsonb_set(parameters,\'{processed}\',to_jsonb($3::integer),true) WHERE id=$1',[job.id,status,elapsed]);
 return {state,advances,processed:elapsed,status};
}
