// Kowale z Panelu Twórcy: rozmowa każdego kowala i jedna wspólna wymiana smoczego pyłu.
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_forge_rules');};
const keys=(v,count)=>record(v)&&Object.keys(v).length===count;
const text=(v,max)=>typeof v==='string'&&v.length<=max;
const whole=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;

export const defaultGreeting='Witaj, jestem najlepszym kowalem w tym mieście, jeżeli zapłacisz mi odpowiednią cenę, jestem w stanie wymienić z tobą trochę smoczego pyłu.';
// rate: ile sztuk pyłu z poprzedniego poziomu daje 1 sztukę; gold: opłata za 1 otrzymaną sztukę.
export const emptyForgeRules=()=>({smiths:[],tiers:[
 {itemId:'dragon-ball-dust',label:'Żółty',rate:1,gold:0},
 {itemId:'dragon-ball-dust-common',label:'Szary',rate:100,gold:100},
 {itemId:'dragon-ball-dust-rare',label:'Zielony',rate:100,gold:500},
 {itemId:'dragon-ball-dust-epic',label:'Czarny',rate:100,gold:2000}]});

export function validateForgeRules(data){
 need(keys(data,2)&&Array.isArray(data.smiths)&&data.smiths.length<=200&&Array.isArray(data.tiers)&&data.tiers.length===4);
 const smiths=new Set();
 for(const s of data.smiths){
  need(keys(s,3)&&typeof s.id==='string'&&/^[a-z0-9-]{1,64}$/.test(s.id)&&!smiths.has(s.id));smiths.add(s.id);
  need(text(s.name,80)&&s.name.trim().length>0&&text(s.greeting,500));
 }
 const items=new Set();
 for(const t of data.tiers){
  need(keys(t,4)&&typeof t.itemId==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,127}$/i.test(t.itemId)&&!items.has(t.itemId));items.add(t.itemId);
  need(text(t.label,30)&&t.label.trim().length>0&&whole(t.rate,1,10000)&&whole(t.gold,0,1e12));
 }
 return structuredClone(data);
}
// Koszt `quantity` sztuk poziomu `to` płaconych pyłem poziomu `from`; tylko w górę, inaczej null.
export function exchangeCost(rules,from,to,quantity){
 if(!(Number.isInteger(from)&&Number.isInteger(to)&&from>=0&&to>from&&to<rules.tiers.length))return null;
 let dust=BigInt(quantity);
 for(let i=from+1;i<=to;i++)dust*=BigInt(rules.tiers[i].rate);
 return {dust,gold:BigInt(rules.tiers[to].gold)*BigInt(quantity)};
}
