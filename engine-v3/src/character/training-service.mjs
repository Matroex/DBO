import {bootUtilities} from '../inventory/pvp-boots.mjs';
import {effectsAt,loadEffects} from './dragon-shop.mjs';
import {recordHunterProgress} from './hunter-progress.mjs';
import {recordQuestTraining} from '../content/quest-service.mjs';
import {travelling} from './travel.mjs';
import {hasEffect} from './premium-effects.mjs';
import {loadSmithRules} from '../inventory/smith-experience.mjs';
import {trainingReward,trainingAttributes,trainingHours,baseTrainingHours,legacyTrainingRules,validateTrainingRules} from './training.mjs';
// Najdłuższy trening postaci: 6 h, a z ulepszeniem za Zeni 12 h.
export const trainingHoursLimit=async(c,id)=>await hasEffect(c,id,'ulepszenie-trening')?12:baseTrainingHours;
import {settleSpiritJob} from './spirit-session.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {smithProfessionProgress} from '../../dist/domain/smith-profession.js';
import {characterBonus} from '../../dist/domain/equipment-bonuses.js';
import {addMedalProgress} from './medals.mjs';
import {collectOrbProgress} from '../inventory/ki-orb.mjs';

// [L40] Ile ms (zegar bazy) do pierwszej zmiany nagrody, która przyjdzie sama: koniec dnia w Polsce (premie kwatery, seria),
// początek lub koniec efektu i premium gildii, koniec przemiany.
const validForSql=`SELECT FLOOR(EXTRACT(EPOCH FROM LEAST(
 (date_trunc('day',clock_timestamp() AT TIME ZONE 'Europe/Warsaw')+interval '1 day') AT TIME ZONE 'Europe/Warsaw',
 (SELECT min(t) FROM character_shop_effects e,unnest(ARRAY[e.starts_at,e.ends_at]) t WHERE e.character_id=$1 AND t>clock_timestamp()),
 (SELECT min(t) FROM guild_members m JOIN guilds g ON g.id=m.guild_id,unnest(ARRAY[g.premium_from,g.premium_until]) t WHERE m.character_id=$1 AND t>clock_timestamp()),
 (SELECT active_until FROM character_transformation_state WHERE character_id=$1 AND active_until>clock_timestamp())
)-clock_timestamp())*1000)::float8 AS ms`;
// at: chwila startu treningu (drugi z kolejki rusza w przeszłości); null = teraz.
export async function loadTrainingModifiers(c,id,revision,at=null){
 const snapshot=await loadPlayerSnapshot(c,id,revision,{at});
 const boots=await bootUtilities(c,id,revision);
 const {rows:[smith]}=await c.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[id]);
 const profession=smithProfessionProgress(Number(smith?.experience??0),await loadSmithRules(c,revision));
 const stats=Object.fromEntries((await c.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1',[id])).rows.map(r=>[r.stat_id,Number(r.value)]));
 const gear=key=>characterBonus([stats],snapshot.equipment,[key]);
 // Bonusy kwatery: włączone dziś (wszędzie) i Żołnierze (tylko dla treningu rozpoczętego w kwaterze).
 const {rows:[here]=[]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[id]);
 const hq=snapshot.guild.hq??{},hqPct=(hq.trainingPct??0)+(here?.map_id==='kwatera'?hq.soldiersPct??0:0);
 return {orbAttribute:snapshot.orbAttribute,skillBase:snapshot.skills.trainingBase+hqPct+(snapshot.formPool?.trainingBasePct??0),skillResult:snapshot.skills.trainingResult+effectsAt(await loadEffects(c,id),Date.now()).training+(snapshot.formPool?.trainingResultPct??0),smithBase:profession.trainingBaseBonus,smithResult:profession.trainingResultBonus,spirit:snapshot.spirit.training,guild:snapshot.guild.training,gearBase:gear('trainingBaseBonusPercent')+(boots.base??0)+Number(snapshot.rebirth?.trainings??0),bootResult:boots.result??0,chipBase:gear('chipTrainingBasePct'),gearResult:gear('trainingResultPct'),flatBase:stats.wishTrainingBase??0,kiTrainingPct:Number(snapshot.rebirth?.kiTraining??0),enduranceTrainingPct:Number(snapshot.rebirth?.endTraining??0),strengthTrainingPct:Number(snapshot.rebirth?.strTraining??0),speedTrainingPct:Number(snapshot.rebirth?.spdTraining??0),intTrainingPct:Number(snapshot.rebirth?.intTraining??0)};
}
export class TrainingService{
 constructor(pool,{loadModifiers=loadTrainingModifiers}={}){this.pool=pool;this.loadModifiers=loadModifiers;}
 async locked(accountId,id,fn){
  if(!accountId)throw Error('unauthorized');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const {rows:[hero]}=await c.query('SELECT id,level FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId]);
   if(!hero)throw Error('character_missing');
   const result=await fn(c,hero);await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async preview(accountId,id,attribute,hours){
  if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours))throw Error('invalid_training');
  return this.locked(accountId,id,async(c,hero)=>{
   if(hours>await trainingHoursLimit(c,id))throw Error('training_hours_limit');
   const spirit=await settleSpiritJob(c,id);
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const {rows:[config]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='training'",[revision.id]);
   const rules=validateTrainingRules(config?.data??legacyTrainingRules);
   // Przed odczytem bonusów: efekt wygasający w trakcie liczenia skraca ważność, a nie ją gubi. Medytacja zmienia bonusy co minutę.
   const {rows:[expiry]}=await c.query(validForSql,[id]);
   const validForMs=Math.max(0,Math.min(expiry.ms,spirit?.nextMs??Infinity));
   return {attribute,hours,level:hero.level,reward:trainingReward(attribute,hours,hero.level,await this.loadModifiers(c,id,revision.id),rules),revisionId:revision.id,validForMs};
  });
 }
 // Reguły i nagroda są ustalane w chwili startu; startsAt podaje kolejka drugiego treningu.
 async insertJob(c,id,level,attribute,hours,startsAt=null){
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  const {rows:[trainingConfig]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='training'",[revision.id]);
  const rules=trainingConfig?validateTrainingRules(trainingConfig.data):legacyTrainingRules;
  const reward=trainingReward(attribute,hours,level,await this.loadModifiers(c,id,revision.id,startsAt),rules);
  const params=JSON.stringify({attribute,hours,reward,levelAtStart:level});
  const {rows:[job]}=await c.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) SELECT $1,$2,'attribute',t,t+($3::integer*interval '1 hour'),'active',$4::jsonb FROM (SELECT COALESCE($5::timestamptz,clock_timestamp()) AS t) AS stamp RETURNING *",[id,revision.id,hours,params,startsAt]);
  return job;
 }
 // Zaplanowany drugi trening: po końcu pierwszego wynik dodaje się sam, a drugi rusza od chwili jego końca.
 async settleQueue(c,id,level){
  const {rows:[next]=[]}=await c.query('SELECT attribute,hours FROM training_queue WHERE character_id=$1',[id]);
  if(!next)return;
  const {rows:[job]}=await c.query("SELECT *,ends_at<=clock_timestamp() AS ready FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active' FOR UPDATE",[id]);
  if(job&&!job.ready)return;
  await c.query('DELETE FROM training_queue WHERE character_id=$1',[id]);
  if(!job)return;
  await this.complete(c,id,job);
  await this.insertJob(c,id,level,next.attribute,next.hours,job.ends_at);
 }
 async complete(c,id,job){
  const {attribute}=job.parameters;
  // Wsparcie kolegów z gildii dolicza procent do wyniku treningu.
  const {rows:[support]=[]}=await c.query('SELECT COALESCE(sum(pct),0)::float AS pct FROM training_supports WHERE job_id=$1',[job.id]);
  const reward=job.parameters.reward+Math.floor(job.parameters.reward*(support?.pct??0)/100);
  if(!trainingAttributes.includes(attribute)||!Number.isSafeInteger(reward)||reward<1)throw Error('invalid_training_job');
  const updated=await c.query('UPDATE character_stats SET value=value+$3 WHERE character_id=$1 AND stat_id=$2',[id,attribute,reward]);
  if(updated.rowCount!==1)throw Error('training_stat_missing');
  const hours=Math.round((job.ends_at-job.starts_at)/3600000);
  await recordHunterProgress(c,{characterId:id,type:'training',amount:hours});
  await addMedalProgress(c,id,'train_hours',hours*60);
  await recordQuestTraining(c,{characterId:id,hours});
  await collectOrbProgress(c,id,{train:hours});
  return (await c.query("UPDATE training_jobs SET status='completed' WHERE id=$1 RETURNING *",[job.id])).rows[0];
 }
 async start(accountId,id,attribute,hours){
  if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours))throw Error('invalid_training');
  return this.locked(accountId,id,async(c,hero)=>{
   if(hours>await trainingHoursLimit(c,id))throw Error('training_hours_limit');
   await this.settleQueue(c,id,hero.level);
   await settleSpiritJob(c,id,{onlyExpired:true});
   const {rows:[running]=[]}=await c.query("SELECT * FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active'",[id]);
   if(running&&await hasEffect(c,id,'ulepszenie-kolejka')){
    const queued=await c.query('INSERT INTO training_queue(character_id,attribute,hours) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,attribute,hours]);
    if(!queued.rowCount)throw Error('training_busy');
    return {...running,queued:{attribute,hours}};
   }
   const busy=await c.query("SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active' UNION ALL SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running' AND encounter_id<>'power-tower:climb'",[id]);
   if(busy.rowCount||await travelling(c,id))throw Error('training_busy');
   return this.insertJob(c,id,hero.level,attribute,hours);
  });
 }
 async status(accountId,id){
  return this.locked(accountId,id,async(c,hero)=>{
   await this.settleQueue(c,id,hero.level);
   const {rows:[job]}=await c.query("SELECT *,ends_at<=clock_timestamp() AS ready,(SELECT COALESCE(sum(pct),0)::float FROM training_supports s WHERE s.job_id=training_jobs.id) AS support_pct FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active'",[id]);
   if(!job)return null;
   const {rows:[queued]=[]}=await c.query('SELECT attribute,hours FROM training_queue WHERE character_id=$1',[id]);
   return queued?{...job,queued}:job;
  });
 }
 async unqueue(accountId,id){
  return this.locked(accountId,id,async(c,hero)=>{
   await c.query('DELETE FROM training_queue WHERE character_id=$1',[id]);
   return (await c.query("SELECT * FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active'",[id])).rows[0]??null;
  });
 }
 async finish(accountId,id,jobId,{cancel=false}={}){
  return this.locked(accountId,id,async(c,hero)=>{
   await this.settleQueue(c,id,hero.level);
   const {rows:[job]}=await c.query("SELECT *,ends_at<=clock_timestamp() AS ready FROM training_jobs WHERE id=$1 AND character_id=$2 AND kind='attribute' FOR UPDATE",[jobId,id]);
   if(!job)throw Error('training_missing');
   if(job.status!=='active')return job;
   if(cancel&&job.ready)throw Error('training_ready');
   if(!cancel&&!job.ready)throw Error('training_not_ready');
   if(!cancel)return this.complete(c,id,job);
   await c.query('DELETE FROM training_queue WHERE character_id=$1',[id]);
   return (await c.query("UPDATE training_jobs SET status='cancelled' WHERE id=$1 RETURNING *",[jobId])).rows[0];
  });
 }
}
