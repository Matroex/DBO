export async function recordGuildActivity(c,guildId,actorId,action,details={}){
 await c.query('INSERT INTO guild_activity(guild_id,actor_id,action,details) VALUES($1,$2,$3,$4::jsonb)',[guildId,actorId,action,JSON.stringify(details)]);
}
export async function guildActivity(pool,accountId,id){
 const {rows:[own]}=await pool.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[id,accountId]);
 if(!own)throw Error('not_found');
 const {rows:activity}=await pool.query('SELECT a.id::text,c.name AS actor,a.action,a.details,t.name AS target,a.created_at FROM guild_activity a JOIN characters c ON c.id=a.actor_id LEFT JOIN characters t ON t.id=CASE WHEN a.details->>\'targetId\' ~ \'^[0-9a-f-]{36}$\' THEN (a.details->>\'targetId\')::uuid END JOIN guild_members m ON m.guild_id=a.guild_id JOIN characters own ON own.id=m.character_id WHERE own.id=$1 AND own.account_id=$2 ORDER BY a.id DESC LIMIT 35',[id,accountId]);
 return {activity};
}
