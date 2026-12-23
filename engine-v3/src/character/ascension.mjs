import {loadOwnedTechniques} from './technique-catalog.mjs';
// [b] Wyniesienie: jedna Technika bojowa na postać. Kolejny rodzaj (Zniszczenia, Smocza) to kolejny wpis i wartość w CHECK tabeli.
export const ascensionKinds=Object.freeze({divine:{statId:'divineKi'}});
export async function ascensionOptions(c,characterId){
 // Wiersz z pustą techniką to wyniesienie zapomniane: postać może wynieść na nowo.
 const {rows:[row]}=await c.query('SELECT technique_id AS "techniqueId",kind FROM character_ascensions WHERE character_id=$1',[characterId]);
 const {rows:stats}=await c.query('SELECT stat_id,value FROM character_stats WHERE character_id=$1 AND stat_id=ANY($2::text[])',[characterId,Object.values(ascensionKinds).map(k=>k.statId)]);
 const kinds=Object.entries(ascensionKinds).filter(([,k])=>Number(stats.find(s=>s.stat_id===k.statId)?.value??0)>=1).map(([id])=>id);
 const {rows:[revision]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 const owned=revision?await loadOwnedTechniques(c,characterId,revision.id):[];
 return {taken:row?.techniqueId?row:null,ascended:!!row,kinds,techniques:owned.map(t=>({id:t.id,name:t.name,level:t.level,...(t.formId?{formId:t.formId}:{})}))};
}
// Wywoływane w transakcji odbioru etapu, pod blokadą postaci. Wyniesiona już postać przechodzi etap bez nagrody,
// inaczej quest utknąłby na zawsze.
export async function ascendTechnique(c,characterId,techniqueId){
 const {taken,kinds,techniques}=await ascensionOptions(c,characterId);
 if(taken){if(techniqueId!==null)throw Error('quest_choice_unavailable');return;}
 if(!kinds.includes('divine'))throw Error('ascension_resource_missing');
 if(!techniques.some(t=>t.id===techniqueId))throw Error('quest_choice_required');
 await c.query("INSERT INTO character_ascensions(character_id,technique_id,kind) VALUES($1,$2,'divine') ON CONFLICT(character_id) DO UPDATE SET technique_id=EXCLUDED.technique_id,kind=EXCLUDED.kind,created_at=now() WHERE character_ascensions.technique_id IS NULL",[characterId,techniqueId]);
}
export async function forgetAscension(c,characterId){
 const done=await c.query('UPDATE character_ascensions SET technique_id=NULL WHERE character_id=$1 AND technique_id IS NOT NULL',[characterId]);
 if(!done.rowCount)throw Error('ascension_missing');
}
