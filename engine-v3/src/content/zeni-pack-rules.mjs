// Pakiety Zeni sprzedawane za pieniądze (Stripe). Cena w groszach; sprzedaż domyślnie wyłączona.
export const zeniRuleId='zeni_packs';
export const emptyZeniRules=()=>({enabled:false,packs:[]});
// 2 zł to najmniejsza płatność BLIK; górne granice chronią przed literówką w kreatorze.
export const minPrice=200,maxPrice=1000000,maxZeni=1000000;
const whole=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
export function validateZeniRules(data){
 const ok=data&&typeof data.enabled==='boolean'&&Array.isArray(data.packs)&&data.packs.length<=12&&Object.keys(data).length===2
  &&data.packs.every(p=>p&&Object.keys(p).length===3&&typeof p.id==='string'&&/^[a-z0-9-]{1,40}$/.test(p.id)&&whole(p.zeni,1,maxZeni)&&whole(p.price,minPrice,maxPrice))
  &&new Set(data.packs.map(p=>p.id)).size===data.packs.length
  &&(!data.enabled||data.packs.length>0);
 if(!ok)throw Error('invalid_content_definition');
 return data;
}
