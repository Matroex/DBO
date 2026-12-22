import {legacyCompetitiveRules,arenaFameCost} from '../content/competitive-rules.mjs';
import {readDashboardMetrics,changeDashboardMetric} from '../character/dashboard-metrics.mjs';
// Exact integer version of the legacy arena fame transfer.
export function arenaFameChange(myFame,enemyFame,outcome,gloryBonus=0n,rules=legacyCompetitiveRules().arena){
 if(typeof myFame!=='bigint'||typeof enemyFame!=='bigint'||typeof gloryBonus!=='bigint'||!['win','loss','draw'].includes(outcome))throw Error('invalid_arena_result');
 const cost=arenaFameCost(myFame,enemyFame,rules),base=BigInt(rules.fameTransfer);
 const transfer=outcome==='draw'?0n:outcome==='loss'?-base:cost>0n?-cost:base;
 return {player:transfer+(outcome==='win'?gloryBonus:0n),opponent:-transfer};
}
// Internal only. Call in the same transaction as a verified, newly recorded arena result.
// Lock both participants in deterministic order before applying either side.
export async function settleArenaFame(c,{characterId,enemyCharacterId,battleId,outcome,gloryBonus=0n,rules=legacyCompetitiveRules().arena}){
 if(characterId===enemyCharacterId)throw Error('invalid_duel_opponent');
 const locked=await c.query('SELECT id FROM characters WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',[[characterId,enemyCharacterId]]);
 if(locked.rowCount!==2)throw Error('not_found');
 const {rows:[battle]}=await c.query("SELECT outcome,result->>'doubleWin' AS doubled,result->>'shadow' AS shadow FROM battle_records WHERE id=$1 AND character_id=$2 AND mode='pvp'",[battleId,characterId]);
 if(!battle||battle.outcome!==outcome)throw Error('invalid_arena_result');
 const {rows:[settled]}=await c.query('SELECT character_id,opponent_id,player_fame_delta::text,opponent_fame_delta::text FROM arena_matches WHERE battle_id=$1',[battleId]);
 if(settled){
  if(settled.character_id!==characterId.toLowerCase()||settled.opponent_id!==enemyCharacterId.toLowerCase())throw Error('operation_conflict');
  return {player:settled.player_fame_delta,opponent:settled.opponent_fame_delta};
 }
 const {rows:[prior]}=await c.query("SELECT count(*)::int AS n FROM character_dashboard_events WHERE metric='fame' AND operation_id=$1",[battleId]);
 if(prior.n)throw Error('arena_settlement_incomplete');
 const a=await readDashboardMetrics(c,characterId),b=await readDashboardMetrics(c,enemyCharacterId);
 const changes=arenaFameChange(BigInt(a.fame),BigInt(b.fame),outcome,gloryBonus,rules);
 const winner=outcome==='win'?'player':'opponent',loser=outcome==='win'?'opponent':'player';
 if(battle.doubled==='true'&&changes[winner]>0n)changes[winner]*=2n;
 if(battle.shadow==='true'&&changes[loser]<0n)changes[loser]=0n;
 if(changes.player!==0n)await changeDashboardMetric(c,{characterId,metric:'fame',delta:changes.player,operationId:battleId});
 if(changes.opponent!==0n)await changeDashboardMetric(c,{characterId:enemyCharacterId,metric:'fame',delta:changes.opponent,operationId:battleId});
 return {player:changes.player.toString(),opponent:changes.opponent.toString()};
}
