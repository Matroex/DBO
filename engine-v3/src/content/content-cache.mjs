// Pamięć procesu dla treści opublikowanych i archiwalnych rewizji: baza nie pozwala jej zmieniać (migracja 003).
// Klucz zawiera revision_id, więc nowa publikacja nie wymaga czyszczenia. Po migracji, która mimo to zmienia
// opublikowaną treść w miejscu (jak 169), silnik trzeba uruchomić od nowa. Worker walk ma własną pamięć.
const limit=20000;
const cache=new Map();
export function resetContentCache(){cache.clear();catalog={revisionId:null,values:new Map()};}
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

// Rzeczy postaci w walce: walka trzyma wersję treści ze startu, a postać może w jej trakcie dostać coś dodanego później.
// Czego brakuje w revisionId, bierzemy z opublikowanej; lacks pozwala uznać za brak także niepełną definicję.
export async function characterDefinitions(c,revisionId,kind,ids,/** @type {(id:string,data:any)=>boolean} */lacks=()=>false){
 const found=new Map(await revisionDefinitions(c,revisionId,kind,ids));
 const missing=[...new Set(ids)].filter(id=>!found.has(id)||lacks(id,found.get(id)));
 if(!missing.length)return found;
 const published=await publishedRevisionId(c);
 if(published&&published!==revisionId)for(const [id,data] of await revisionDefinitions(c,published,kind,missing))found.set(id,data);
 return found;
}

// Całe katalogi (np. wszystkie przedmioty) są duże, więc trzymamy je tylko dla jednej, ostatnio używanej opublikowanej rewizji.
let catalog={revisionId:null,values:new Map()};
// Id czytamy przy każdym żądaniu, dzięki temu publikację widać od razu. Tylko ono trafia do catalogContent.
export async function publishedRevisionId(c){
 const {rows:[row]}=await c.query("SELECT id FROM content_revisions WHERE status='published'");
 // Tylko tu zmienia się trzymana rewizja: spóźnione żądanie ze starym id nie wyrzuci nowego katalogu.
 if(row&&row.id!==catalog.revisionId)catalog={revisionId:row.id,values:new Map()};
 return row?.id??null;
}
// revisionId pochodzi z publishedRevisionId(), a load() czyta wyłącznie tę rewizję.
export async function catalogContent(revisionId,name,load){
 if(revisionId!==catalog.revisionId)return load();
 const {values}=catalog;
 if(!values.has(name))values.set(name,freeze(await load()));
 return values.get(name);
}
// Wszystkie przedmioty rewizji: Map id → dane definicji.
export function revisionItems(c,revisionId){
 return catalogContent(revisionId,'items',async()=>new Map((await c.query("SELECT definition_id,data FROM content_definitions WHERE revision_id=$1 AND kind='item'",[revisionId])).rows.map(r=>[r.definition_id,r.data])));
}
