// Szybka podróż Magiczną Chmurką. Kolejność map = od najstarszej do najnowszej; czas rośnie z odległością.
export const travelItemIds=['magiczna-chmurka','mroczna-chmurka'];
// Potrzebne do gry, więc posiadacz chmurki może tam lecieć bez wcześniejszych odwiedzin (West City, Teren Zamku Królewskiego).
export const travelCloudMapIds=['west-city','nowa-mapa-8'];
export const travelCategories=['fabularne','gildyjne','miasta','treningowe','expowiska','wylaczona'];
const order=[['island','treningowe'],['forest','expowiska'],['mountain','expowiska'],['stadium','fabularne'],['centralForest','expowiska'],['forestEdge','fabularne'],['highTowerForest','expowiska'],['mountainLake','expowiska'],['mountainTown','miasta'],['metropolis','miasta'],['armyBase','fabularne'],['nowa-mapa-3','expowiska'],['centralSector','expowiska'],['banditLand','expowiska'],['nowa-mapa-4','expowiska'],['nowa-mapa-6','expowiska'],['nowa-mapa-7','expowiska'],['laguna','wylaczona']];
export const legacyTravelRules=()=>({baseSeconds:30,stepSeconds:60,maps:order.map(([mapId,category])=>({mapId,category}))});
const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
export function validateTravelRules(data){
 need(record(data)&&Object.keys(data).length===3&&Array.isArray(data.maps)&&data.maps.length<=500);
 need(Number.isSafeInteger(data.baseSeconds)&&data.baseSeconds>=1&&data.baseSeconds<=86400);
 need(Number.isSafeInteger(data.stepSeconds)&&data.stepSeconds>=0&&data.stepSeconds<=86400);
 const seen=new Set();
 for(const row of data.maps){
  need(record(row)&&Object.keys(row).length===2&&typeof row.mapId==='string'&&row.mapId.length>0&&row.mapId.length<=128&&travelCategories.includes(row.category)&&!seen.has(row.mapId));
  seen.add(row.mapId);
 }
 return structuredClone(data);
}
// Mapy spoza listy (dodane później w kreatorze) są najnowsze i trafiają na koniec jako expowiska.
export function travelOrder(rules,mapIds){
 const listed=rules.maps.filter(r=>mapIds.includes(r.mapId));
 const known=new Set(listed.map(r=>r.mapId));
 return [...listed,...mapIds.filter(id=>!known.has(id)).map(mapId=>({mapId,category:'expowiska'}))].filter(r=>r.category!=='wylaczona');
}
// Sąsiednia lokacja = baseSeconds, każda dalsza +stepSeconds; szybkość ruchu skraca czas (+100% = o połowę).
export function travelSeconds(rules,order,fromId,toId,moveSpeedPct=0){
 const at=id=>Math.max(0,order.findIndex(r=>r.mapId===id));
 const distance=Math.max(1,Math.abs(at(toId)-at(fromId)));
 return Math.max(1,Math.ceil((rules.baseSeconds+(distance-1)*rules.stepSeconds)/(1+Math.max(0,moveSpeedPct)/100)));
}
