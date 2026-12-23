// Przemiany to techniki pasywne (kind: 'transformation'): gracz je włącza na pewien czas i zmieniają wygląd postaci.
// Techniki aktywne (np. Fala Uderzeniowa) używa się jednorazowo z czasem odnowienia. formId odpowiada wyglądowi w public/world-forms.mjs.
export const transformationForms=Object.freeze([
 {id:'potential',name:'Wydobyty potencjał'},{id:'mystic',name:'Forma Mystic'},{id:'beast',name:'Beast Form'},
 {id:'frost1',name:'Forma Demona 1'},{id:'frost2',name:'Forma Demona 2'},{id:'frost3',name:'Forma Demona 3'},
 {id:'frost4',name:'Golden Form'},{id:'frost5',name:'Black Form'},
 {id:'kaioken',name:'Kaioken'},{id:'ssj',name:'Super Saiyan'},{id:'ssj2',name:'Super Saiyan 2'},{id:'ssj3',name:'Super Saiyan 3'},
 {id:'ssj4',name:'Super Saiyan 4'},{id:'ssj-god',name:'SSJ God',divine:true},{id:'ssjb',name:'Super Saiyan Blue',divine:true},{id:'ssjb-kaioken',name:'SSJB z Kaiokenem',divine:true},{id:'ssjb-perfect',name:'Perfect SSB',divine:true},
 {id:'ultra-instinct',name:'Ultra Instynkt',divine:true},{id:'ultra-ego',name:'Ultra Ego'},
 {id:'namek-giant',name:'Powiększenie'},{id:'namek-pakt-rasy',name:'Pakt Rasy'},{id:'namek-pakt-krwi',name:'Pakt Krwi'},{id:'namek-pakt-wyniesienia',name:'Pakt Wyniesienia'},{id:'namek-pakt-smoka',name:'Pakt Smoka'},
 {id:'buu-kai',name:'Postać Boga Światów'},{id:'buu-fuzja',name:'Postać Fuzyjna'},{id:'buu-mystic',name:'Postać Mystic'},{id:'buu-pierwotna',name:'Postać Pierwotna'},{id:'buu-ssj',name:'Postać Super Saiyana'}
]);
// [b] Aktywna forma wzmacnia Boską technikę (% do jej obrażeń), wg poziomu formy 1…5.
const divineTechniquePct={'ssj-god':[10,20,30,40,50],ssjb:[20,40,60,80,100],'ssjb-kaioken':[100,100,100,100,100],'ssjb-perfect':[100,100,100,100,100]};
export function withDivineTechniqueBonus(formId,level,effects){
 const pct=divineTechniquePct[formId]?.[Math.min(5,Math.max(1,level))-1];
 return pct?{...effects,divineTechPct:{pct}}:effects;
}
