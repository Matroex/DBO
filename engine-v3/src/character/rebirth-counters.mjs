import {withTree} from '../content/rebirth-rules.mjs';
// Liczniki celów odrodzenia, których gra wcześniej nie prowadziła (liczą od wdrożenia), i odczyt bonusów.
export async function addRebirthCounter(c,characterId,metric,amount=1){
 if(!(amount>0))return;
 await c.query('INSERT INTO character_rebirth_counters(character_id,metric,value) VALUES($1,$2,$3) ON CONFLICT(character_id,metric) DO UPDATE SET value=character_rebirth_counters.value+EXCLUDED.value',
  [characterId,metric,Math.trunc(amount)]);
}
// Bonusy z odrodzeń i drzewka; przy wyłączonym systemie pusty obiekt. revisionId: treść, według której liczy wywołujący (domyślnie opublikowana).
export async function rebirthBonuses(c,characterId,revisionId=null){
 const revision=revisionId?'$2::uuid':"(SELECT id FROM content_revisions WHERE status='published')";
 const {rows:[row]}=await c.query(`SELECT r.bonuses,r.tree_path,r.tree_nodes,r.tree_levels,d.data->'tree' AS tree FROM character_rebirth r JOIN content_definitions d ON d.revision_id=${revision} AND d.kind='combat_rules' AND d.definition_id='rebirth' AND d.data->>'enabled'='true' WHERE r.character_id=$1`,revisionId?[characterId,revisionId]:[characterId]);
 return row?withTree(row.bonuses,row.tree,row.tree_path,row.tree_nodes,row.tree_levels):{};
}
