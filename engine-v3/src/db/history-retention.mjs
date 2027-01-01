import {dailyTimeZone} from '../content/daily-rules.mjs';

// Decyzja właściciela z 2027-01-01: kasujemy bez możliwości cofnięcia (poza backupem). Jedna partia na tabelę i przebieg.

// [L26] Dzień nagród i zadań łowcy starszy niż 30 dni (czas polski). Wiersz z jakąkolwiek odebraną nagrodą zostaje.
export const dailyRetentionDays=30;
export async function pruneDailyRows(pool,{limit=500}={}){
 const old=(table,column,extra='')=>pool.query(`DELETE FROM ${table} WHERE ctid=ANY(ARRAY(
  SELECT ctid FROM ${table} WHERE ${column}<(now() AT TIME ZONE $1)::date-$2::int${extra} LIMIT $3))`,[dailyTimeZone,dailyRetentionDays,limit]);
 const activities=await old('character_daily_activities','activity_day',' AND claimed_mask=0');
 const quests=await old('character_hunter_quests','day');
 return {activities:activities.rowCount,quests:quests.rowCount};
}
