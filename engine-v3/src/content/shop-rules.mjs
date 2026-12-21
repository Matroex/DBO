// Handlarze z Panelu Twórcy: towar z cenami oraz to, które przedmioty gracz może sprzedać.
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_shop_rules');};
const itemId=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(v);
const keys=(v,count)=>record(v)&&Object.keys(v).length===count;
const gold=(v,min)=>Number.isSafeInteger(v)&&v>=min&&v<=1e12;

export const emptyShopRules=()=>({traders:[],sale:{}});
export function validateShopRules(data){
 need(keys(data,2)&&Array.isArray(data.traders)&&data.traders.length<=200&&record(data.sale)&&Object.keys(data.sale).length<=5000);
 const traders=new Set();
 for(const t of data.traders){
  need(keys(t,4)&&typeof t.id==='string'&&/^[a-z0-9-]{1,64}$/.test(t.id)&&!traders.has(t.id));traders.add(t.id);
  need(typeof t.name==='string'&&t.name.trim().length>0&&t.name.length<=80&&typeof t.greeting==='string'&&t.greeting.length<=500);
  need(Array.isArray(t.stock)&&t.stock.length<=300);
  const items=new Set();
  for(const row of t.stock){need(keys(row,2)&&itemId(row.itemId)&&gold(row.price,1)&&!items.has(row.itemId));items.add(row.itemId);}
 }
 for(const [id,row] of Object.entries(data.sale))need(itemId(id)&&keys(row,2)&&typeof row.sellable==='boolean'&&gold(row.price,0));
 return structuredClone(data);
}
// Cena sprzedaży jednej sztuki albo null. Ustawienie z panelu ma pierwszeństwo przed przedmiotem.
export function salePrice(rules,id,definition){
 if(!definition||id==='quest-turtle-stone'||id==='kapsula-cc'||id==='skrzynia-postaci')return null;
 const own=Object.hasOwn(rules.sale,id)?rules.sale[id]:null;
 if(own)return own.sellable&&own.price>0?own.price:null;
 return definition.sellable!==false&&Number.isSafeInteger(definition.sell)&&definition.sell>0?definition.sell:null;
}
