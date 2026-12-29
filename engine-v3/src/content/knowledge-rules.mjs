// Ustawienia Bazy wiedzy (combat_rules „knowledge”): słowa zamiast szans, opisy działów i ukryte rzeczy.
// Plik czyta też kreator w przeglądarce. Bez definicji w treści obowiązują wartości domyślne.
export const knowledgeRuleId='knowledge';
export const sectionTexts=['items','enemies','common','races','techniques','bonuses'];
// Warstwy łupu wspólnego dla wielu potworów: klucz źródła to „common:<warstwa>”.
export const commonLayers=Object.freeze({
 world:'Wspólna tabela potworów',hidden:'Ukryty łup potworów',particles:'Cząsteczki',miniature:'Miniaturowe Smocze Kule',chests:'Szkatułki i klucze',cards:'Karty DBOIdle'
});
export const defaultKnowledgeRules=()=>({
 words:[{name:'często',min:1},{name:'rzadko',min:0.01},{name:'bardzo rzadko',min:0.001},{name:'mega rzadko',min:0}],
 texts:Object.fromEntries(sectionTexts.map(k=>[k,''])),
 hiddenItems:[],hiddenEnemies:[],hiddenSources:[],overrides:[]
});
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const need=ok=>{if(!ok)throw Error('invalid_content_definition');};
const text=(v,max,min=1)=>typeof v==='string'&&v.length<=max&&v.trim().length>=min;
const key=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,191}$/.test(v);
const list=(v,max,check)=>{need(Array.isArray(v)&&v.length<=max);v.forEach(x=>need(check(x)));};
export function validateKnowledgeRules(data){
 // „bonuses” i „order” doszły później: opublikowana starsza wersja ich nie ma.
 need(record(data)&&record(data.texts)&&Object.keys(data).filter(k=>k!=='bonuses'&&k!=='order').length===6);
 if(data.bonuses!==undefined){
  need(record(data.bonuses)&&Object.keys(data.bonuses).length<=500);
  for(const [id,c] of Object.entries(data.bonuses))need(key(id)&&record(c)&&Object.entries(c).every(([k,v])=>k==='name'?text(v,60,0):k==='text'?text(v,600,0):k==='hidden'&&typeof v==='boolean'));
 }
 if(data.order!==undefined)list(data.order,500,key);
 need(Object.entries(data.texts).every(([k,v])=>sectionTexts.includes(k)&&text(v,2000,0)));
 need(Array.isArray(data.words)&&data.words.length>=1&&data.words.length<=10);
 // Progi malejąco, ostatni od zera: każda szansa dostaje dokładnie jedno słowo.
 data.words.forEach((w,i)=>need(record(w)&&Object.keys(w).length===2&&text(w.name,40)&&typeof w.min==='number'&&w.min>=0&&w.min<=100&&(!i||w.min<data.words[i-1].min)));
 need(data.words.at(-1).min===0&&new Set(data.words.map(w=>w.name)).size===data.words.length);
 list(data.hiddenItems,2000,key);
 list(data.hiddenEnemies,2000,key);
 list(data.hiddenSources,2000,x=>record(x)&&Object.keys(x).length===2&&key(x.source)&&(x.item===''||key(x.item)));
 list(data.overrides,2000,x=>record(x)&&Object.keys(x).length===3&&key(x.source)&&key(x.item)&&data.words.some(w=>w.name===x.word));
 return structuredClone(data);
}
// Zaokrąglenie usuwa błąd mnożenia na granicy progu (np. 10% × 10% to dokładnie 1%).
export const chanceWord=(words,pct)=>words.find(w=>Number(pct.toPrecision(10))>=w.min)?.name??words.at(-1).name;
