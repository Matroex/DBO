// Pamięć procesu dla treści opublikowanych i archiwalnych rewizji: baza nie pozwala jej zmieniać (migracja 003).
// Klucz zawiera revision_id, więc nowa publikacja nie wymaga czyszczenia. Po migracji, która mimo to zmienia
// opublikowaną treść w miejscu (jak 169), silnik trzeba uruchomić od nowa. Worker walk ma własną pamięć.
const limit=20000;
const cache=new Map();
export function resetContentCache(){cache.clear();}
// Zapamiętane obiekty są wspólne dla wszystkich walk, więc próba zmiany ma kończyć się błędem.
export function freeze(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  Object.freeze(value);
  for(const child of value instanceof Map?value.values():Object.values(value))freeze(child);
 }
 return value;
}
function remember(key,value){
 if(cache.size>=limit)cache.delete(cache.keys().next().value);
 cache.set(key,freeze(value));
}
// Status sprawdzamy przed odczytem treści: szkicu nie zapamiętujemy.
async function immutable(c,revisionId){
 const {rows:[row]}=await c.query('SELECT status FROM content_revisions WHERE id=$1',[revisionId]);
 return row?.status==='published'||row?.status==='archived';
}
// Wynik load() (np. sprawdzone reguły) dla jednej rewizji. Bez rewizji („aktualna opublikowana”) nic nie pamiętamy.
export async function revisionContent(c,revisionId,name,load){
 if(!revisionId)return load();
 const key=revisionId+'\0'+name;
 if(cache.has(key))return cache.get(key);
 const keep=await immutable(c,revisionId),value=await load();
 if(keep)remember(key,value);
 return value;
}
// Definicje po identyfikatorach: brakujące w pamięci dobieramy jednym zapytaniem. Zwraca Map tylko z istniejącymi.
export async function revisionDefinitions(c,revisionId,kind,ids){
 const found=new Map(),missing=[];
 for(const id of new Set(ids)){
  const key=revisionId+'\0'+kind+'\0'+id;
  if(!cache.has(key))missing.push(id);
  else if(cache.get(key)!==null)found.set(id,cache.get(key));
 }
 if(!missing.length)return found;
 const keep=await immutable(c,revisionId);
 const {rows}=await c.query('SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind=$2 AND definition_id=ANY($3::text[])',[revisionId,kind,missing]);
 const loaded=new Map(rows.map(r=>[r.definition_id,r.data]));
 for(const id of missing){
  if(loaded.has(id))found.set(id,loaded.get(id));
  if(keep)remember(revisionId+'\0'+kind+'\0'+id,loaded.get(id)??null);
 }
 return found;
}
