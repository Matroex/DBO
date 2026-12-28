// Retencja zakończonych walk na mapie ([M10]): domyślnie 30 dni od końca walki, `off` wyłącza kasowanie.
// Kasowanie usuwa też jedyny zapis sumy złota z walki (state.earnedGold, [H3]).
export function battleRetentionDays(env){
 const value=env.DBO_BATTLE_RETENTION_DAYS;
 if(value===undefined||value==='')return 30;
 if(value==='off')return null;
 const days=Number(value);
 if(!/^[1-9]\d*$/.test(value)||days>36500)throw Error('Invalid DBO_BATTLE_RETENTION_DAYS');
 return days;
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
