// Panel „World Bossy” w kreatorze: bossowie, łup z wagami, mapy i czasy (combat_rules/world_bosses).
import {validateWorldBosses,validateGroupBosses,groupBossDefaults,groupBossStats,worldBossDefaults,essenceTiers,maxBossLoot,bossPortrait} from './world-boss-rules.mjs';
import {multiButton} from './creator-multi.mjs';
const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const tierNames={uncommon:'Zwyczajna',rare:'Rzadka',epic:'Epicka',legendary:'Legendarna',mythic:'Mityczna'};
function formTools(ctx,touch,rerender){
 function field(host,label,value,change,attrs={}){
  const wrap=make('label',label),input=make('input');Object.assign(input,attrs);input.value=value;input.disabled=ctx.locked();
  input.oninput=()=>{change(input.type==='number'?input.valueAsNumber:input.value);touch();};
  wrap.append(input);host.append(wrap);return input;
 }
 function pick(host,label,value,options,change){
  const wrap=make('label',label),select=make('select');
  select.replaceChildren(...options.map(([v,t])=>new Option(t,v)));
  // Zapisana wartość spoza listy zostaje widoczna, zamiast po cichu zmienić się na pierwszą.
  if(value&&!options.some(([v])=>v===value))select.append(new Option(value+' (brak)',value));
  select.value=value;select.disabled=ctx.locked();select.onchange=()=>{change(select.value);touch();};
  wrap.append(select);host.append(wrap);return select;
 }
 const button=(text,action)=>{const b=make('button',text);b.type='button';b.disabled=ctx.locked();b.onclick=()=>{action();touch();rerender();};return b;};
 return {field,pick,button,rerender};
}
// Wybór map i tabela łupu z wagami: wspólne dla zwykłych i światowych bossów.
function mapsAndLoot(ctx,boss,{field,pick,button,touch,rerender}){
 const number={type:'number',step:'any',min:'0'};
 const maps=make('details');maps.append(make('summary','Mapy: '+(boss.maps.length?boss.maps.length+' wybranych':'wszystkie dostępne')));
 const grid=make('div');grid.className='fields';
 for(const [id,name] of ctx.maps()){
  const wrap=make('label'),box=make('input');box.type='checkbox';box.checked=boss.maps.includes(id);box.disabled=ctx.locked();
  box.onchange=()=>{boss.maps=box.checked?[...boss.maps,id]:boss.maps.filter(m=>m!==id);maps.firstChild.textContent='Mapy: '+(boss.maps.length?boss.maps.length+' wybranych':'wszystkie dostępne');touch();};
  wrap.append(box,document.createTextNode(name));grid.append(wrap);
 }
 maps.append(grid);
 const total=boss.loot.reduce((n,r)=>n+(Number(r.weight)||0),0);
 const table=make('table'),head=make('tr');head.append(...['Przedmiot','Waga','Szansa w losowaniu','Sztuk',''].map(t=>make('th',t)));table.append(head);
 const items=ctx.items();
 boss.loot.forEach((row,i)=>{
  const tr=make('tr'),cells=Array.from({length:5},()=>make('td'));tr.append(...cells);table.append(tr);
  pick(cells[0],'',row.itemId,items,v=>row.itemId=v).setAttribute('aria-label','Przedmiot '+(i+1));
  field(cells[1],'',row.weight,v=>row.weight=v,number).setAttribute('aria-label','Waga '+(i+1));
  cells[2].textContent=total?(100*row.weight/total).toFixed(2)+'%':'—';
  field(cells[3],'',row.quantity,v=>row.quantity=v,{type:'number',min:'1',step:'1'}).setAttribute('aria-label','Sztuk '+(i+1));
  cells[4].append(button('Usuń',()=>boss.loot.splice(i,1)));
 });
 const add=button('+ Dodaj do łupu',()=>boss.loot.push({itemId:items[0]?.[0]??'',weight:1,quantity:1}));
 add.disabled||=boss.loot.length>=maxBossLoot;
 const many=multiButton(()=>({options:items,taken:boss.loot.map(r=>r.itemId),limit:maxBossLoot-boss.loot.length,
  fields:[{key:'weight',label:'Waga (szansa)',value:1,min:0.000001},{key:'quantity',label:'Sztuk',value:1,min:1,step:1}],
  add:(ids,{weight,quantity})=>{boss.loot.push(...ids.map(itemId=>({itemId,weight,quantity})));touch();rerender();}}));
 many.disabled=add.disabled;
 const adds=make('div');adds.className='bar';adds.append(add,many);
 return {maps,table,add:adds};
}
export function createBossPanel(ctx){
 const {el}=ctx;let working=null,dirty=false,selected=0;
 const touch=()=>{dirty=true;ctx.onDirty();buttons();};
 function buttons(){el('bossSave').disabled=ctx.locked()||!dirty;el('bossDiscard').disabled=ctx.isBusy()||!dirty;}
 const {field,pick,button,rerender}=formTools(ctx,touch,()=>render());
 const number={type:'number',step:'any',min:'0'};
 function render(){
  const root=el('bossEditor');root.replaceChildren();buttons();
  if(!working){root.append(make('p','Brak zasad World Bossów w tej wersji treści (uruchom migracje).'));return;}
  const general=make('div');general.className='fields';
  field(general,'Czas na jednej mapie (min)',working.roamMinutes,v=>working.roamMinutes=v,number);
  field(general,'Przerwa przegranego (s)',working.lossCooldownSeconds,v=>working.lossCooldownSeconds=v,number);
  field(general,'Przewaga bossa nad graczem (%)',working.strengthPct,v=>working.strengthPct=v,number);
  field(general,'Losowań z listy łupu',working.lootRolls,v=>working.lootRolls=v,number);
  for(const tier of essenceTiers)field(general,'Szansa: '+tierNames[tier]+' esencja (%)',working.essenceChances[tier],v=>working.essenceChances[tier]=v,number);
  const list=make('div');list.className='bar';
  const chooser=make('select');chooser.replaceChildren(...working.bosses.map((b,i)=>new Option(b.name||'(bez nazwy)',String(i))));
  chooser.value=String(selected);chooser.setAttribute('aria-label','Boss');chooser.onchange=()=>{selected=Number(chooser.value);render();};
  list.append(chooser,button('+ Nowy boss',()=>{
   let n=working.bosses.length+1;while(working.bosses.some(b=>b.id==='boss-'+n))n++;
   working.bosses.push({id:'boss-'+n,name:'Nowy boss',image:'assets/ui/moby/przeciwnik-domyslny.webp',essence:ctx.essences()[0]?.[0]??'',level:1,respawnMinutes:360,maps:[],loot:[]});selected=working.bosses.length-1;
  }));
  root.append(general,list);
  const boss=working.bosses[selected];
  if(!boss)return;
  list.append(button('Usuń tego bossa',()=>{working.bosses.splice(selected,1);selected=0;}));
  const own=make('div');own.className='fields';
  field(own,'Nazwa',boss.name,v=>boss.name=v,{maxLength:100});
  field(own,'Poziom (tylko do wyświetlenia)',boss.level??1,v=>boss.level=v,{type:'number',min:'1',step:'1'});
  field(own,'Odnowienie po pokonaniu (min)',boss.respawnMinutes,v=>boss.respawnMinutes=v,number);
  pick(own,'Esencja w łupie',boss.essence,ctx.essences(),v=>boss.essence=v);
  const image=field(own,'Grafika (ścieżka)',boss.image,v=>boss.image=v,{maxLength:200});
  const upload=make('label','Wgraj PNG'),file=make('input');file.type='file';file.accept='image/png';file.disabled=ctx.locked();
  file.onchange=()=>void ctx.run(async()=>{boss.image=await ctx.upload(file.files[0]);touch();render();});
  upload.append(file);own.append(upload,button('Grafika z nazwy',()=>{boss.image=bossPortrait(boss.name);image.value=boss.image;}));
  const {maps,table,add}=mapsAndLoot(ctx,boss,{field,pick,button,touch,rerender});
  root.append(own,maps,make('h3','Łup ('+boss.loot.length+'/'+maxBossLoot+')'),table,add);
 }
 function load(){const data=ctx.def()?.data;working=data?structuredClone({...worldBossDefaults,...data}):null;selected=0;dirty=false;render();}
 el('bossDiscard').onclick=()=>{load();ctx.onDirty();};
 el('bossSave').onclick=()=>void ctx.run(async()=>{
  try{validateWorldBosses(working);}catch{ctx.status('Błąd: sprawdź nazwy, grafiki, wagi (większe od zera) i liczby w panelu World Bossy.');return;}
  await ctx.save(ctx.def(),working);load();ctx.status('Zapisano World Bossów w szkicu.');
 });
 // Po zmianie dostępności edycji przebudowujemy pola tylko, gdy blokada faktycznie się zmieniła.
 let lockedWas=null;
 return {load,controls:()=>{if(lockedWas!==ctx.locked()){lockedWas=ctx.locked();render();}else buttons();},isDirty:()=>dirty};
}

