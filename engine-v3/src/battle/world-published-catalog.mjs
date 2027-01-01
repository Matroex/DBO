import {builtInMaps} from '../character/built-in-maps.mjs';
import {withLegacyMapArt} from './world-legacy-art.mjs';
import {validateEditableWorld} from './world-map-editor.mjs';


// The staged head is not the live world. Only the nearest approved ancestor is active.
// Rekurencja kończy się na pierwszej zatwierdzonej publikacji, więc koszt nie rośnie z historią.
// Snapshot to cały świat (setki KB), więc przy sprawdzaniu, czy coś się zmieniło, nie pobieramy go.
const activeSql=withSnapshot=>`WITH RECURSIVE lineage AS (
 SELECT p.id,p.revision_id,p.previous_id FROM world_editor_publication_head h JOIN world_editor_publications p ON p.id=h.publication_id WHERE h.singleton=true
 UNION ALL
 SELECT p.id,p.revision_id,p.previous_id FROM lineage l JOIN world_editor_publications p ON p.id=l.previous_id
  WHERE NOT EXISTS (SELECT 1 FROM world_geometry_approvals x WHERE x.publication_id=l.id)
 ) SELECT l.id,l.revision_id,a.approved_map_ids${withSnapshot?',r.snapshot':''} FROM lineage l JOIN world_geometry_approvals a ON a.publication_id=l.id JOIN world_editor_revisions r ON r.id=l.revision_id LIMIT 1`;
export async function readActiveWorldPublication(c){
 const {rows:[row]}=await c.query(activeSql(true));
 return row??null;
}
const keyOf=row=>row?row.id+':'+JSON.stringify(row.approved_map_ids??[]):'initial';
export async function readActiveWorldPublicationHead(c){
 const {rows:[row]}=await c.query(activeSql(false));
 return row??null;
}
// Wynik liczony ze snapshotu żywego świata; snapshot czytamy ponownie dopiero po zmianie publikacji lub jej zatwierdzenia.
export function createPublicationMemo(derive){
 let cached=null;
 return async c=>{
  if(cached&&cached.key===keyOf(await readActiveWorldPublicationHead(c)))return cached.value;
  const row=await readActiveWorldPublication(c);
  cached={key:keyOf(row),value:derive(row)};
  return cached.value;
 };
}
export function createPublishedWorldCatalog(pool,initial){
 let cachedId=null,cachedCatalog=null;
 async function catalog(c){
  if(cachedCatalog){
   if(cachedId===keyOf(await readActiveWorldPublicationHead(c??pool)))return cachedCatalog;
  }
  const row=await readActiveWorldPublication(c??pool),id=keyOf(row);
  const snapshot=validateEditableWorld(row?.snapshot??await initial());
  const maps=new Map(snapshot.maps.map(({geometry,...map})=>[map.id,{map:withLegacyMapArt(map),geometry}]));
  // Planety podboju są wbudowane w kod: nie należą do edytora ani do publikacji świata i zawsze mają zatwierdzoną geometrię.
  const builtIn=new Set();
  for(const entry of builtInMaps()){maps.set(entry.map.id,{map:withLegacyMapArt(entry.map),geometry:entry.geometry});builtIn.add(entry.map.id);}
  const completeFor=(id,g)=>builtIn.has(id)||(row?(row.approved_map_ids??[]).includes(id):g.complete===true);
  const geometryFor=id=>{
   const g=maps.get(id)?.geometry;
   return g?{...structuredClone(g),complete:completeFor(id,g)}:null;
  };
  const next={
   loadMaps:async()=>structuredClone([...maps.values()].map(v=>v.map)),
   // [M22] Same id i nazwy, bez kopiowania map; reviewedOnly pomija mapy bez zatwierdzonej geometrii.
   mapNames:reviewedOnly=>new Map([...maps].filter(([id,{geometry}])=>!reviewedOnly||Boolean(geometry)&&completeFor(id,geometry)).map(([id,{map}])=>[id,map.name??null])),
   loadMap:async(_c,id)=>structuredClone(maps.get(id)?.map??null),
   loadGeometry:async(_c,id)=>geometryFor(id),
   loadMapWithGeometry:async(_c,id)=>maps.has(id)?{...structuredClone(maps.get(id).map),geometry:geometryFor(id)}:null
  };
  cachedId=id;cachedCatalog=next;return next;
 }
 return {
  // Jedno sprawdzenie publikacji na żądanie: kolejne odczyty z widoku nie pytają już bazy.
  open:catalog,
  loadMaps:async(c)=>(await catalog(c)).loadMaps(),
  loadMap:async(c,id)=>(await catalog(c)).loadMap(c,id),
  loadMapWithGeometry:async(c,id)=>(await catalog(c)).loadMapWithGeometry(c,id),
  // Only explicitly approved maps in the active publication enable movement.
  loadGeometry:async(c,id)=>(await catalog(c)).loadGeometry(c,id)
 };
}
