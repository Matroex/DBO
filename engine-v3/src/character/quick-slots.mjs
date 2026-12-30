import {loadOwnedTechniques} from './technique-catalog.mjs';
import {transformationForms} from './transformations.mjs';
import {devilFormSql} from './staff-titles.mjs';
import {travelItemIds} from '../content/travel-rules.mjs';

// [M34] Szybkie sloty: tylko to, co rysują, zamiast GET /travel i GET /techniques. Bez transakcji i blokady postaci.
// Zgodność z pełnymi odczytami pilnuje test/quick-slots-reads-db.integration.mjs.
export async function quickSlots(pool,accountId,characterId){
 const {rows:[hero]}=await pool.query("SELECT EXISTS(SELECT 1 FROM inventory_items i WHERE i.character_id=h.id AND i.definition_id=ANY($3::text[])) AS travel,"+devilFormSql('h.id')+" AS \"devilForm\",(SELECT technique_id FROM character_transformation_state s WHERE s.character_id=h.id AND s.active_until>now()) AS active,(SELECT id FROM content_revisions WHERE status='published') AS revision FROM characters h WHERE h.id=$1 AND h.account_id=$2",[characterId,accountId,travelItemIds]);
 if(!hero)throw Error('not_found');
 if(!hero.revision)throw Error('missing_content');
 const order=t=>transformationForms.findIndex(f=>f.id===t.formId);
 const owned=await loadOwnedTechniques(pool,characterId,hero.revision,{transformations:true});
 return {travel:hero.travel,devilForm:hero.devilForm,transformations:owned.sort((a,b)=>order(a)-order(b))
  .map(({id,formId,level,name,description})=>({id,formId,level,name,description,active:id===hero.active}))};
}
