import {loadCompetitiveRules} from '../content/competitive-rules.mjs';
// Internal admission helpers. Caller owns the transaction and locks both participants.
export const arenaDailyLimit=10;
export const arenaCooldownMinutes=30;
export async function arenaAdmission(c,characterId,opponentId,operationId,rules=null){
 const {rows:[previous]}=await c.query('SELECT battle_id,opponent_id,player_fame_delta::text,opponent_fame_delta::text FROM arena_matches WHERE character_id=$1 AND operation_id=$2',[characterId,operationId]);
 if(previous){
  if(previous.opponent_id!==opponentId)throw Error('operation_conflict');
  return {previous};
 }
 rules??=(await loadCompetitiveRules(c)).arena;
 const {rows:[clock]}=await c.query("SELECT clock_timestamp()::text AS instant");
 const {rows:[limits]}=await c.query(`SELECT count(*) FILTER (WHERE (started_at AT TIME ZONE 'Europe/Warsaw')::date=($3::timestamptz AT TIME ZONE 'Europe/Warsaw')::date)::int+COALESCE((SELECT fights FROM legacy_arena_state WHERE character_id=$1 AND day=($3::timestamptz AT TIME ZONE 'Europe/Warsaw')::date),0) AS used,COALESCE(bool_or(opponent_id=$2 AND started_at>$3::timestamptz-($4::int * interval '1 minute')),false) OR EXISTS(
 SELECT 1 FROM legacy_arena_state l JOIN legacy_test_imports i ON i.character_id=$2
 WHERE l.character_id=$1 AND (l.cooldowns->>i.legacy_id)::bigint > extract(epoch FROM ($3::timestamptz-($4::int * interval '1 minute')))*1000
 ) AS cooldown FROM arena_matches WHERE character_id=$1 AND (started_at>=date_trunc('day',$3::timestamptz AT TIME ZONE 'Europe/Warsaw') AT TIME ZONE 'Europe/Warsaw' OR started_at>$3::timestamptz-($4::int * interval '1 minute'))`,[characterId,opponentId,clock.instant,rules.cooldownMinutes]);
 if(limits.used>=rules.fightLimit)throw Error('arena_daily_limit');
 if(limits.cooldown)throw Error('arena_opponent_cooldown');
 return {remaining:rules.fightLimit-limits.used,instant:clock.instant};
}
export async function recordArenaMatch(c,{battleId,characterId,opponentId,operationId,fame,instant}){
 await c.query('INSERT INTO arena_matches(battle_id,character_id,opponent_id,operation_id,player_fame_delta,opponent_fame_delta,started_at) VALUES($1,$2,$3,$4,$5,$6,$7)',[battleId,characterId,opponentId,operationId,fame.player,fame.opponent,instant]);
}
