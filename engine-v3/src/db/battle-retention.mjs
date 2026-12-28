// Retencja zakończonych walk na mapie ([M10]): domyślnie 30 dni od końca walki; off, 0 i false wyłączają kasowanie.
// Kasowanie usuwa też jedyny zapis sumy złota z walki (state.earnedGold, [H3]).
export function battleRetentionDays(env,warn=console.warn){
 const value=env.DBO_BATTLE_RETENTION_DAYS;
 if(value===undefined||value==='')return 30;
 const text=value.trim().toLowerCase();
 if(['off','0','false'].includes(text))return null;
 const days=Number(text);
 if(/^[1-9]\d*$/.test(text)&&days<=36500)return days;
 // Literówka nie może ani skasować historii, ani zapętlić restartów gry.
 warn(`Invalid DBO_BATTLE_RETENTION_DAYS=${JSON.stringify(value)}: battle history is NOT deleted. Use days (1-36500) or off.`);
 return null;
}
// Ustawienie czytane raz przy starcie i wypisane w logu; zwraca jeden przebieg sprzątacza.
export function battleSweeper(pool,env,log=console){
 const days=battleRetentionDays(env,log.warn);
 log.log('Battle history cleanup: '+(days===null?'off':`after ${days} days`));
 return ()=>pruneWorldBattles(pool,{days});
}
// Jedna partia na przebieg sprzątacza. Zostają: walki trwające, z nieodebranym łupem i ostatnia walka postaci (pokazuje ją status).
export async function pruneWorldBattles(pool,{days,limit=500}){
 if(days===null)return 0;
 const {rowCount}=await pool.query(`DELETE FROM active_world_battles WHERE id IN (
  SELECT b.id FROM active_world_battles b WHERE b.status='finished' AND NOT b.loot_pending AND COALESCE(b.finished_at,b.updated_at)<now()-make_interval(days=>$1)
   AND EXISTS(SELECT 1 FROM active_world_battles newer WHERE newer.character_id=b.character_id AND (newer.created_at,newer.id)>(b.created_at,b.id))
  LIMIT $2)`,[days,limit]);
 return rowCount;
}
