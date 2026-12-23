// [49] Księgi techniki i rozwoju. Zablokowana technika to sam wiersz w character_technique_books;
// do character_techniques trafia dopiero po 10. udanym czytaniu, więc walka i układ jej nie widzą.
import {defaultTechniqueBookRules} from '../content/technique-book-rules.mjs';
export const rewinderId='miniaturowy-cofacz-czasu';
export const bookReads=10;
const prefixes={unlock:'ksiega-techniki-',progress:'ksiega-rozwoju-'};
const genericNames={unlock:'Księga techniki',progress:'Księga rozwoju techniki'};
const today="(now() AT TIME ZONE 'Europe/Warsaw')::date";
export function parseBook(itemId){
 for(const [type,prefix] of Object.entries(prefixes))if(itemId.startsWith(prefix))return {type,techniqueId:itemId.slice(prefix.length)};
 return null;
}
// Podgląd skrzyń nie zdradza, której techniki jest księga.
export const previewName=(itemId,name)=>genericNames[parseBook(itemId)?.type]??name;
// Szansa maleje równo od pierwszego do dziesiątego udanego czytania.
export const readChance=(rules,successes)=>Math.round((rules.firstChancePct+(rules.lastChancePct-rules.firstChancePct)*successes/(bookReads-1))*100)/100;
async function bookRules(c,revisionId){
 const {rows:[row]}=await c.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='technique_books'",[revisionId]);
 return row?.data??defaultTechniqueBookRules;
}
// Wywołujący trzyma blokadę postaci i zużywa księgę w tej samej transakcji.
export async function readBook(c,{characterId,revisionId,type,techniqueId,roll}){
 const {rows:[technique]}=await c.query("SELECT data->>'name' AS name FROM content_definitions WHERE revision_id=$1 AND kind='technique' AND definition_id=$2 AND COALESCE(data->>'kind','active')='active'",[revisionId,techniqueId]);
 if(!technique)throw Error('item_not_usable');
 if((await c.query('SELECT 1 FROM character_techniques WHERE character_id=$1 AND technique_id=$2',[characterId,techniqueId])).rowCount)throw Error('technique_owned');
 if(type==='unlock'){
  const added=await c.query('INSERT INTO character_technique_books(character_id,technique_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[characterId,techniqueId]);
  if(!added.rowCount)throw Error('technique_owned');
  return {type,name:technique.name};
 }
 const {rows:[book]}=await c.query(`SELECT successes,last_read_day=${today} AS read_today FROM character_technique_books WHERE character_id=$1 AND technique_id=$2`,[characterId,techniqueId]);
 if(!book)throw Error('technique_book_missing');
 if(book.read_today)throw Error('technique_read_today');
 const success=roll(10000)<readChance(await bookRules(c,revisionId),Math.min(book.successes,bookReads-1))*100;
 const successes=Math.min(bookReads,book.successes+(success?1:0));
 await c.query(`UPDATE character_technique_books SET successes=$3,last_read_day=${today} WHERE character_id=$1 AND technique_id=$2`,[characterId,techniqueId,successes]);
 const unlocked=successes===bookReads;
 if(unlocked)await c.query('INSERT INTO character_techniques(character_id,technique_id,level,from_book) VALUES($1,$2,1,true)',[characterId,techniqueId]);
 return {type,name:technique.name,success,successes,unlocked};
}
// Cofacz: zdejmuje dzisiejszy limit ze wszystkich technik, które go mają; bez limitu się nie zużywa.
export async function rewindReads(c,characterId){
 const reset=await c.query(`UPDATE character_technique_books k SET last_read_day=NULL WHERE k.character_id=$1 AND k.last_read_day=${today}
  AND NOT EXISTS(SELECT 1 FROM character_techniques t WHERE t.character_id=k.character_id AND t.technique_id=k.technique_id)`,[characterId]);
 if(!reset.rowCount)throw Error('rewinder_no_limit');
 return {type:'rewind',reset:reset.rowCount};
}
// Zablokowane techniki do okna technik.
export async function lockedTechniques(c,characterId,revisionId){
 const rules=await bookRules(c,revisionId);
 const {rows}=await c.query(`SELECT k.technique_id AS id,d.data->>'name' AS name,d.data->>'description' AS description,k.successes,COALESCE(k.last_read_day=${today},false) AS read_today
  FROM character_technique_books k JOIN content_definitions d ON d.revision_id=$2 AND d.kind='technique' AND d.definition_id=k.technique_id
  WHERE k.character_id=$1 AND NOT EXISTS(SELECT 1 FROM character_techniques t WHERE t.character_id=k.character_id AND t.technique_id=k.technique_id) ORDER BY d.data->>'name'`,[characterId,revisionId]);
 return rows.map(r=>({id:r.id,name:r.name,description:r.description??null,successes:r.successes,reads:bookReads,chancePct:readChance(rules,r.successes),readToday:r.read_today}));
}
