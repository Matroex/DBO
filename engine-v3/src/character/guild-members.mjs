import {settleSpiritJob} from './spirit-session.mjs';
import {recordGuildActivity} from './guild-activity.mjs';
const rights=['grant','notes','upgrade','group','war','recruit','manage','teleport','kwatera','boss'];
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function changeGuildMember(pool,accountId,id,input){
 if(typeof id!=='string'||!uuid.test(id)||!input||!['leave','kick','promote','permissions'].includes(input.action))throw Error('invalid_request');
 id=id.toLowerCase();
 const action=input.action,target=action==='leave'?id:typeof input.targetId==='string'?input.targetId.toLowerCase():input.targetId;
 if(typeof target!=='string'||!uuid.test(target)||action!=='leave'&&target===id)throw Error('invalid_request');
 if(action==='permissions'&&(!Array.isArray(input.permissions)||input.permissions.some(p=>!rights.includes(p))||new Set(input.permissions).size!==input.permissions.length))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId])).rowCount)throw Error('not_found');
  await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[id,target]]);
  const own=await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
  if(!own.rowCount)throw Error('not_found');
  const {rows:[member]}=await c.query('SELECT guild_id FROM guild_members WHERE character_id=$1',[id]);
  if(!member)throw Error('guild_forbidden');
  const {rows:[g]}=await c.query('SELECT id,leader_id FROM guilds WHERE id=$1 FOR UPDATE',[member.guild_id]);
  const {rows:[actor]}=await c.query('SELECT permissions FROM guild_members WHERE character_id=$1 AND guild_id=$2',[id,g.id]);
  if(!actor)throw Error('guild_forbidden');
  const leader=g.leader_id===id,allowed=right=>leader||actor.permissions.includes(right);
  const {rows:[recipient]}=await c.query('SELECT permissions FROM guild_members WHERE character_id=$1 AND guild_id=$2',[target,g.id]);
  if(!recipient)throw Error('not_found');
  if(action==='leave'){
   if(leader){
    const {rows:[count]}=await c.query('SELECT count(*) FROM guild_members WHERE guild_id=$1',[g.id]);
    if(Number(count.count)>1)throw Error('guild_transfer_required');
   }
   await settleSpiritJob(c,id);
   await c.query('DELETE FROM guild_members WHERE character_id=$1 AND guild_id=$2',[id,g.id]);
   if(leader)await c.query('DELETE FROM guilds WHERE id=$1',[g.id]);
  }else if(action==='kick'){
   if(!allowed('manage')||target===g.leader_id)throw Error('guild_forbidden');
   await settleSpiritJob(c,target);
   await c.query('DELETE FROM guild_members WHERE character_id=$1 AND guild_id=$2',[target,g.id]);
  }else if(action==='promote'){
   if(!leader)throw Error('guild_forbidden');
   await c.query('UPDATE guilds SET leader_id=$2 WHERE id=$1',[g.id,target]);
  }else{
   if(!allowed('grant')||target===g.leader_id)throw Error('guild_forbidden');
   const changed=rights.filter(p=>recipient.permissions.includes(p)!==input.permissions.includes(p));
   if(changed.some(p=>!allowed(p)))throw Error('guild_forbidden');
   await c.query('UPDATE guild_members SET permissions=$3 WHERE character_id=$1 AND guild_id=$2',[target,g.id,input.permissions]);
  }
  if(action!=='leave'||!leader)await recordGuildActivity(c,g.id,id,action,{targetId:target});
  await c.query('COMMIT');return {ok:true};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
