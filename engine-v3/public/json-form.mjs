// Formularz z danych reguł: liczby, teksty, przełączniki, listy i słowniki. Pola odwołujące się
// do katalogu są listą wyboru, więc nie trzeba pisać JSON-a ani przepisywać identyfikatorów.
const labels={maps:'Mapy (od najstarszej do najnowszej)',mapId:'Mapa',category:'Kategoria',baseSeconds:'Czas do sąsiedniej lokacji (s)',stepSeconds:'Za każdą dalszą lokację (s)',containers:'Skrzynie',shop:'Sklep Smoczych Monet',enabled:'Włączone',price:'Cena (Smocze Monety)',itemId:'Przedmiot',quantity:'Ilość',tasks:'Zadania',id:'ID',title:'Nazwa',goals:'Cele',kills:'Pokonane moby',bosses:'Pokonani bossowie',quests:'Ukończone misje',reward:'Nagroda',coins:'Smocze Monety',items:'Przedmioty',completePoints:'Punkty za komplet',displayTarget:'Cel licznika',arena:'Arena',tournament:'Turniej',fightLimit:'Limit pojedynków',refreshLimit:'Limit losowań',cooldownMinutes:'Odnowienie (min)',fameBand:'Próg sławy',fameTransfer:'Transfer sławy',fee:'Wpisowe',goldReward:'Złoto za zwycięstwo',categories:'Kategorie',premium:'Zeni',chest:'Skrzynia',chances:'Szanse bazowe +1…+9 (%)',goldPerStep:'Złoto za krok ulepszenia',endlessPenaltyPerStep:'Kara szansy za poziom powyżej +9 (%)',endlessChanceFloor:'Minimalna szansa powyżej +9 (%)',blockedSlots:'Rodzaje bez ulepszania i jakości',commissionBps:'Prowizja (1000 = 10%)',maxQuantity:'Maks. ilość w ofercie',maxPrice:'Maks. cena'};
const itemKeys=new Set(['itemId','chest']);
export function jsonForm(host,data,{items=[],choices={},onChange=()=>{}}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const button=(text,action)=>{const b=el('button',text);b.type='button';b.onclick=action;return b;};
 const itemSelect=(value,write)=>{
  const s=el('select');s.append(new Option('Wybierz przedmiot',''),...items.map(([id,name])=>new Option(name+' ['+id+']',id)));
  if(value&&!items.some(([id])=>id===value))s.append(new Option(value,value));
  s.value=value??'';s.onchange=()=>write(s.value);return s;
 };
 const blank=sample=>Array.isArray(sample)?[]:sample&&typeof sample==='object'?Object.fromEntries(Object.entries(sample).map(([k,v])=>[k,blank(v)])):typeof sample==='number'?1:typeof sample==='boolean'?false:'';
 function render(){host.replaceChildren(node(data,[],(value)=>{data=value;}));}
 const changed=()=>onChange(data);
 const choiceSelect=(options,value,write)=>{
  const s=el('select');s.append(new Option('Wybierz',''),...options.map(([id,name])=>new Option(name,id)));
  if(value&&!options.some(([id])=>id===value))s.append(new Option(value,value));
  s.value=value??'';s.onchange=()=>{write(s.value);changed();};return s;
 };
 function field(parent,key,value,write,path){
  const wrap=el(value&&typeof value==='object'?'fieldset':'label');
  wrap.append(el(value&&typeof value==='object'?'legend':'span',labels[key]??key));
  wrap.append(itemKeys.has(key)?itemSelect(value,v=>{write(v);changed();}):choices[key]?choiceSelect(choices[key],value,write):node(value,[...path,key],write));
  parent.append(wrap);return wrap;
 }
 function node(value,path,write){
  if(Array.isArray(value)){
   const box=el('div');
   value.forEach((entry,i)=>{
    const row=el('div');row.className='fields';
    if(entry&&typeof entry==='object')row.append(node(entry,[...path,i],v=>value[i]=v));
    else field(row,'#'+(i+1),entry,v=>value[i]=v,path);
    if(entry?.mapId!==undefined&&i)row.append(button('↑ Wyżej',()=>{value.splice(i-1,2,value[i],value[i-1]);changed();render();}));
    row.append(button('Usuń',()=>{value.splice(i,1);changed();render();}));box.append(row);
   });
   box.append(button('Dodaj pozycję',()=>{value.push(value.length?blank(value[0]):path.at(-1)==='blockedSlots'?'':{itemId:'',quantity:1});changed();render();}));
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
