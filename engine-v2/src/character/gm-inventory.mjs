import {listInventory} from '../inventory/repository.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function getGmInventory(pool,actorId,characterId){
 if(typeof characterId!=='string'||!uuid.test(characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('forbidden');
  const {rows:[character]}=await c.query('SELECT id,name,level FROM characters WHERE id=$1 FOR SHARE',[characterId]);
  if(!character)throw Error('not_found');
  const items=await listInventory(c,characterId);
  const ids=[...new Set(items.map(i=>i.definition_id))];
  const {rows:definitions}=await c.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=ANY($1::text[])",[ids]);
  const byId=new Map(definitions.map(d=>[d.definition_id,d.data]));
  for(const item of items){
   const def=byId.get(item.definition_id);
   item.name=def?.name??item.definition_id;
   item.qualities=def?.qualityIds??[];
  }
  await c.query('COMMIT');return {character,items};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
