import {auditCustomAssetReferences} from '../content/custom-assets.mjs';
import {randomUUID} from 'node:crypto';
import {validateEditableWorld} from './world-map-editor.mjs';
export class WorldEditorRepository {
 constructor(pool){this.pool=pool;}
 async current(){
  const {rows:[row]}=await this.pool.query('SELECT r.* FROM world_editor_head h JOIN world_editor_revisions r ON r.id=h.revision_id WHERE h.singleton=true');
  return row??null;
 }
 async history(){
  const {rows}=await this.pool.query('SELECT id,parent_id,actor_account_id,created_at FROM world_editor_revisions ORDER BY created_at DESC,id DESC LIMIT 100');
  return rows;
 }
 // Caller owns the transaction; the advisory lock also serializes an initial bootstrap.
 async saveInTransaction(c,{expectedRevisionId=null,actorAccountId,snapshot}){
  if(!actorAccountId)throw Error('editor_actor_required');
  const data=validateEditableWorld(snapshot);
  for(const m of data.maps)if(m.geometry)m.geometry.complete=false;
  await c.query('SELECT pg_advisory_xact_lock(21472038)');
  const {rows:[head]}=await c.query('SELECT revision_id FROM world_editor_head WHERE singleton=true FOR UPDATE');
  if((head?.revision_id??null)!==expectedRevisionId)throw Error('editor_revision_conflict');
  if((await auditCustomAssetReferences(c,data.maps)).length)throw Error('missing_custom_asset');
  const id=randomUUID();
  const {rows:[row]}=await c.query('INSERT INTO world_editor_revisions(id,parent_id,actor_account_id,snapshot) VALUES($1,$2,$3,$4::jsonb) RETURNING *',[id,expectedRevisionId,actorAccountId,JSON.stringify(data)]);
  await c.query('INSERT INTO world_editor_head(singleton,revision_id) VALUES(true,$1) ON CONFLICT(singleton) DO UPDATE SET revision_id=excluded.revision_id',[id]);
  return row;
 }
 async save(options){
  const c=await this.pool.connect();
  try{
   await c.query('BEGIN');
   const row=await this.saveInTransaction(c,options);
   await c.query('COMMIT');return row;
  }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 }
 async restore({revisionId,expectedRevisionId,actorAccountId}){
  const {rows:[row]}=await this.pool.query('SELECT snapshot FROM world_editor_revisions WHERE id=$1',[revisionId]);
  if(!row)throw Error('editor_revision_missing');
  return this.save({expectedRevisionId,actorAccountId,snapshot:row.snapshot});
 }
}
