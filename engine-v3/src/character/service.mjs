import {randomUUID} from 'node:crypto';
import {changeWallet} from '../economy/wallet.mjs';
import {starterWorldPosition} from '../battle/world-starter-position.mjs';
import {readDashboardMetrics} from './dashboard-metrics.mjs';
import {holdsPackedBox} from './character-box.mjs';
import {openPaymentSql} from './payment-pending.mjs';
import {experienceProgress,validateExperienceRules} from '../../dist/domain/progression.js';
import {validateStarterRules} from '../../dist/domain/content.js';
import {baseVitals,validateVitalRules} from '../../dist/domain/vitals.js';
const slotPrice=50,maxSlots=10;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
// Wywoływane w transakcji; sprawdzenie właściciela i lidera gildii należy do wywołującego.
export async function detachCharacter(db,accountId,id){
 await db.query('UPDATE guilds SET leader_id=NULL WHERE leader_id=$1',[id]);
 await db.query('DELETE FROM guild_members WHERE character_id=$1',[id]);
 await db.query("UPDATE market_offers SET status='cancelled',settled_at=now() WHERE seller_id=$1 AND status='open'",[id]);
 await db.query('UPDATE arena_selections SET opponents=array_remove(opponents,$1::uuid) WHERE $1::uuid=ANY(opponents)',[id]);
 await db.query('DELETE FROM character_avatars WHERE character_id=$1',[id]);
 await db.query('UPDATE characters SET account_id=NULL,deleted_account_id=$2,deleted_at=now() WHERE id=$1',[id,accountId]);
}
export class CharacterService {
 constructor(pool){this.pool=pool;}
 async races(){
  const {rows}=await this.pool.query("SELECT d.definition_id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='race' ORDER BY d.definition_id");
  return rows.map(r=>({id:r.definition_id,name:typeof r.data?.name==='string'?r.data.name:r.definition_id,creationEnabled:r.data?.creationEnabled===true}));
 }
 async list(accountId){
  const {rows}=await this.pool.query('SELECT id,name,race_id,slot,level,experience,(SELECT sha256 FROM character_avatars WHERE character_id=characters.id) AS avatar FROM characters WHERE account_id=$1 ORDER BY slot',[accountId]);
  return rows;
 }
 async slots(accountId){
  const {rows}=await this.pool.query(`SELECT a.character_limit,c.id,COALESCE(w.balance,0)::text AS zeni FROM accounts a
   LEFT JOIN characters c ON c.account_id=a.id LEFT JOIN wallets w ON w.character_id=c.id AND w.currency_id='zeni'
   WHERE a.id=$1 ORDER BY c.slot`,[accountId]);
  if(!rows.length)throw Error('unauthorized');
  return {limit:rows[0].character_limit,maxSlots,price:slotPrice,payers:rows.filter(row=>row.id).map(({id,zeni})=>({id,zeni}))};
 }
 async buySlot(accountId,{payerId,expectedLimit}){
  if(typeof payerId!=='string'||!uuid.test(payerId)||!Number.isInteger(expectedLimit)||expectedLimit<5||expectedLimit>maxSlots)throw Error('invalid_request');
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   const {rows:[account]}=await db.query('SELECT character_limit FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
   if(!account)throw Error('unauthorized');
   if(account.character_limit!==expectedLimit)throw Error('slot_limit_changed');
   if(account.character_limit>=maxSlots)throw Error('slot_limit_reached');
   const payer=await db.query('SELECT id FROM characters WHERE account_id=$1 AND id=$2 FOR UPDATE',[accountId,payerId]);
   if(!payer.rowCount)throw Error('not_found');
   await changeWallet(db,{characterId:payerId,currencyId:'zeni',delta:-BigInt(slotPrice),operationId:randomUUID(),reason:'character_slot_purchase'});
   const limit=account.character_limit+1;
   await db.query('UPDATE accounts SET character_limit=$2 WHERE id=$1',[accountId,limit]);
   await db.query('COMMIT');return {limit};
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
 }
 async create(accountId,input){
  if(!input||typeof input.name!=='string'||typeof input.raceId!=='string'||(input.childCode!==undefined&&typeof input.childCode!=='string'))throw Error('invalid_character');
  const name=input.name.trim(),childCode=(input.childCode??'').trim();
  if(name.length<3||name.length>20||childCode.length>256)throw Error('invalid_character');
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   const {rows:[account]}=await db.query('SELECT character_limit FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
   if(!account)throw Error('unauthorized');
   const {rows:[config]}=await db.query("SELECT r.id,d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='starter_rules' AND d.definition_id='default'");
   if(!config)throw Error('missing_content');
   const rules=validateStarterRules(config.data);
   const race=await db.query("SELECT 1 FROM content_definitions WHERE revision_id=$1 AND kind='race' AND definition_id=$2 AND data->'creationEnabled'='true'::jsonb",[config.id,input.raceId]);
   if(!race.rowCount)throw Error('invalid_character');
   const {rows}=await db.query('SELECT slot FROM characters WHERE account_id=$1',[accountId]);
   const used=new Set(rows.map(r=>r.slot));
   let slot=0;while(used.has(slot))slot++;
   if(slot>=account.character_limit||rows.length>=account.character_limit)throw Error('slot_limit');
   const {rows:[character]}=await db.query('INSERT INTO characters(account_id,name,race_id,slot,level,child_code,creation_revision_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,name,race_id,slot,level,experience',[accountId,name,input.raceId,slot,rules.level,childCode,config.id]);
   for(const [key,value] of Object.entries(rules.stats))await db.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,$3)',[character.id,key,value]);
   for(const currency of ['gold','zeni','dragon_coin'])await db.query('INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,$2,0)',[character.id,currency]);
   await db.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,$2,$3,$4,clock_timestamp())",[character.id,starterWorldPosition.mapId,starterWorldPosition.x,starterWorldPosition.y]);
   await db.query('COMMIT');return character;
  }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 }
 // Usunięcie odpina postać od konta: kontrole właściciela ją odrzucają, miejsce i nazwa się zwalniają, historia zostaje.
 async remove(accountId,id,confirmName){
  if(typeof id!=='string'||!uuid.test(id)||typeof confirmName!=='string')throw Error('invalid_request');
  const db=await this.pool.connect();
  try{
   await db.query('BEGIN');
   await db.query('SELECT 1 FROM accounts WHERE id=$1 FOR UPDATE',[accountId]);
   const {rows:[character]}=await db.query('SELECT name FROM characters WHERE account_id=$1 AND id=$2 FOR UPDATE',[accountId,id]);
   if(!character)throw Error('not_found');
   if(confirmName!==character.name)throw Error('name_mismatch');
   const led=await db.query('SELECT 1 FROM guilds g JOIN guild_members m ON m.guild_id=g.id WHERE g.leader_id=$1 AND m.character_id<>$1 LIMIT 1',[id]);
   if(led.rowCount)throw Error('guild_leader');
   if(await holdsPackedBox(db,id))throw Error('holds_character_box');
   if((await db.query(openPaymentSql,[id])).rowCount)throw Error('payment_pending');
   await detachCharacter(db,accountId,id);
   await db.query('COMMIT');return {deleted:true};
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
 }
 async get(accountId,id){
  if(typeof id!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))return null;
  const db=await this.pool.connect();
  try{
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const {rows:[character]}=await db.query('SELECT id,name,race_id,slot,level,experience,(SELECT sha256 FROM character_avatars WHERE character_id=characters.id) AS avatar,(SELECT d.data->>\'name\' FROM character_titles t JOIN content_revisions r ON r.status=\'published\' JOIN content_definitions d ON d.revision_id=r.id AND d.kind=\'item\' AND d.definition_id=t.title_id WHERE t.character_id=characters.id AND t.active) AS title,(SELECT d.data->>\'titleColor\' FROM character_titles t JOIN content_revisions r ON r.status=\'published\' JOIN content_definitions d ON d.revision_id=r.id AND d.kind=\'item\' AND d.definition_id=t.title_id WHERE t.character_id=characters.id AND t.active) AS title_color,EXISTS(SELECT 1 FROM account_roles WHERE account_id=characters.account_id AND role IN (\'gm\',\'admin\')) AS gm FROM characters WHERE account_id=$1 AND id=$2',[accountId,id]);
  if(!character){await db.query('COMMIT');return null;}
  const {rows}=await db.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1',[id]);
  const stats=Object.fromEntries(rows.map(r=>[r.stat_id,r.value]));
  if(!Number(stats.divineKi))delete stats.divineKi;
  const {rows:[config]}=await db.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='vitals'");
  if(!config)throw Error('missing_vital_rules');
  const vitals=baseVitals(validateVitalRules(config.data),Number(stats.endurance),Number(stats.ki));
  const {rows:[xpConfig]}=await db.query("SELECT d.data FROM content_revisions r JOIN content_definitions d ON d.revision_id=r.id WHERE r.status='published' AND d.kind='combat_rules' AND d.definition_id='experience'");
  if(!xpConfig)throw Error('missing_experience_rules');
  const progression=experienceProgress(validateExperienceRules(xpConfig.data),character.level,BigInt(character.experience));
  const {rows:wallets}=await db.query('SELECT currency_id,balance FROM wallets WHERE character_id=$1 ORDER BY currency_id',[id]);
  const {rows:[battleStats]}=await db.query("SELECT (count(*) FILTER (WHERE mode='boss' AND outcome='win')+COALESCE((SELECT boss_wins FROM legacy_character_victories WHERE character_id=$1),0))::text AS boss_wins, (COALESCE(sum(CASE WHEN result->>'doubleWin'='true' THEN 2 ELSE 1 END) FILTER (WHERE mode='pvp' AND outcome='win'),0)+COALESCE((SELECT pvp_wins FROM legacy_character_victories WHERE character_id=$1),0))::text AS pvp_wins, count(*) FILTER (WHERE mode='tournament' AND outcome='win')::text AS tournament_battle_wins FROM battle_records WHERE character_id=$1",[id]);
  const dashboardMetrics=await readDashboardMetrics(db,id);
  await db.query('COMMIT');
  return {...character,stats,baseVitals:vitals,progression,dashboardMetrics,wallets:Object.fromEntries(wallets.map(r=>[r.currency_id,r.balance])),battleStats:{bossWins:battleStats.boss_wins,pvpWins:battleStats.pvp_wins,tournamentBattleWins:battleStats.tournament_battle_wins}};
  }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
 }
}
