// Formularz z danych reguł: liczby, teksty, przełączniki, listy i słowniki. Pola odwołujące się
// do katalogu są listą wyboru, więc nie trzeba pisać JSON-a ani przepisywać identyfikatorów.
import {multiButton,listLimits} from './creator-multi.mjs';
const labels={containers:'Skrzynie',shop:'Sklep Smoczych Monet',enabled:'Włączone',price:'Cena (Smocze Monety)',itemId:'Przedmiot',quantity:'Ilość',tasks:'Zadania',id:'ID',title:'Nazwa',goals:'Cele',kills:'Pokonane moby',bosses:'Pokonani bossowie',quests:'Ukończone misje',reward:'Nagroda',coins:'Smocze Monety',items:'Przedmioty',completePoints:'Punkty za komplet',displayTarget:'Cel licznika',arena:'Arena',tournament:'Turniej',pvp:'PvP na mapie',zenkaiBoostPerLevel:'Zenkai Boost: mnożnik × poziom zwycięzcy',fightLimit:'Limit pojedynków',refreshLimit:'Limit losowań',cooldownMinutes:'Odnowienie (min)',fameBand:'Próg sławy',fameTransfer:'Transfer sławy',fee:'Wpisowe',goldReward:'Złoto za zwycięstwo',categories:'Kategorie',premium:'Zeni',chest:'Skrzynia',chances:'Szanse bazowe +1…+9 (%)',goldPerStep:'Złoto za krok ulepszenia',endlessPenaltyPerStep:'Kara szansy za poziom powyżej +9 (%)',endlessChanceFloor:'Minimalna szansa powyżej +9 (%)',blockedSlots:'Rodzaje bez ulepszania i jakości',commissionBps:'Prowizja (1000 = 10%)',maxQuantity:'Maks. ilość w ofercie',maxPrice:'Maks. cena',maxHours:'Najdłuższa wspinaczka (godziny, 1–24)',groups:'Grupy mobów na 1. piętrze',groupsEveryFloors:'Co tyle pięter dochodzi grupa',mobsPerGroup:'Mobów w grupie (1–3)',mob:'Strażnik Wieży (moby)',boss:'Strażnik Piętra (boss)',strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',attack:'Atak',defense:'Obrona',hp:'HP',floorGrowthPct:'Wzrost na piętro (%)',groupGrowthPct:'Wzrost na grupę w piętrze (%)',bossHealPct:'Regeneracja bossa (% maks. HP)',bossHealSeconds:'Regeneracja bossa co (s)',bossHiddenDropBonusPct:'Ukryty drop z bossa: większa szansa o (%)',resetZeni:'Koszt resetu (Zeni)',zenkaiPerLevel:'Zenkai za piętro × poziom postaci',techniques:'Techniki bossów',fromFloor:'Od piętra',toFloor:'Do piętra',everySeconds:'Co ile sekund',attacks:'Techniki (na zmianę)',level:'Poziom techniki (1–5)',powerPct:'Siła techniki (% ataku i KI bossa)',drops:'Listy dropu dla pięter (puste = jak moby o podobnym poziomie)',chancePct:'Szansa (%)',rewards:'Nagrody za piętra',floor:'Piętro',gold:'Złoto',zeni:'Zeni'};
const itemKeys=new Set(['itemId','chest','rawId','deadId','friedId']);
// choices: klucz → [[wartość,nazwa]] jako lista wyboru. fixed: klucze list o stałej długości (bez dodawania i usuwania).
export function jsonForm(host,data,{items=[],names={},onChange=()=>{},templates={},choices={},fixed=new Set()}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const button=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=action;return b;};
 const itemSelect=(value,write)=>{
  const s=el('select');s.append(new Option('Wybierz przedmiot',''),...items.map(([id,name])=>new Option(name+' ['+id+']',id)));
  if(value&&!items.some(([id])=>id===value))s.append(new Option(value,value));
  s.value=value??'';s.onchange=()=>write(s.value);return s;
 };
 const blank=sample=>Array.isArray(sample)?[]:sample&&typeof sample==='object'?Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,blank(v)])):typeof sample==='number'?1:typeof sample==='boolean'?false:'';
 const choiceSelect=(list,value,write)=>{
  const s=el('select');s.append(...list.map(([id,name])=>new Option(name,id)));s.value=value??'';s.onchange=()=>{write(s.value);changed();};return s;
 };
 function render(){host.replaceChildren(node(data,[],(value)=>{data=value;}));}
 const changed=()=>onChange(data);
 function field(parent,key,value,write,path){
  const wrap=el(value&&typeof value==='object'?'fieldset':'label');
  wrap.append(el(value&&typeof value==='object'?'legend':'span',names[key]??labels[key]??key));
  wrap.append(choices[key]?choiceSelect(choices[key],value,write):itemKeys.has(key)?itemSelect(value,v=>{write(v);changed();}):node(value,[...path,key],write));
  parent.append(wrap);return wrap;
 }
 // Listy pozycji z przedmiotem: wybór wielu naraz z jedną wartością każdej liczby. Puste teksty (np. jakość) pomijamy.
 const limitOf=path=>path.at(-2)==='containers'?listLimits.container:
  ({mob:listLimits.towerDrops,boss:listLimits.towerDrops,contents:listLimits.highTower,shell:listLimits.fishingShell,baits:listLimits.fishingBaits,
   items:path.at(-2)==='reward'?listLimits.dailyRewardItems:listLimits.towerRewardItems})[path.at(-1)]??Infinity;
 // Procenty 0–100, reszta liczb na liście przedmiotów to liczby całkowite od 1.
 const bounds=key=>key.endsWith('Pct')?{min:0,max:100}:{min:1,step:1,...key==='quantity'&&{max:1000000}};
 function many(value,fresh,path){
  return multiButton(()=>{
   const sample=Object.entries(fresh()).filter(([key,v])=>key!=='itemId'&&v!=='');
   return {options:items,taken:value.map(r=>r.itemId),limit:limitOf(path)-value.length,
    fields:sample.filter(([,v])=>typeof v==='number').map(([key,v])=>({key,label:names[key]??labels[key]??key,value:v,...bounds(key)})),
    add:(ids,values)=>{value.push(...ids.map(itemId=>({itemId,...Object.fromEntries(sample),...values})));changed();render();}};
  });
 }
 function node(value,path,write){
  if(Array.isArray(value)){
   const box=el('div');
   value.forEach((entry,i)=>{
    const row=el('div');row.className='fields';
    if(fixed.has(path.at(-1)))row.append(el('strong','Węzeł '+(i+1)));
    if(entry&&typeof entry==='object')row.append(node(entry,[...path,i],v=>value[i]=v));
    else field(row,'#'+(i+1),entry,v=>value[i]=v,path);
    if(!fixed.has(path.at(-1)))row.append(button('Usuń',()=>{value.splice(i,1);changed();render();}));box.append(row);
   });
   const fresh=()=>templates[path.at(-1)]?structuredClone(templates[path.at(-1)]):value.length?blank(value[0]):path.at(-1)==='blockedSlots'?'':{itemId:'',quantity:1};
   if(!fixed.has(path.at(-1))){
    box.append(button('Dodaj pozycję',()=>{value.push(fresh());changed();render();}));
    if(Object.hasOwn(Object(fresh()),'itemId'))box.append(many(value,fresh,path));
   }
   return box;
  }
  if(value&&typeof value==='object'){
   const box=el('div');box.className='fields';
   // Słownik skrzyń: klucze to ID przedmiotów, można je dodawać i usuwać.
   const dictionary=path.at(-1)==='containers';
   for(const [key,child] of Object.entries(value)){
    const wrap=field(box,key,child,v=>value[key]=v,path);
    if(dictionary){wrap.querySelector('legend').textContent=(items.find(([id])=>id===key)?.[1]??key)+' ['+key+']';wrap.append(button('Usuń skrzynię',()=>{delete value[key];changed();render();}));}
   }
   if(dictionary){let next='';box.append(itemSelect('',v=>next=v),button('Dodaj skrzynię',()=>{if(next&&!Object.hasOwn(value,next)){value[next]=[{itemId:'',quantity:1}];changed();render();}}));}
   return box;
  }
  const input=el('input');
  input.type=typeof value==='boolean'?'checkbox':typeof value==='number'?'number':'text';
  if(typeof value==='boolean'){input.checked=value;input.onchange=()=>{write(input.checked);changed();};}
  else{input.value=value??'';if(typeof value==='number')input.step='any';input.oninput=()=>{write(typeof value==='number'?input.valueAsNumber:input.value);changed();};}
  return input;
 }
 render();
 return ()=>data;
}
