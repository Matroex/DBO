import {WorldEditorRepository} from './world-editor-repository.mjs';
import {readActiveWorldPublication,readActiveWorldPublicationHead} from './world-published-catalog.mjs';
import {reviewWorldGeometry} from './world-geometry-review.mjs';
import {randomUUID} from 'node:crypto';
import {auditWorldDependencies} from './world-publication-audit.mjs';
// Staging: publish a candidate, then atomically activate after geometry approval.
export class WorldEditorPublication {
 constructor(pool){this.pool=pool;}
 async current(){
  const {rows:[row]}=await this.pool.query('SELECT p.*,r.snapshot FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id WHERE h.singleton=true');
  return row??null;
 }
 async active(){return readActiveWorldPublication(this.pool);}
 // Same identyfikatory kandydata i żywego świata, bez snapshotów.
 async status(){
  const {rows:[current]}=await this.pool.query('SELECT p.id,p.revision_id FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id WHERE h.singleton=true');
  return {current:current??null,active:await readActiveWorldPublicationHead(this.pool)};
 }
 async reviewDraft(revisionId){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   const {rows:[row]}=await c.query('SELECT r.snapshot FROM world_editor_head h JOIN world_editor_revisions r ON r.id=h.revision_id WHERE h.singleton=true AND r.id=$1',[revisionId]);
   if(!row)throw Error('editor_revision_conflict');
   const report=await auditWorldDependencies(c,row.snapshot,{checkConnectivity:true});
   await c.query('COMMIT');return {revisionId,...report};
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async review(publicationId){
  const {rows:[row]}=await this.pool.query('SELECT p.id,r.snapshot FROM world_editor_publications p JOIN world_editor_revisions r ON r.id=p.revision_id JOIN world_editor_publication_head h ON h.publication_id=p.id WHERE p.id=$1',[publicationId]);
  if(!row)throw Error('editor_publication_conflict');
  const report=await auditWorldDependencies(this.pool,row.snapshot,{checkConnectivity:true});
  return {publicationId,...report};
 }
 async approveGeometry(options){
  if(!options.actorAccountId)throw Error('editor_actor_required');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const result=await this.approveInTransaction(c,options);
   await c.query('COMMIT');return result;
  }catch(e){await c.query('ROLLBACK');if(e.code==='55P03')throw Error('editor_runtime_busy');throw e;}finally{c.release();}
 }
 // Trzeci argument jest poza `options`, żeby żądanie HTTP nie mogło podać własnego wyniku przeglądu.
 // `geometry` to reviewWorldGeometry tej samej rewizji świata, policzony przed blokadami tabel.
 async approveInTransaction(c,{publicationId,actorAccountId},{geometry}=/** @type {{geometry?:ReturnType<typeof reviewWorldGeometry>}} */({})){
   if(!actorAccountId)throw Error('editor_actor_required');
   await c.query('SELECT pg_advisory_xact_lock(21472038)');
   const {rows:[row]}=await c.query('SELECT p.id,r.snapshot FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id WHERE h.singleton=true AND p.id=$1',[publicationId]);
   if(!row)throw Error('editor_publication_conflict');
   const {rows:[existing]}=await c.query('SELECT approved_map_ids FROM world_geometry_approvals WHERE publication_id=$1',[publicationId]);
   const review=geometry??reviewWorldGeometry(row.snapshot);
   if(existing){return {publicationId,approvedMapIds:existing.approved_map_ids,review,replayed:true};}
   // Players may have moved after candidate publication. Recheck at activation, not just staging.
   await c.query('LOCK TABLE character_map_pickup_claims, character_quest_progress, character_world_location IN SHARE MODE NOWAIT');
   const approvedMapIds=review.maps.filter(m=>m.ok).map(m=>m.mapId);
   if(!approvedMapIds.length)throw Error('geometry_review_failed');
   const active=await readActiveWorldPublication(c);
   const compatibility=await auditWorldDependencies(c,row.snapshot,{geometry:review,approvedMapIds,previouslyApprovedMapIds:active?.approved_map_ids??[]});
   if(compatibility.issues.some(i=>i.code.startsWith('occupied_')))throw Error('editor_occupied_map_conflict');
   if(compatibility.publicationBlocked)throw Error('editor_required_world_conflict');
   await c.query('INSERT INTO world_geometry_approvals(publication_id,actor_account_id,approved_map_ids) VALUES($1,$2,$3) ON CONFLICT(publication_id) DO NOTHING',[publicationId,actorAccountId,approvedMapIds]);
   return {publicationId,approvedMapIds,review,replayed:false};
 }
 // Caller owns the transaction. Keep all validation and locking identical for CLI and editor.
 async publishInTransaction(c,{revisionId,expectedPublicationId=null,actorAccountId},{geometry}=/** @type {{geometry?:ReturnType<typeof reviewWorldGeometry>}} */({})){
  if(!actorAccountId)throw Error('editor_actor_required');
  await c.query('SELECT pg_advisory_xact_lock(21472038)');
  const {rows:[draft]}=await c.query('SELECT revision_id FROM world_editor_head WHERE singleton=true FOR UPDATE');
  if(draft?.revision_id!==revisionId)throw Error('editor_revision_conflict');
  const {rows:[head]}=await c.query('SELECT publication_id FROM world_editor_publication_head WHERE singleton=true FOR UPDATE');
  if((head?.publication_id??null)!==expectedPublicationId)throw Error('editor_publication_conflict');
  await c.query('LOCK TABLE character_map_pickup_claims, character_quest_progress, character_world_location IN SHARE MODE NOWAIT');
  const {rows:[candidate]}=await c.query('SELECT snapshot FROM world_editor_revisions WHERE id=$1',[revisionId]);
  if(!candidate)throw Error('editor_revision_conflict');
  const compatibility=await auditWorldDependencies(c,candidate.snapshot,{geometry});
  if(compatibility.issues.some(i=>i.code.startsWith('occupied_')))throw Error('editor_occupied_map_conflict');
  if(compatibility.publicationBlocked)throw Error('editor_required_world_conflict');
  const id=randomUUID();
  const {rows:[row]}=await c.query('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,$3,$4) RETURNING *',[id,revisionId,expectedPublicationId,actorAccountId]);
  await c.query('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[id]);
  return row;
 }
 async publish(options){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const row=await this.publishInTransaction(c,options);
   await c.query('COMMIT');return row;
  }catch(e){await c.query('ROLLBACK');if(e.code==='55P03')throw Error('editor_runtime_busy');throw e;}finally{c.release();}
 }
 // First-time setup only. A failed publication must never leave a stranded draft.
 async prepareInitial({snapshot,login}){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   await c.query('SELECT pg_advisory_xact_lock(21472038)');
   const {rows:[admin]}=await c.query("SELECT a.id FROM accounts a JOIN account_roles r ON r.account_id=a.id AND r.role='admin' WHERE lower(a.login)=lower($1) FOR SHARE OF a,r",[login]);
   if(!admin)throw Error('Existing administrator account required');
   const {rows:[state]}=await c.query('SELECT EXISTS(SELECT 1 FROM world_editor_head) OR EXISTS(SELECT 1 FROM world_editor_publication_head) AS occupied');
   if(state.occupied)throw Error('Existing world found: use editor; no automatic overwrite');
   const draft=await new WorldEditorRepository(this.pool).saveInTransaction(c,{snapshot,actorAccountId:admin.id});
   const candidate=await this.publishInTransaction(c,{revisionId:draft.id,actorAccountId:admin.id});
   await c.query('COMMIT');return {draft,candidate};
  }catch(e){await c.query('ROLLBACK');if(e.code==='55P03')throw Error('editor_runtime_busy');throw e;}finally{c.release();}
 }
}
