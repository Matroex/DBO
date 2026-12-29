import {tournamentClock} from '../battle/tournament-rules.mjs';
// Decyzja właściciela ([M18]): po 7 dniach znikają logi walk i zapisy uczestników. Zwycięzca i drabinka zostają.
// Kasowania nie da się cofnąć.
export const tournamentRetentionDays=7;
// Jedna instrukcja na partię: turniej jest czyszczony w całości albo wcale. winner dopełniamy dla wierszy
// rozliczonych przez starą wersję serwera już po migracji 230.
export async function pruneTournaments(pool,{clock=tournamentClock,limit=100}={}){
 const {day}=await clock(pool);
 const {rowCount}=await pool.query(`WITH due AS (
   SELECT id FROM tournaments WHERE finished_at IS NOT NULL AND pruned_at IS NULL AND day<$1::date-$2::int
   ORDER BY day LIMIT $3 FOR UPDATE SKIP LOCKED
  ), entrants AS (
   UPDATE tournament_entrants SET participant='{}'::jsonb WHERE tournament_id IN (SELECT id FROM due)
  )
  UPDATE tournaments t SET pruned_at=now(), winner=COALESCE(t.winner,t.result->'winner'),
   result=CASE WHEN jsonb_typeof(t.result->'rounds')='array' THEN jsonb_set(t.result,'{rounds}',(
    SELECT COALESCE(jsonb_agg((SELECT COALESCE(jsonb_agg(m-'log' ORDER BY j),'[]'::jsonb) FROM jsonb_array_elements(r) WITH ORDINALITY x(m,j)) ORDER BY i),'[]'::jsonb)
    FROM jsonb_array_elements(t.result->'rounds') WITH ORDINALITY y(r,i)))
   ELSE t.result END
  FROM due WHERE t.id=due.id`,[day,tournamentRetentionDays,limit]);
 return rowCount;
}
