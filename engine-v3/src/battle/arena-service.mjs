import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
import {settleSpiritJob} from '../character/spirit-session.mjs';
import {resolveRecordedDuel} from './duel-service.mjs';
import {addMedalProgress} from '../character/medals.mjs';
import {arenaAdmission,recordArenaMatch} from './arena-admission.mjs';
import {recordHunterProgress} from '../character/hunter-progress.mjs';
import {settleArenaFame} from './arena-fame.mjs';
import {loadCompetitiveParticipants} from './duel-participants.mjs';
import {sumEquipment} from '../../dist/domain/equipment-bonuses.js';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function fightArena(pool,accountId,characterId,{opponentId,operationId}={}){
 if(![characterId,opponentId,operationId].every(x=>typeof x==='string'&&uuid.test(x))||characterId.toLowerCase()===opponentId.toLowerCase())throw Error('invalid_request');
 characterId=characterId.toLowerCase();opponentId=opponentId.toLowerCase();
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
  const locked=await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[characterId,opponentId]]);
  if(locked.rowCount!==2)throw Error('not_found');
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2',[characterId,accountId])).rowCount)throw Error('not_found');
  const {arena:rules}=await loadCompetitiveRules(c);
  const admission=await arenaAdmission(c,characterId,opponentId,operationId,rules);
  if(admission.previous){
   const p=admission.previous;
   const {rows:[battle]}=await c.query('SELECT result FROM battle_records WHERE id=$1',[p.battle_id]);
   await c.query('COMMIT');return {battleId:p.battle_id,...battle.result,fame:{player:p.player_fame_delta,opponent:p.opponent_fame_delta},replayed:true};
  }
  // The opponent must belong to the server-generated daily selection.
  const selected=await c.query("SELECT 1 FROM arena_selections WHERE character_id=$1 AND day=($3::timestamptz AT TIME ZONE 'Europe/Warsaw')::date AND $2::uuid=ANY(opponents)",[characterId,opponentId,admission.instant]);
  if(!selected.rowCount)throw Error('arena_opponent_not_selected');
  const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  if(!revision)throw Error('missing_content');
  for(const row of locked.rows)await settleSpiritJob(c,row.id);
  const participants=await loadCompetitiveParticipants(c,{characterId,enemyCharacterId:opponentId,revisionId:revision.id});
  const bonus=Math.trunc(sumEquipment(participants.playerEquipment,['gloryBonus']));
  if(!Number.isSafeInteger(bonus))throw Error('invalid_arena_bonus');
  const battle=await resolveRecordedDuel(c,{characterId,revisionId:revision.id,mode:'pvp',enemyCharacterId:opponentId,competitiveParticipants:participants});
  const fame=await settleArenaFame(c,{characterId,enemyCharacterId:opponentId,battleId:battle.battleId,outcome:battle.outcome,gloryBonus:BigInt(bonus),rules});
  await recordArenaMatch(c,{battleId:battle.battleId,characterId,opponentId,operationId,fame,instant:admission.instant});
  if(battle.outcome==='win')for(let win=0;win<(battle.doubleWin?2:1);win++){await recordHunterProgress(c,{characterId,type:'pvp'});await addMedalProgress(c,characterId,'pvp_wins');}
  await c.query('COMMIT');return {...battle,fame,remaining:admission.remaining-1};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
