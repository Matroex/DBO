import {randomUUID} from 'node:crypto';
// Staging publication pointer only. Production gameplay must not consume it yet.
export class WorldEditorPublication {
 constructor(pool){this.pool=pool;}
 async current(){
  const {rows:[row]}=await this.pool.query('SELECT p.*,r.snapshot FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id JOIN world_editor_revisions r ON r.id=p.revision_id WHERE h.singleton=true');
  return row??null;
 }
 async publish({revisionId,expectedPublicationId=null,actorAccountId}){
  if(!actorAccountId)throw Error('editor_actor_required');
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   // Same lock as draft saves: ensure the reviewed draft has not changed.
   await c.query('SELECT pg_advisory_xact_lock(21472038)');
   const {rows:[draft]}=await c.query('SELECT revision_id FROM world_editor_head WHERE singleton=true FOR UPDATE');
   if(draft?.revision_id!==revisionId)throw Error('editor_revision_conflict');
   const {rows:[head]}=await c.query('SELECT publication_id FROM world_editor_publication_head WHERE singleton=true FOR UPDATE');
   if((head?.publication_id??null)!==expectedPublicationId)throw Error('editor_publication_conflict');
   const id=randomUUID();
   const {rows:[row]}=await c.query('INSERT INTO world_editor_publications(id,revision_id,previous_id,actor_account_id) VALUES($1,$2,$3,$4) RETURNING *',[id,revisionId,expectedPublicationId,actorAccountId]);
   await c.query('INSERT INTO world_editor_publication_head(singleton,publication_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET publication_id=excluded.publication_id',[id]);
   await c.query('COMMIT');return row;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
}
