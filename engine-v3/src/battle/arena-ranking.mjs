// Miejsca pokazywane na arenie. Kolejność wszystkich postaci (sława, poziom, nazwa, id) leży w pamięci procesu,
// więc otwarcie areny nie sortuje całej tabeli. Postacie z jednej odpowiedzi są porównywane na świeżych danych,
// a cudze walki, nowe i usunięte postacie spoza niej przesuwają miejsce najpóźniej po arenaRankingTtlMs.
export const arenaRankingTtlMs=30_000;
/** @typedef {{id:string,name:string,level:number,fame:string}} Ranked */
/** @typedef {{fame:bigint,level:number,nameOrder:number}} Key */
/** @typedef {Key&{name:string,position:number}} Entry */
/** @typedef {{entries:Entry[],byId:Map<string,Entry>}} Order */
/** @type {WeakMap<object,{startedAt:number,order:Promise<Order>}>} */
const cache=new WeakMap();

/** @param {Key} a @param {Key} b */
const before=(a,b)=>a.fame!==b.fame?a.fame>b.fame:a.level!==b.level?a.level>b.level:a.nameOrder<b.nameOrder;

/** @param {any} c @returns {Promise<Order>} */
async function readOrder(c){
 // lower(name) porównuje baza (jej collation), dlatego kolejność nazw przychodzi jako liczba.
 const {rows}=await c.query(`SELECT c.id,c.name,c.level,COALESCE(m.value,500)::text AS fame,row_number() OVER(ORDER BY lower(c.name),c.id)::int AS name_order FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' WHERE c.deleted_at IS NULL ORDER BY COALESCE(m.value,500) DESC,c.level DESC,name_order`);
 const entries=rows.map((/** @type {any} */r,/** @type {number} */position)=>({name:r.name,level:r.level,fame:BigInt(r.fame),nameOrder:r.name_order,position}));
 return {entries,byId:new Map(rows.map((/** @type {any} */r,/** @type {number} */i)=>[r.id,entries[i]]))};
}

/** Wspólny odczyt dla współbieżnych żądań; nowy, gdy zapisany zaczął się przed `since`.
 * @param {object} pool @param {any} c @param {number} since */
function sharedOrder(pool,c,since){
 let held=cache.get(pool);
 if(!held||held.startedAt<=since){
  const next={startedAt:performance.now(),order:readOrder(c)};
  next.order.catch(()=>{if(cache.get(pool)===next)cache.delete(pool);});
  cache.set(pool,held=next);
 }
 return held.order;
}

/**
 * @param {object} pool klucz pamięci podręcznej
 * @param {any} c klient, który odczytał `rows`
 * @param {Ranked[]} rows świeże dane pokazywanych postaci
 * @returns {Promise<Map<string,string>>} id → miejsce
 */
export async function arenaRanks(pool,c,rows){
 const readAt=performance.now();
 let order=await sharedOrder(pool,c,readAt-arenaRankingTtlMs);
 // Nowa albo przemianowana postać: zapisana kolejność nazw jej nie zna.
 if(rows.some(r=>order.byId.get(r.id)?.name!==r.name))order=await sharedOrder(pool,c,readAt);
 const {entries,byId}=order;
 const shown=rows.map(r=>({id:r.id,fame:BigInt(r.fame),level:r.level,nameOrder:byId.get(r.id)?.nameOrder??Infinity}));
 const stale=rows.flatMap(r=>byId.get(r.id)?.position??[]);
 return new Map(shown.map(key=>{
  let low=0,high=entries.length;
  while(low<high){const middle=(low+high)>>1;if(before(entries[middle],key))low=middle+1;else high=middle;}
  const others=low-stale.filter(position=>position<low).length;
  return [key.id,String(1+others+shown.filter(other=>before(other,key)).length)];
 }));
}
