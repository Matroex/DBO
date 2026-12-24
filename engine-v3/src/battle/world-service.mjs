import {stepManualTower} from './manual-tower-session.mjs';
import {startWorldBattle} from './world-repository.mjs';
import {settleWorldBattle} from './world-settlement.mjs';
import {claimWorldLoot} from './world-loot-claim.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export async function requireWorldCharacter(pool,accountId,characterId){
 if(typeof accountId!=='string'||!uuid.test(accountId)||typeof characterId!=='string'||!uuid.test(characterId))throw Error('not_found');
 const own=await pool.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId]);
 if(!own.rowCount)throw Error('not_found');
}
// Only authenticated account IDs and trusted server adapters may be supplied by HTTP handlers.
export class WorldService {
 constructor(pool,{buildStart,buildContext,calculateKill}){
  this.pool=pool;this.buildStart=buildStart;this.buildContext=buildContext;this.calculateKill=calculateKill;
 }
 async start(accountId,characterId,encounterId){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof encounterId!=='string'||!encounterId.length||encounterId.length>128)throw Error('invalid_encounter');
  return startWorldBattle(this.pool,{characterId,encounterId,accountId,prepare:this.buildStart});
 }
 async settle(accountId,characterId,battleId){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof battleId!=='string'||!uuid.test(battleId))throw Error('not_found');
  return settleWorldBattle(this.pool,{characterId,battleId,accountId},this.buildContext,this.calculateKill);
 }
 async useBean(accountId,characterId,battleId,manual){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof battleId!=='string'||!uuid.test(battleId))throw Error('not_found');
  return settleWorldBattle(this.pool,{characterId,battleId,accountId,manual},this.buildContext,this.calculateKill);
 }
 async stop(accountId,characterId,battleId){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof battleId!=='string'||!uuid.test(battleId))throw Error('not_found');
  return settleWorldBattle(this.pool,{characterId,battleId,accountId,stop:true},this.buildContext,this.calculateKill);
 }
 async stepTower(accountId,characterId,{battleId,expectedTick,inputs,loadout}){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof battleId!=='string'||!uuid.test(battleId))throw Error('not_found');
  return stepManualTower(this.pool,{characterId,battleId,accountId,expectedTick,inputs,loadout},this.calculateKill);
 }
 async claim(accountId,characterId,battleId,sell=[]){
  await requireWorldCharacter(this.pool,accountId,characterId);
  if(typeof battleId!=='string'||!uuid.test(battleId))throw Error('not_found');
  return claimWorldLoot(this.pool,{characterId,battleId,sell,accountId});
 }
}
