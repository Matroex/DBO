import {spiritProgressView,spiritMinute,spiritBonuses,legacySpiritRules,validateSpiritRules} from './spirit.mjs';
import {loadSpiritModifiers,spiritModifiersLoader} from './spirit-modifiers.mjs';
import {addMedalProgress} from './medals.mjs';
import {hasEffect} from './premium-effects.mjs';
export const spiritDurations=Object.freeze([1,5,30,60,120,240,360]);
// Dłużej niż 2 h tylko z ulepszeniem za Zeni.
export const baseSpiritMinutes=120;

// Caller must hold the character row lock and own the transaction.
// All time and modifiers are supplied by trusted server code, never the client.
export async function settleSpiritJob(c,characterId,{cancel=false,onlyExpired=false,loadModifiers=loadSpiritModifiers,random=Math.random}={}){
 const {rows:[job]}=await c.query("SELECT id,revision_id,parameters,LEAST(ends_at,clock_timestamp()) AS cutoff,starts_at,ends_at FROM training_jobs WHERE character_id=$1 AND kind='spirit' AND status='active' AND (NOT $2::boolean OR ends_at<=clock_timestamp()) FOR UPDATE",[characterId,onlyExpired]);
 if(!job)return null;
 const processed=job.parameters.processed??0;
 const duration=(new Date(job.ends_at)-new Date(job.starts_at))/60000;
 if(!spiritDurations.includes(duration)||!Number.isSafeInteger(processed)||processed<0||processed>duration)throw Error('invalid_spirit_job');
 const elapsed=Math.max(processed,Math.min(duration,Math.floor((new Date(job.cutoff)-new Date(job.starts_at))/60000)));
 // Bez nowej minuty, końca i przerwania odczyt niczego nie zapisuje.
 const idle=elapsed===processed&&elapsed<duration&&!cancel;
 if(!idle)await c.query('INSERT INTO character_spirit_progress(character_id) VALUES($1) ON CONFLICT DO NOTHING',[characterId]);
 const {rows:[row]}=await c.query('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1'+(idle?'':' FOR UPDATE'),[characterId]);
 let state={level:row?.level??1,points:Number(row?.points??0),bonuses:spiritBonuses(row?.bonuses)};
 const modifiers=elapsed>processed?await loadModifiers(c,characterId,job.revision_id):undefined;
 const rules=validateSpiritRules(job.parameters.rules??legacySpiritRules);
 const advances=[];
 const {rows:boosts=[]}=elapsed>processed?await c.query("SELECT starts_at,ends_at FROM character_shop_effects WHERE character_id=$1 AND item_id='ulepszenie-duch' AND ends_at>$2",[characterId,job.starts_at]):{};
 for(let i=processed;i<elapsed;i++){
  const at=new Date(job.starts_at).getTime()+(i+1)*60000,premium=boosts.some(b=>new Date(b.starts_at)<=at&&at<new Date(b.ends_at));
  const result=spiritMinute(state,{...modifiers,random,rules,premium});state=result.state;advances.push(...result.advances);
 }
 for(const advance of advances)await c.query('INSERT INTO character_spirit_advancements(character_id,level,bonus_id) VALUES($1,$2,$3)',[characterId,advance.level,advance.bonus]);
 const status=elapsed===duration?'completed':cancel?'cancelled':'active';
 if(elapsed>processed)await addMedalProgress(c,characterId,'train_hours',elapsed-processed);
 if(!idle){
  await c.query('UPDATE character_spirit_progress SET level=$2,points=$3,bonuses=$4 WHERE character_id=$1',[characterId,state.level,state.points,JSON.stringify(state.bonuses)]);
  await c.query('UPDATE training_jobs SET status=$2,parameters=jsonb_set(parameters,\'{processed}\',to_jsonb($3::integer),true) WHERE id=$1',[job.id,status,elapsed]);
 }
 // nextMs: tyle zostało (zegar serwera) do kolejnej minuty sesji; klient nie zależy od zegara gracza.
 const nextMs=status==='active'?new Date(job.starts_at).getTime()+(elapsed+1)*60000-new Date(job.cutoff).getTime():undefined;
 return {id:job.id,starts_at:job.starts_at,ends_at:job.ends_at,state,advances,processed:elapsed,status,nextMs,progress:spiritProgressView(state,rules)};
}

