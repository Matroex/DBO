const allowed=new Set(['strength','speed','endurance','intelligence','ki','gmMaxHp','gmMaxKi','attack','attackMin','attackMax']);
export async function setGmStat(pool,{actorId,characterId,stat,value}){
 if(!allowed.has(stat)||value!==null&&(!Number.isSafeInteger(value)||value<0)||value===null&&!['gmMaxHp','gmMaxKi'].includes(stat))throw Error('Invalid stat');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('Forbidden');
  const char=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
  if(!char.rowCount)throw Error('Character missing');
  const old=(await c.query('SELECT value FROM character_stats WHERE character_id=$1 AND stat_id=$2',[characterId,stat])).rows[0]?.value??null;
  if(value===null)await c.query('DELETE FROM character_stats WHERE character_id=$1 AND stat_id=$2',[characterId,stat]);
  else await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=EXCLUDED.value',[characterId,stat,value]);
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'character.stat.set',$2,$3::jsonb)",[actorId,characterId,JSON.stringify({stat,old,value})]);
  await c.query('COMMIT');return {stat,value};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
