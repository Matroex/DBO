import {auditPersistedItems,auditPersistedIdentities,auditPendingTournamentRewards,auditActiveBattleCatalogs,auditPendingQuestRewards} from './studio-runtime-compatibility.mjs';
import {createHash} from 'node:crypto';
import {auditStudioContent} from './studio-audit.mjs';
// JSON object property order is not a content change. Array order remains significant.
const canonical=value=>value instanceof Date?value.toJSON():Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const hash=rows=>createHash('sha256').update(JSON.stringify(canonical(rows))).digest('hex');
// Map catalog order is incidental; preserve ordering within each map definition.
const fingerprint=(revisionId,rows,maps)=>hash([revisionId,rows,[...maps].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)]);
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
  const items=await auditPersistedItems(this.pool,revisionId),identities=await auditPersistedIdentities(this.pool,revisionId);
  const rewards=await auditPendingTournamentRewards(this.pool,revisionId);
  const battles=await auditActiveBattleCatalogs(this.pool,revisionId);
  const quests=await auditPendingQuestRewards(this.pool,revisionId);
  return {...report,ok:report.ok&&items.ok&&identities.ok&&rewards.ok&&battles.ok&&quests.ok,runtimeIssues:[...items.issues,...identities.issues,...rewards.issues,...battles.issues,...quests.issues],fingerprint:fingerprint(revisionId,rows,maps)};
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
   const rows=await readDefinitions(c,revisionId),maps=await loadMaps(c);
   if(fingerprint(revisionId,rows,maps)!==expectedFingerprint)throw Error('content_review_conflict');
   const report=auditStudioContent(rows,maps);
   if(!report.ok)throw Error('content_audit_failed');
   const compatibility=await auditPersistedItems(c,revisionId);
   if(!compatibility.ok)throw Error('content_runtime_conflict');
   const identities=await auditPersistedIdentities(c,revisionId);
   if(!identities.ok)throw Error('content_runtime_conflict');
   if(!(await auditPendingTournamentRewards(c,revisionId)).ok)throw Error('content_runtime_conflict');
   if(!(await auditActiveBattleCatalogs(c,revisionId)).ok)throw Error('content_runtime_conflict');
   if(!(await auditPendingQuestRewards(c,revisionId)).ok)throw Error('content_runtime_conflict');
   await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[base.id]);
   await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[target.id]);
   await c.query('INSERT INTO content_studio_publication_log(previous_revision_id,revision_id,actor_account_id,action) VALUES($1,$2,$3,$4)',[base.id,target.id,actorAccountId,restore?'restore':'publish']);
   await c.query('COMMIT');return {revisionId:target.id,previousRevisionId:base.id};
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
}