// Rozliczenie składu gildii. Najpierw blokady wszystkich sesji (w kolejności postaci, jak przy rozliczaniu po kolei),
// potem bonusy jednym odczytem: zmiana ekwipunku czeka na tę samą blokadę, więc nie wejdzie pomiędzy.
export async function settleSpiritJobs(c,characterIds,{random=Math.random}={}){
 const {rows:jobs}=await c.query("SELECT character_id FROM training_jobs WHERE character_id=ANY($1::uuid[]) AND kind='spirit' AND status='active' ORDER BY character_id FOR UPDATE",[characterIds]);
 const loadModifiers=await spiritModifiersLoader(c,jobs.map(j=>j.character_id));
 for(const job of jobs)await settleSpiritJob(c,job.character_id,{loadModifiers,random});
}

export class SpiritService{
 constructor(pool,{loadModifiers,random=Math.random}={}){this.pool=pool;this.loadModifiers=loadModifiers;this.random=random;}
 async locked(accountId,characterId,fn){
  if(!accountId)throw Error('unauthorized');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[hero]}=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[characterId,accountId]);
   if(!hero)throw Error('character_missing');
   const result=await fn(c);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async settle(c,characterId,cancel=false){
  return settleSpiritJob(c,characterId,{cancel,loadModifiers:this.loadModifiers,random:this.random});
 }
 async status(accountId,characterId){
  return this.locked(accountId,characterId,async c=>{
   const session=await this.settle(c,characterId);
   const {rows:[row]}=await c.query('SELECT level,points,bonuses FROM character_spirit_progress WHERE character_id=$1',[characterId]);
   const {rows:[gate]}=await c.query("SELECT step_index FROM character_quest_progress WHERE character_id=$1 AND quest_id='forest-roshi'",[characterId]);
   const state={level:row?.level??1,points:Number(row?.points??0),bonuses:spiritBonuses(row?.bonuses)};
   const {rows:[config]}=await c.query("SELECT d.data FROM content_revisions r LEFT JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='spirit' WHERE r.status='published'");
   const progress=session?.status==='active'?session.progress:spiritProgressView(state,config?.data??legacySpiritRules);
   const {rows:[archive]}=await c.query('SELECT entries FROM legacy_test_spirit_history WHERE character_id=$1',[characterId]);
   const {rows:history}=await c.query('SELECT level,bonus_id AS bonus FROM character_spirit_advancements WHERE character_id=$1 ORDER BY level DESC LIMIT 15',[characterId]);
   return {unlocked:(gate?.step_index??0)>=1,state,session,progress,history,legacyHistory:archive?.entries??[]};
  });
 }
 async start(accountId,characterId,minutes){
  if(!spiritDurations.includes(minutes))throw Error('invalid_spirit_duration');
  return this.locked(accountId,characterId,async c=>{
   await this.settle(c,characterId);
   if(minutes>baseSpiritMinutes&&!await hasEffect(c,characterId,'ulepszenie-duch'))throw Error('spirit_duration_locked');
   const {rows:[gate]}=await c.query("SELECT step_index FROM character_quest_progress WHERE character_id=$1 AND quest_id='forest-roshi'",[characterId]);
   if((gate?.step_index??0)<1)throw Error('spirit_locked');
   const {rows:[state]}=await c.query('SELECT level FROM character_spirit_progress WHERE character_id=$1',[characterId]);
   if(state?.level>=36)throw Error('spirit_max_level');
   const busy=await c.query("SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active' UNION ALL SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running' AND encounter_id<>'power-tower:climb'",[characterId]);
   if(busy.rowCount||(await c.query('SELECT settle_travel($1) AS travelling',[characterId])).rows[0]?.travelling)throw Error('spirit_busy');
   const {rows:[config]}=await c.query("SELECT r.id,d.data FROM content_revisions r LEFT JOIN content_definitions d ON d.revision_id=r.id AND d.kind='combat_rules' AND d.definition_id='spirit' WHERE r.status='published'");
   if(!config)throw Error('missing_content');
   const rules=validateSpiritRules(config.data??legacySpiritRules);
   const {rows:[job]}=await c.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) SELECT $1,$3,'spirit',t,t+($2::integer*interval '1 minute'),'active',$4::jsonb FROM (SELECT clock_timestamp() AS t) AS stamp RETURNING id,starts_at,ends_at,status",[characterId,minutes,config.id,JSON.stringify({processed:0,rules})]);
   return job;
  });
 }
 async cancel(accountId,characterId){
  return this.locked(accountId,characterId,async c=>this.settle(c,characterId,true));
 }
}
