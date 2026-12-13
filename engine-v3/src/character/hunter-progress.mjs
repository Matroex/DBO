// Postęp daily questów łowcy. Liczą się tylko przyjęte, nieodebrane zadania z dzisiejszego dnia (czas polski).
// Wołane wyłącznie z zaufanego rozliczenia po stronie serwera, w jego transakcji.
export const hunterTimeZone='Europe/Warsaw';
export async function recordHunterProgress(c,{characterId,type,target=null,amount=1,at=null}){
 await c.query(`UPDATE character_hunter_quests SET progress=LEAST(progress+$4::bigint,(data->>'count')::bigint)
 WHERE character_id=$1 AND day=(COALESCE($5::timestamptz,clock_timestamp()) AT TIME ZONE $6)::date
 AND accepted AND NOT claimed AND data->>'type'=$2 AND ($3::text IS NULL OR data->>'target'=$3)`,[characterId,type,target,amount,at,hunterTimeZone]);
}