const statNames={hp:'HP',attack:'Atak',defense:'Obrona',speed:'Szybkość',intelligence:'Inteligencja',critChance:'Szansa na krytyk (%)',critDamage:'Obrażenia krytyczne (%)',armorPenetration:'Przebicie pancerza (%)',criticalDamageReduction:'Redukcja krytyków (%)',techniqueReductionPct:'Redukcja technik (%)'};
// Panel „Światowe World Bossy” (combat_rules/group_bosses).
export function createGroupBossPanel(ctx){
 const {el}=ctx;let working=null,dirty=false,selected=0,lockedWas=null;
 const touch=()=>{dirty=true;ctx.onDirty();buttons();};
 function buttons(){el('groupBossSave').disabled=ctx.locked()||!dirty;el('groupBossDiscard').disabled=ctx.isBusy()||!dirty;}
 const {field,pick,button,rerender}=formTools(ctx,touch,()=>render());
 const number={type:'number',step:'any',min:'0'};
 function render(){
  const root=el('groupBossEditor');root.replaceChildren();buttons();
  if(!working){root.append(make('p','Brak zasad Światowych World Bossów w tej wersji treści (uruchom migracje).'));return;}
  const list=make('div');list.className='bar';
  const chooser=make('select');chooser.replaceChildren(...working.bosses.map((b,i)=>new Option(b.name||'(bez nazwy)',String(i))));
  chooser.value=String(selected);chooser.setAttribute('aria-label','Światowy boss');chooser.onchange=()=>{selected=Number(chooser.value);render();};
  list.append(chooser,button('+ Nowy boss',()=>{
   let n=working.bosses.length+1;while(working.bosses.some(b=>b.id==='swiatowy-'+n))n++;
   working.bosses.push({...groupBossDefaults,id:'swiatowy-'+n,name:'Nowy boss',image:'assets/ui/moby/przeciwnik-domyslny.webp',stats:{...Object.fromEntries(groupBossStats.map(k=>[k,0])),hp:100000,attack:1000},maps:[],loot:[]});selected=working.bosses.length-1;
  }));
  root.append(list);
  const boss=working.bosses[selected];
  if(!boss)return;
  list.append(button('Usuń tego bossa',()=>{working.bosses.splice(selected,1);selected=0;}));
  const own=make('div');own.className='fields';
  field(own,'Nazwa',boss.name,v=>boss.name=v,{maxLength:100});
  field(own,'Poziom (wyświetlany)',boss.level,v=>boss.level=v,number);
  field(own,'Stoi na mapie (godz.)',boss.standHours,v=>boss.standHours=v,number);
  field(own,'Wraca po (godz.)',boss.respawnHours,v=>boss.respawnHours=v,number);
  field(own,'Runda walki co (s)',boss.roundSeconds,v=>boss.roundSeconds=v,number);
  field(own,'Pula łupu (losowań)',boss.pool,v=>boss.pool=v,number);
  const image=field(own,'Grafika (ścieżka)',boss.image,v=>boss.image=v,{maxLength:200});
  const upload=make('label','Wgraj PNG'),file=make('input');file.type='file';file.accept='image/png';file.disabled=ctx.locked();
  file.onchange=()=>void ctx.run(async()=>{boss.image=await ctx.upload(file.files[0]);touch();render();});
  upload.append(file);own.append(upload,button('Grafika z nazwy',()=>{boss.image=bossPortrait(boss.name);image.value=boss.image;}));
  const stats=make('div');stats.className='fields';
  for(const key of groupBossStats)field(stats,statNames[key],boss.stats[key],v=>boss.stats[key]=v,number);
  const {maps,table,add}=mapsAndLoot(ctx,boss,{field,pick,button,touch,rerender});
  root.append(own,make('h3','Statystyki'),stats,maps,make('h3','Łup ('+boss.loot.length+'/'+maxBossLoot+')'),table,add);
 }
 function load(){const data=ctx.def()?.data;working=data?structuredClone(data):null;selected=0;dirty=false;render();}
 el('groupBossDiscard').onclick=()=>{load();ctx.onDirty();};
 el('groupBossSave').onclick=()=>void ctx.run(async()=>{
  try{validateGroupBosses(working);}catch{ctx.status('Błąd: sprawdź nazwy, grafiki, statystyki, czasy (runda co najmniej 10 s) i wagi łupu.');return;}
  await ctx.save(ctx.def(),working);load();ctx.status('Zapisano Światowych World Bossów w szkicu.');
 });
 return {load,controls:()=>{if(lockedWas!==ctx.locked()){lockedWas=ctx.locked();render();}else buttons();},isDirty:()=>dirty};
}
