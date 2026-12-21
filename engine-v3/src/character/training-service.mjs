import {bootUtilities} from '../inventory/pvp-boots.mjs';
import {effectsAt,loadEffects} from './dragon-shop.mjs';
import {recordHunterProgress} from './hunter-progress.mjs';
import {recordQuestTraining} from '../content/quest-service.mjs';
import {travelling} from './travel.mjs';
import {loadSmithRules} from '../inventory/smith-experience.mjs';
import {trainingReward,trainingAttributes,trainingHours,baseTrainingHours,legacyTrainingRules,validateTrainingRules} from './training.mjs';
// Najdłuższy trening postaci. Na razie stała (6 h); ulepszenie za Zeni podniesie ją do 12 h i wejdzie tu.
export const trainingHoursLimit=async()=>baseTrainingHours;
import {settleSpiritJob} from './spirit-session.mjs';
import {loadPlayerSnapshot} from '../battle/player-snapshot.mjs';
import {smithProfessionProgress} from '../../dist/domain/smith-profession.js';
import {characterBonus} from '../../dist/domain/equipment-bonuses.js';
import {addMedalProgress} from './medals.mjs';
import {collectOrbProgress} from '../inventory/ki-orb.mjs';

export async function loadTrainingModifiers(c,id,revision){
 const snapshot=await loadPlayerSnapshot(c,id,revision);
 const boots=await bootUtilities(c,id,revision);
 const {rows:[smith]}=await c.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[id]);
 const profession=smithProfessionProgress(Number(smith?.experience??0),await loadSmithRules(c,revision));
 const stats=Object.fromEntries((await c.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1',[id])).rows.map(r=>[r.stat_id,Number(r.value)]));
 const gear=key=>characterBonus([stats],snapshot.equipment,[key]);
 // Bonusy kwatery: włączone dziś (wszędzie) i Żołnierze (tylko dla treningu rozpoczętego w kwaterze).
 const {rows:[here]=[]}=await c.query('SELECT map_id FROM character_world_location WHERE character_id=$1',[id]);
 const hq=snapshot.guild.hq??{},hqPct=(hq.trainingPct??0)+(here?.map_id==='kwatera'?hq.soldiersPct??0:0);
 return {orbAttribute:snapshot.orbAttribute,skillBase:snapshot.skills.trainingBase+hqPct,skillResult:snapshot.skills.trainingResult+effectsAt(await loadEffects(c,id),Date.now()).training,smithBase:profession.trainingBaseBonus,smithResult:profession.trainingResultBonus,spirit:snapshot.spirit.training,guild:snapshot.guild.training,gearBase:gear('trainingBaseBonusPercent')+(boots.base??0),bootResult:boots.result??0,chipBase:gear('chipTrainingBasePct'),gearResult:gear('trainingResultPct'),flatBase:stats.wishTrainingBase??0};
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
   await settleSpiritJob(c,id);
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const {rows:[config]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='training'",[revision.id]);
   const rules=validateTrainingRules(config?.data??legacyTrainingRules);
   return {attribute,hours,level:hero.level,reward:trainingReward(attribute,hours,hero.level,await this.loadModifiers(c,id,revision.id),rules),revisionId:revision.id};
  });
 }
 async start(accountId,id,attribute,hours){
  if(!trainingAttributes.includes(attribute)||!trainingHours.includes(hours))throw Error('invalid_training');
  return this.locked(accountId,id,async(c,hero)=>{
   if(hours>await trainingHoursLimit(c,id))throw Error('training_hours_limit');
   await settleSpiritJob(c,id,{onlyExpired:true});
   const busy=await c.query("SELECT 1 FROM training_jobs WHERE character_id=$1 AND status='active' UNION ALL SELECT 1 FROM active_world_battles WHERE character_id=$1 AND status='running'",[id]);
   if(busy.rowCount||await travelling(c,id))throw Error('training_busy');
   const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
   if(!revision)throw Error('missing_content');
   const {rows:[trainingConfig]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='training'",[revision.id]);
   const rules=trainingConfig?validateTrainingRules(trainingConfig.data):legacyTrainingRules;
   const reward=trainingReward(attribute,hours,hero.level,await this.loadModifiers(c,id,revision.id),rules);
   const params=JSON.stringify({attribute,hours,reward,levelAtStart:hero.level});
   const {rows:[job]}=await c.query("INSERT INTO training_jobs(character_id,revision_id,kind,starts_at,ends_at,status,parameters) SELECT $1,$2,'attribute',t,t+($3::integer*interval '1 hour'),'active',$4::jsonb FROM (SELECT clock_timestamp() AS t) AS stamp RETURNING *",[id,revision.id,hours,params]);
   return job;
  });
 }
 async status(accountId,id){
  return this.locked(accountId,id,async c=>(await c.query("SELECT *,ends_at<=clock_timestamp() AS ready,(SELECT COALESCE(sum(pct),0)::float FROM training_supports s WHERE s.job_id=training_jobs.id) AS support_pct FROM training_jobs WHERE character_id=$1 AND kind='attribute' AND status='active'",[id])).rows[0]??null);
 }
 async finish(accountId,id,jobId,{cancel=false}={}){
  return this.locked(accountId,id,async c=>{
   const {rows:[job]}=await c.query("SELECT *,ends_at<=clock_timestamp() AS ready FROM training_jobs WHERE id=$1 AND character_id=$2 AND kind='attribute' FOR UPDATE",[jobId,id]);
   if(!job)throw Error('training_missing');
   if(job.status!=='active')return job;
   if(cancel&&job.ready)throw Error('training_ready');
   if(!cancel&&!job.ready)throw Error('training_not_ready');
   if(!cancel){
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
   }
   return (await c.query('UPDATE training_jobs SET status=$2 WHERE id=$1 RETURNING *',[jobId,cancel?'cancelled':'completed'])).rows[0];
  });
 }
}
