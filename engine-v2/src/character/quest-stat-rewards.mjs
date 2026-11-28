const allowed=new Set(['strength','speed','endurance','intelligence','ki','questDefenseBonus','questMaxHp']);
// Internal only: caller owns transaction and verifies quest eligibility and required items.
export async function grantQuestStats(c,{characterId,revisionId,rewardId,deltas}){
 if(typeof rewardId!=='string'||!rewardId.length||rewardId.length>200||!deltas||typeof deltas!=='object'||Array.isArray(deltas))throw Error('Invalid quest reward');
 const entries=Object.entries(deltas);
 if(!entries.length||entries.some(([k,v])=>!allowed.has(k)||!Number.isSafeInteger(v)||Math.abs(v)>999999||v===0||v<0&&k!=='questMaxHp'))throw Error('Invalid quest stat delta');
 const own=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!own.rowCount)throw Error('Character missing');
 const claim=await c.query('INSERT INTO quest_stat_claims(character_id,reward_id,revision_id,deltas) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(character_id,reward_id) DO NOTHING RETURNING reward_id',[characterId,rewardId,revisionId,JSON.stringify(deltas)]);
 if(!claim.rowCount)return {applied:false};
 for(const [stat,delta] of entries)await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=character_stats.value+EXCLUDED.value',[characterId,stat,delta]);
 return {applied:true};
}
