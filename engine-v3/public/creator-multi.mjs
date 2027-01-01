// Wspólny wybór wielu przedmiotów naraz dla list w Panelu Twórcy i kreatorze map.
// Obrazki i kategorie podaje creator-gallery.mjs, więc ten moduł działa też w testach Node.
let context={};
// Obiekt albo funkcja, która buduje go raz przy każdym otwarciu okna (indeks całego katalogu).
export function setPickContext(next){context=next;}

// Najwięcej pozycji na liście; te same liczby co walidatory w src/content (pilnuje creator-multi.test.mjs).
export const listLimits={shopStock:300,hunterRewards:20,hunterPool:500,towerDrops:100,towerRewardItems:50,dailyRewardItems:20,container:100,highTower:200,fishingShell:100,fishingBaits:10,chestPool:1000,knowledgeHidden:2000,enemyDrops:1000};

const fold=text=>String(text).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const label=name=>String(name).replace(/\s*\[[^\]]*\]\s*$/,'');

// entries: {id,name,categories,level}. Puste pole filtra nie zawęża; bez poziomu przedmiot ma poziom 1.
export function filterEntries(entries,{query='',category='',min='',max=''}={}){
 const text=fold(query.trim());
 return entries.filter(e=>fold(e.name+' '+e.id).includes(text)&&(!category||e.categories.includes(category))
  &&(min===''||(e.level??1)>=Number(min))&&(max===''||(e.level??1)<=Number(max)));
}

// options: pary [id,nazwa]. taken: id już obecne na liście (nie da się ich dodać drugi raz).
// fields: [{key,label,value,min,max,step,optional}] — jedna wartość dla wszystkich dodawanych.
// add(ids,values) dostaje id w kolejności z listy wyboru.
export function pickMany({options,taken=[],fields=[],limit=Infinity,add}){
 const el=(tag,props)=>Object.assign(document.createElement(tag),props);
 const used=new Set(taken),selected=new Set(),look=typeof context==='function'?context():context;
 limit=Math.max(0,limit);
 const entries=options.filter(([id])=>id).map(([id,name])=>({id,name,categories:look.categories?.(id)??[],level:look.definition?.(id)?.requiredLevel}));
 const dialog=el('dialog',{className:'item-picker picker-many'}),body=el('div'),head=el('div',{className:'picker-head'}),tools=el('div',{className:'picker-head'}),grid=el('div',{className:'pic-grid'}),foot=el('div',{className:'picker-head picker-foot'});
 dialog.setAttribute('aria-label','Wybierz kilka przedmiotów');
 const control=(tag,name,props)=>{const node=el(tag,props);node.setAttribute('aria-label',name);return node;};
 const search=control('input','Szukaj przedmiotu',{type:'search',placeholder:'Szukaj przedmiotu po nazwie…',autofocus:true});
 const category=control('select','Kategoria przedmiotów',{});
 const counts=new Map();for(const e of entries)for(const c of e.categories)counts.set(c,(counts.get(c)??0)+1);
 category.append(new Option('Wszystkie kategorie ('+entries.length+')',''),...Object.entries(look.labels??{}).filter(([id])=>counts.has(id)).map(([id,name])=>new Option(name+' ('+counts.get(id)+')',id)));
 const levels=entries.some(e=>e.level>1);
 const min=control('input','Poziom od',{type:'number',min:'1',placeholder:'Poziom od',className:'picker-level'}),max=control('input','Poziom do',{type:'number',min:'1',placeholder:'do',className:'picker-level'});
 head.append(search,...(counts.size?[category]:[]),...(levels?[min,max]:[]),el('button',{type:'button',textContent:'Zamknij',onclick:()=>dialog.close()}));
 const counter=el('strong'),problem=el('span',{className:'picker-problem'});problem.setAttribute('role','alert');
 const confirm=el('button',{type:'button',className:'picker-confirm'});
 const tiles=new Map(entries.map(e=>{
  const tile=el('button',{type:'button',title:e.name+(used.has(e.id)?' — już na liście':''),disabled:used.has(e.id)});tile.dataset.value=e.id;
  tile.append(...(look.picture?[look.picture(e.id)]:[]),el('span',{textContent:label(e.name)}),...(used.has(e.id)?[el('small',{textContent:'już na liście'})]:[]));
  tile.onclick=()=>{if(selected.has(e.id))selected.delete(e.id);else if(selected.size<limit)selected.add(e.id);sync();};
  return [e.id,tile];
 }));
 let visible=entries;
 const sync=()=>{
  for(const [id,tile] of tiles)tile.setAttribute('aria-pressed',String(selected.has(id)));
  counter.textContent='Zaznaczone: '+selected.size+(Number.isFinite(limit)?' (najwyżej '+limit+')':'');
  confirm.textContent='Dodaj zaznaczone ('+selected.size+')';confirm.disabled=!selected.size;
 };
 const empty=el('p',{textContent:'Nie ma takiego przedmiotu.'});
 const filter=()=>{
  visible=filterEntries(entries,{query:search.value,category:category.value,min:min.value,max:max.value});
  grid.replaceChildren(...(visible.length?visible.map(e=>tiles.get(e.id)):[empty]));
 };
 search.oninput=category.onchange=min.oninput=max.oninput=filter;
 tools.append(
  el('button',{type:'button',textContent:'Zaznacz wszystkie widoczne',onclick:()=>{for(const e of visible){if(selected.size>=limit)break;if(!used.has(e.id))selected.add(e.id);}sync();}}),
  el('button',{type:'button',textContent:'Wyczyść zaznaczenie',onclick:()=>{selected.clear();sync();}}),counter);
 const inputs=fields.map(f=>{
  const input=el('input',{type:'number',step:String(f.step??'any'),required:!f.optional});input.value=f.value??'';
  if(f.min!==undefined)input.min=String(f.min);if(f.max!==undefined)input.max=String(f.max);
  const wrap=el('label',{textContent:f.label});wrap.append(input);foot.append(wrap);return [f,input];
 });
 confirm.onclick=()=>{
  const bad=inputs.find(([,input])=>!input.checkValidity());
  if(bad){problem.textContent='Popraw pole „'+bad[0].label+'”.';bad[1].focus();return;}
  const values=Object.fromEntries(inputs.filter(([,input])=>input.value!=='').map(([f,input])=>[f.key,input.valueAsNumber]));
  dialog.close();add(entries.filter(e=>selected.has(e.id)).map(e=>e.id),values);
 };
 foot.append(problem,confirm);
 body.append(head,tools,grid,foot);dialog.append(body);
 // Skróty panelu (Ctrl+S) nie mogą działać pod otwartym oknem: zapis podmieniłby listę, do której dodajemy.
 dialog.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.preventDefault();e.stopPropagation();});
 dialog.addEventListener('close',()=>dialog.remove());
 document.body.append(dialog);filter();sync();dialog.showModal();
}

export function multiButton(options,text='+ Dodaj wiele przedmiotów'){
 const button=Object.assign(document.createElement('button'),{type:'button',textContent:text,className:'multi-add'});
 button.onclick=()=>pickMany(options());
 return button;
}
