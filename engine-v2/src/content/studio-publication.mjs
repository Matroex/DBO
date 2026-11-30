import {readPendingPickupPromises,reviewPendingPickupContent} from './pending-pickup-promises.mjs';
import {auditPendingQuestObjectives} from './studio-quest-objectives.mjs';
import {auditCustomAssetReferences} from './custom-assets.mjs';
import {reviewStoryProgression} from '../battle/world-story-review.mjs';
import {auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards,auditPendingDailyRewards,auditPendingCraftRewards} from './studio-runtime-compatibility.mjs';
import {createHash} from 'node:crypto';
import {auditStudioContent} from './studio-audit.mjs';
// JSON object property order is not a content change. Array order remains significant.
const canonical=value=>value instanceof Date?value.toJSON():Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const hash=rows=>createHash('sha256').update(JSON.stringify(canonical(rows))).digest('hex');
// Map catalog order is incidental; preserve ordering within each map definition.
const fingerprint=(revisionId,rows,maps)=>hash([revisionId,rows,[...maps].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)]);
const runtimeAudits=[auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards,auditPendingDailyRewards,auditPendingCraftRewards];
async function auditRuntime(c,id,definitions,maps){
 const issues=[];
 for(const audit of runtimeAudits)issues.push(...(await audit(c,id)).issues);
 issues.push(...(await auditPendingQuestObjectives(c,id,definitions)).issues);
 issues.push(...reviewPendingPickupContent(await readPendingPickupPromises(c),definitions,maps).issues);
 return {ok:issues.length===0,issues};
}
const readDefinitions=async(c,id)=>(await c.query('SELECT kind,definition_id AS id,data FROM content_definitions WHERE revision_id=$1 ORDER BY kind,definition_id',[id])).rows;
// Only for the disposable lab. Never connect this to production before runtime compatibility review.
export class StudioPublication{
 constructor(pool){this.pool=pool;}
 async history(){
  return (await this.pool.query("SELECT id,revision,status,parent_revision_id,published_at FROM content_revisions WHERE status IN ('published','archived') ORDER BY revision DESC LIMIT 100")).rows;
 }
 async review(revisionId,loadMaps){
  const {rows:[revision]}=await this.pool.query('SELECT id FROM content_revisions WHERE id=$1',[revisionId]);
  if(!revision)throw Error('content_revision_missing');
  const rows=await readDefinitions(this.pool,revisionId),maps=await loadMaps();
  const report=auditStudioContent(rows,maps);
  const artIssues=await auditCustomAssetReferences(this.pool,rows.map(r=>r.data));report.issues.push(...artIssues);report.ok=report.ok&&!artIssues.length;
  const runtime=await auditRuntime(this.pool,revisionId,rows,maps);
  const story=reviewStoryProgression(maps,rows);
  return {...report,story,ok:report.ok&&runtime.ok,runtimeIssues:runtime.issues,fingerprint:fingerprint(revisionId,rows,maps)};
 }
 async activate({revisionId,expectedPublishedId,expectedFingerprint,actorAccountId,loadMaps,restore=false}){
  if(!actorAccountId)throw Error('content_actor_required');
  if(typeof expectedFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(expectedFingerprint))throw Error('content_review_conflict');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SELECT pg_advisory_xact_lock(21472040)');
   await c.query('SELECT pg_advisory_xact_lock(21472038)');
   const {rows:[base]}=await c.query("SELECT id FROM content_revisions WHERE status='published' FOR UPDATE");
   if(!base||base.id!==expectedPublishedId||revisionId===base.id)throw Error('content_revision_conflict');
   const {rows:[target]}=await c.query('SELECT id,status,parent_revision_id FROM content_revisions WHERE id=$1 FOR UPDATE',[revisionId]);
   if(!target)throw Error('content_revision_missing');
   if(target.status!==(restore?'archived':'draft'))throw Error('content_revision_conflict');
   if(!restore&&target.parent_revision_id!==base.id)throw Error('content_revision_conflict');
   // In the disposable lab, refuse publication while any audited gameplay table
   // is being modified. NOWAIT avoids deadlocks with character-first transactions.
   await c.query("LOCK TABLE active_world_battles, daily_activity_day_rules, character_daily_activities, character_mail, character_map_pickup_claims, character_quest_progress, character_techniques, characters, craft_attempts, inventory_items, market_offers, tournaments IN SHARE MODE NOWAIT");
   const rows=await readDefinitions(c,revisionId),maps=await loadMaps(c);
   if(fingerprint(revisionId,rows,maps)!==expectedFingerprint)throw Error('content_review_conflict');
   const report=auditStudioContent(rows,maps);
   if(!report.ok||(await auditCustomAssetReferences(c,rows.map(r=>r.data))).length)throw Error('content_audit_failed');
   if(!(await auditRuntime(c,revisionId,rows,maps)).ok)throw Error('content_runtime_conflict');
   await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[base.id]);
   await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[target.id]);
   await c.query('INSERT INTO content_studio_publication_log(previous_revision_id,revision_id,actor_account_id,action) VALUES($1,$2,$3,$4)',[base.id,target.id,actorAccountId,restore?'restore':'publish']);
   await c.query('COMMIT');return {revisionId:target.id,previousRevisionId:base.id};
  }catch(e){await c.query('ROLLBACK');if(e.code==='55P03')throw Error('content_runtime_busy');throw e;}finally{c.release();}
 }
}
