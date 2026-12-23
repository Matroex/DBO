import {settleSpiritJob} from './spirit-session.mjs';
import {beginGmReceipt,saveGmReceipt} from './gm-receipt.mjs';
const allowed=new Set(['strength','speed','endurance','intelligence','ki','divineKi','gmMaxHp','gmMaxKi','attack','attackMin','attackMax']);
export async function setGmStat(pool,{actorId,characterId,stat,value,operationId}){
 if(!allowed.has(stat)||value!==null&&(!Number.isSafeInteger(value)||value<0)||value===null&&!['gmMaxHp','gmMaxKi'].includes(stat))throw Error('Invalid stat');
 if(typeof characterId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(characterId))throw Error('invalid_request');
 characterId=characterId.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('Forbidden');
  const receipt=await beginGmReceipt(c,actorId,operationId,'stat.set',[characterId,stat,value]);
  if(receipt?.previous){await c.query('COMMIT');return {...receipt.previous,replayed:true};}
  const char=await c.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
  if(!char.rowCount)throw Error('Character missing');
  // Apply elapsed spirit progress with the old character modifiers first.
  await settleSpiritJob(c,characterId);
  const old=(await c.query('SELECT value FROM character_stats WHERE character_id=$1 AND stat_id=$2',[characterId,stat])).rows[0]?.value??null;
  if(value===null)await c.query('DELETE FROM character_stats WHERE character_id=$1 AND stat_id=$2',[characterId,stat]);
  else await c.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3) ON CONFLICT(character_id,stat_id) DO UPDATE SET value=EXCLUDED.value',[characterId,stat,value]);
  await c.query("INSERT INTO admin_audit(actor_id,action,target_id,details) VALUES($1,'character.stat.set',$2,$3::jsonb)",[actorId,characterId,JSON.stringify({stat,old,value})]);
  const result={stat,value};await saveGmReceipt(c,actorId,receipt,result);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function getGmStats(pool,actorId,characterId){
 if(typeof characterId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('Forbidden');
  const {rows:[character]}=await c.query('SELECT id,name,level,race_id,experience FROM characters WHERE id=$1 FOR SHARE',[characterId]);
  if(!character)throw Error('Character missing');
  const {rows}=await c.query('SELECT stat_id,value::text FROM character_stats WHERE character_id=$1 AND stat_id=ANY($2::text[])',[characterId,[...allowed]]);
  const stats=Object.fromEntries([...allowed].map(key=>[key,null]));
  for(const row of rows)stats[row.stat_id]=row.value;
  const wallets={gold:'0',zeni:'0',dragon_coin:'0'};
  const {rows:balances}=await c.query('SELECT currency_id,balance FROM wallets WHERE character_id=$1',[characterId]);
  for(const {currency_id,balance} of balances)if(Object.hasOwn(wallets,currency_id))wallets[currency_id]=balance;
  await c.query('COMMIT');return {character,stats,wallets};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}

export async function getGmHistory(pool,actorId,characterId){
 if(typeof characterId!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(characterId))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const roles=await c.query("SELECT role FROM account_roles WHERE account_id=$1 AND role IN ('gm','admin') FOR SHARE",[actorId]);
  if(!roles.rowCount)throw Error('Forbidden');
  const target=await c.query('SELECT id FROM characters WHERE id=$1',[characterId]);
  if(!target.rowCount)throw Error('Character missing');
  const {rows:history}=await c.query("SELECT a.id,u.login AS actor,a.action,a.details,a.created_at FROM admin_audit a JOIN accounts u ON u.id=a.actor_id WHERE a.target_id=$1 AND a.action IN ('character.stat.set','character.inventory.grant','character.mail.send','character.inventory.edit','character.levels.grant','character.progress.set','character.wallet.set','character.world.teleport') ORDER BY a.created_at DESC,a.id DESC LIMIT 100",[characterId]);
  await c.query('COMMIT');return {history};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
