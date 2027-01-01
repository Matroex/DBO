import {dailyTimeZone} from '../content/daily-rules.mjs';
import {orbDaySql} from '../inventory/ki-orb.mjs';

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

// [L27] Próby kowalskie po 90 dniach: do tego czasu ponowione żądanie dostaje zapisany wynik. Oczekujące próby zostają zawsze.
export const smithRetentionDays=90;
export async function pruneSmithAttempts(pool,{limit=500}={}){
 const old=(table,where)=>pool.query(`DELETE FROM ${table} WHERE ctid=ANY(ARRAY(
  SELECT ctid FROM ${table} WHERE ${where}<now()-make_interval(days=>$1) LIMIT $2))`,[smithRetentionDays,limit]);
 const upgrades=await old('upgrade_attempts','created_at');
 const crafts=await old('craft_attempts',"status<>'pending' AND COALESCE(resolved_at,created_at)");
 const awards=await old('smith_experience_awards','created_at');
 return {upgrades:upgrades.rowCount,crafts:crafts.rowCount,awards:awards.rowCount};
}

// [L38] Limit przeciwnika kuli potrzebuje tylko bieżącej doby; zostaje też wczorajsza.
export async function pruneOrbOpponents(pool,{limit=500,now=null}={}){
 const {rowCount}=await pool.query(`DELETE FROM character_ki_orb_opponents WHERE ctid=ANY(ARRAY(
  SELECT ctid FROM character_ki_orb_opponents WHERE day<${orbDaySql('COALESCE($1::timestamptz,clock_timestamp())')}-1 LIMIT $2))`,[now,limit]);
 return rowCount;
}
