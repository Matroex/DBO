import {validateTechniqueDefinition,raceAllowed} from './technique-catalog.mjs';
import {withDivineTechniqueBonus} from './transformations.mjs';
import {devilFormId,setDevilForm} from './staff-titles.mjs';
// Przemiana w PvM (expienie, fabuła, bossy, dungeony): włączona na durationMinutes mnoży pięć statystyk. Jedna przemiana naraz.
// W PvP przemiana działa jako ruch w układzie walki (koszt KI i HP, bonus do obrażeń na tury), a nie przez ten stan.
export async function activeTransformation(c,characterId,revisionId){
 const {rows:[r]}=await c.query("SELECT s.technique_id,s.active_until,t.level,d.data,ch.race_id FROM character_transformation_state s JOIN characters ch ON ch.id=s.character_id JOIN character_techniques t ON t.character_id=s.character_id AND t.technique_id=s.technique_id JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=s.technique_id WHERE s.character_id=$1 AND s.active_until>now()",[characterId,revisionId]);
 return r?transformationFrom(r,r.data):null;
}
// r: włączona przemiana postaci (technique_id, level, active_until), data: jej definicja z treści gry.
export function transformationFrom(r,data){
 if(!data)return null;
 try{
  const def=/** @type {any} */(validateTechniqueDefinition(data,r.technique_id));
  if(def.kind!=='transformation'||(r.race_id!==undefined&&!raceAllowed(def,r.race_id)))return null;
  const current=/** @type {any[]} */(def.levels)[Math.min(5,Math.max(1,r.level))-1];
  const effects=withDivineTechniqueBonus(def.formId,r.level,current.pvmEffects);
  return {techniqueId:r.technique_id,formId:def.formId,statMultiplier:current.statMultiplier,...(def.poolCurrency?{poolCurrency:def.poolCurrency}:{}),...(effects?{effects}:{}),activeUntil:new Date(r.active_until)};
 }catch{return null;}
}
export async function setTransformation(pool,accountId,characterId,input){
 if(!input||typeof characterId!=='string'||typeof input.techniqueId!=='string'||!['activate','deactivate'].includes(input.action))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const own=await c.query('SELECT race_id FROM characters WHERE id=$1 AND account_id=$2 AND deleted_at IS NULL FOR UPDATE',[characterId,accountId]);
  if(!own.rowCount)throw Error('not_found');
  // Devil form to sam wygląd: ma własny stan i nie rusza przemiany rasy.
  if(input.techniqueId===devilFormId){
   const on=input.action==='activate';
   await setDevilForm(c,characterId,on);
   await c.query('COMMIT');return {activeId:on?devilFormId:null,activeUntil:null};
  }
  if(input.action==='deactivate'){
   await c.query('DELETE FROM character_transformation_state WHERE character_id=$1',[characterId]);
   await c.query('COMMIT');return {activeId:null,activeUntil:null};
  }
  const {rows:[rev]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[r]}=await c.query("SELECT t.level,d.data FROM character_techniques t JOIN content_definitions d ON d.revision_id=$3 AND d.kind='technique' AND d.definition_id=t.technique_id WHERE t.character_id=$1 AND t.technique_id=$2",[characterId,input.techniqueId,rev.id]);
  if(!r)throw Error('technique_locked');
  let def;try{def=validateTechniqueDefinition(r.data,input.techniqueId);}catch{throw Error('technique_locked');}
  if(!raceAllowed(def,own.rows[0].race_id))throw Error('technique_locked');
  if(def.kind!=='transformation')throw Error('technique_not_transformation');
  const minutes=/** @type {any[]} */(def.levels)[Math.min(5,Math.max(1,r.level))-1].durationMinutes;
  const {rows:[saved]}=await c.query("INSERT INTO character_transformation_state(character_id,technique_id,active_until) VALUES($1,$2,now()+make_interval(mins=>$3)) ON CONFLICT(character_id) DO UPDATE SET technique_id=EXCLUDED.technique_id,active_until=EXCLUDED.active_until,activated_at=CASE WHEN character_transformation_state.technique_id=EXCLUDED.technique_id AND character_transformation_state.active_until>now() THEN character_transformation_state.activated_at ELSE now() END RETURNING active_until",[characterId,input.techniqueId,minutes]);
  await c.query('COMMIT');return {activeId:def.formId,activeUntil:saved.active_until};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
