import {smithProfessionExperience,smithProfessionProgress,smithProfessionV1,validateSmithProfessionRules} from '../../dist/domain/smith-profession.js';
import {revisionContent} from '../content/content-cache.mjs';

export function loadSmithRules(db,revisionId){
 return revisionContent(db,revisionId,'smith-rules',()=>readSmithRules(db,revisionId));
}
async function readSmithRules(db,revisionId){
 const {rows:[row]}=await db.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE d.kind='smith_rules' AND d.definition_id='profession' AND (($1::uuid IS NULL AND r.status='published') OR r.id=$1)",[revisionId??null]);
 return row?validateSmithProfessionRules(row.data):smithProfessionV1;
}
// Caller owns the transaction and passes an authorized, server-resolved paid attempt.
// Commit its item, wallet and material changes in the same transaction as this award.
export async function recordSmithExperience(db,{characterId,operationId,kind,tier,success,revisionId,rules}){
 const {rowCount}=await db.query('SELECT id FROM characters WHERE id=$1 FOR UPDATE',[characterId]);
 if(!rowCount)throw Error('Character missing');
 rules??=await loadSmithRules(db,revisionId);
 const {rows:[previous]}=await db.query(
  'SELECT kind,tier,success,gained,total_after FROM smith_experience_awards WHERE character_id=$1 AND operation_id=$2',
  [characterId,operationId]);
 if(previous){
  if(previous.kind!==kind||Number(previous.tier)!==tier||previous.success!==success)throw Error('Smith experience operation conflict');
  return {gained:previous.gained,progress:smithProfessionProgress(previous.total_after,rules),replayed:true};
 }
 const {rows:[state]}=await db.query('SELECT experience FROM character_smith_progress WHERE character_id=$1',[characterId]);
 const result=smithProfessionExperience(state?.experience??0,{kind,tier,success},rules);
 if(result.gained){
  await db.query(
   'INSERT INTO character_smith_progress(character_id,experience) VALUES($1,$2) ON CONFLICT(character_id) DO UPDATE SET experience=EXCLUDED.experience',
   [characterId,result.progress.total]);
 }
 await db.query('INSERT INTO smith_experience_awards(character_id,operation_id,kind,tier,success,gained,total_after) VALUES($1,$2,$3,$4,$5,$6,$7)',
  [characterId,operationId,kind,tier,success,result.gained,result.progress.total]);
 return {...result,replayed:false};
}

export function smithCheckpoints(rules){
 return [
 ['trainingResultCheckpoint','Wynik treningu','chance','%'],
 ['smithDropCheckpoint','Szansa na drop materiałów kowalskich','chance','%'],
 ['experienceCheckpoint','Doświadczenie kowalstwa (gdy przyznawane EXP > 0)','bonus',''],
 ['upgradeCheckpoint','Szansa ulepszenia','chance','%'],
 ['trainingBaseCheckpoint','Baza treningu','chance','%'],
 ['qualityCheckpoint','Szansa podniesienia jakości','chance','%']
 ].flatMap(([key,label,field,unit])=>{
  const checkpoint=rules[key]??smithProfessionV1[key];
  return checkpoint?[{level:checkpoint.level,label,bonus:checkpoint[field],unit}]:[];
 }).sort((a,b)=>a.level-b.level);
}
