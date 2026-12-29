// Baza wiedzy: przedmioty, potwory i łup wspólny z linkami w obie strony. Wszystko przez textContent.
import {artSource} from '/legacy-ui.mjs';
import {baseBonusLines} from './bonus-labels.mjs';
import {displayNumber} from './display-number.mjs';
import {raceLabels} from './race-labels.mjs';
import {allowedItemRaces} from './item-categories.mjs';

const tabs=[['item','Przedmioty'],['enemy','Potwory'],['common','Łup wspólny'],['bonus','Bonusy'],['race','Rasy'],['technique','Techniki']];
const modes={mob:'Potwór',boss:'Boss',worldboss:'World Boss',groupboss:'Światowy World Boss'};
// Działy przedmiotów z grafiką z gry na przycisku.
const departments=[['bronie','Bronie','assets/items/blogoslawiony-miecz.png'],['zbroje','Zbroje','assets/items/biale-kimono.png'],['bizuteria','Biżuteria','assets/items/bialy-pierscien.png'],['materialy','Materiały','assets/items/absorber-energii-androida.png'],['inne','Inne','assets/items/kapsula-przenosna.png']];
const currencyNames={gold:'Złoto',dragon_coin:'Smocze Monety',zeni:'Zeni'};
const setLabels={pvm:'Zwykłe',pvp:'PvP'};
const modeLabels={mob:'Potwory',boss:'Bossowie',worldboss:'World Bossy',groupboss:'Światowe'};
const numbers={hp:'Życie',attack:'Atak',defense:'Obrona',exp:'Doświadczenie',gold:'Złoto'};
const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const button=(className,text,onclick)=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};
const art=path=>artSource(path)??(/^assets\/[A-Za-z0-9_./-]+$/.test(path??'')&&!path.includes('..')?'/engine-art/'+path.slice(7):null);
function icon(path,name,big=false,fallback=null){
 const box=el('span',big?'kb-icon kb-big':'kb-icon'),src=art(path);
 const letter=()=>box.replaceChildren(Array.from(name)[0]??'?');
 if(!src){letter();return box;}
 const img=new Image();img.alt='';img.loading='lazy';img.onerror=()=>{if(fallback&&!img.src.endsWith(fallback))img.src=fallback;else letter();};img.src=src;box.append(img);return box;
}
// Portret potwora: ta sama reguła nazw plików co w walce (play.mjs).
const defaultPortrait='/engine-art/ui/moby/przeciwnik-domyslny.webp';
const portrait=(e,big)=>icon(e.image??'assets/ui/moby/'+e.name.toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.webp',e.name,big,defaultPortrait);
const races=item=>allowedItemRaces(item).map(r=>raceLabels[r]??r).join(', ');

export function initKnowledgePanel({api,characterId,page,isVisible}){
 const filters={q:'',race:'',from:'',to:''},picked={dept:'bronie',set:'pvm',slot:'',mode:'mob',layer:'',bonus:'',step:0,group:0};
 let tab='item',view=null,pageNumber=1,request=0,filtersOpen=false;
 const history=[];
 const head=el('header','kb-head'),nav=el('nav','kb-tabs'),picker=el('div','kb-picker'),form=el('form','kb-filters'),status=el('p','kb-status'),body=el('div','kb-body');
 head.append(el('h2','','Baza wiedzy'));status.setAttribute('role','status');nav.setAttribute('aria-label','Działy bazy wiedzy');
 page.replaceChildren(head,nav,picker,form,status,body);

 let timer=null;
 const apply=()=>{clearTimeout(timer);pageNumber=1;void load();};
 const chip=(label,on,pick,className='kb-pick')=>{const b=button(className,label,pick);b.setAttribute('aria-pressed',String(on));return b;};
 const row=(className,label,nodes)=>{const box=el('div',className);box.setAttribute('role','group');box.setAttribute('aria-label',label);box.append(...nodes);return box;};
 const input=(type,key,placeholder)=>{
  const x=el('input');x.type=type;x.name=key;x.value=filters[key];x.placeholder=placeholder;x.setAttribute('aria-label',placeholder);
  if(type==='number'){x.min='1';x.max='9999999';x.inputMode='numeric';}else x.maxLength=100;
  // Wpisanie nazwy przełącza na szukanie we wszystkich działach, więc wybór działu znika do czasu wyczyszczenia.
  x.oninput=()=>{clearTimeout(timer);filters[key]=x.value;picker.hidden=key==='q'?x.value.trim()!=='':picker.hidden;timer=setTimeout(apply,300);};
  return x;
 };
 function drawFilters(){
  form.hidden=view!==null||!['item','enemy','bonus'].includes(tab);
  if(form.hidden){form.replaceChildren();return;}
  const more=el('details','kb-more'),summary=el('summary','','Filtry');
  more.open=filtersOpen;more.ontoggle=()=>{filtersOpen=more.open;};more.append(summary,row('kb-range','Poziom',[el('span','kb-label','Poziom'),input('number','from','od'),input('number','to','do')]));
  if(tab==='item'){
   const races=row('kb-chips','Rasa',[]);
   const draw=()=>races.replaceChildren(el('span','kb-label','Rasa'),...[['','Każda'],...Object.entries(raceLabels)].map(([v,name])=>chip(name,filters.race===v,()=>{filters.race=v;draw();apply();})));
   draw();more.append(races);
  }
  form.replaceChildren(input('search','q',{item:'Szukaj przedmiotu',enemy:'Szukaj potwora',bonus:'Szukaj bonusu'}[tab]),...(tab==='bonus'?[]:[more]));
 }
 form.onsubmit=e=>{e.preventDefault();apply();};
 function drawPicker(result){
  const rows=[];
  if(view===null&&!filters.q.trim()){
   const select=(key,value)=>()=>{picked[key]=value;if(key==='dept'){picked.slot='';picked.set='pvm';}if(key==='set')picked.slot='';pageNumber=1;void load();};
   if(tab==='item'){
    rows.push(row('kb-depts','Dział',departments.map(([id,label,image])=>{const b=chip('',picked.dept===id,select('dept',id),'kb-dept');b.append(icon(image,label),el('span','',label));return b;})));
    if(result?.sets?.length>1)rows.push(row('kb-sets','Zestaw',result.sets.map(x=>chip(setLabels[x],result.set===x,select('set',x)))));
    if(result?.slots?.length>1)rows.push(row('kb-slots','Miejsce',result.slots.map(x=>chip(x.label,result.slot===x.id,select('slot',x.id)))));
   }
   if(tab==='bonus'&&result?.depts)rows.push(row('kb-slots','Dział bonusów',result.depts.map(d=>chip(d.label,result.dept===d.id,select('bonus',d.id)))));
   if(tab==='enemy'&&result?.modes)rows.push(row('kb-slots','Rodzaj',result.modes.map(m=>chip(modeLabels[m],picked.mode===m,select('mode',m)))));
   if(tab==='common'&&result?.layers?.length>1)rows.push(row('kb-slots','Warstwa',result.layers.map(l=>chip(l.name,picked.layer===l.id,()=>{picked.layer=l.id;void load();}))));
  }
  picker.hidden=!rows.length;picker.replaceChildren(...rows);
 }
 function drawTabs(){
  nav.replaceChildren(...tabs.map(([key,label])=>{
   const b=button('kb-tab',label,()=>{history.length=0;view=null;tab=key;pageNumber=1;Object.assign(filters,{q:'',from:'',to:''});open();});
   if(key===tab)b.setAttribute('aria-current','page');return b;
  }));
 }
 function open(){drawTabs();drawFilters();picker.replaceChildren();void load();}
 function go(kind,id){picked.step=0;picked.group=0;history.push({tab,view,pageNumber,scroll:scrollY});tab=kind;view=kind==='common'?null:id;open();page.scrollIntoView({block:'start'});}
 function back(){
  const last=history.pop();if(!last)return;
  ({tab,view,pageNumber}=last);drawTabs();drawFilters();void load().then(()=>scrollTo(0,last.scroll));
 }
 const link=(kind,id,label,image)=>{const b=button('kb-link','',()=>go(kind,id));if(image!==undefined)b.append(icon(image,label));b.append(el('span','',label));return b;};
 const badge=word=>el('span','kb-word',word);
 const section=(title,...nodes)=>{const box=el('section','kb-section');box.append(el('h3','',title),...nodes);return box;};
 const chips=list=>{const box=el('div','kb-chips');box.append(...list.filter(Boolean).map(t=>el('span','kb-chip',t)));return box;};

 function dropList(drops,empty){
  if(!drops.length)return el('p','kb-empty',empty);
  const list=el('ul','kb-list');
  list.append(...drops.map(d=>{
   const li=el('li'),line=el('div','kb-row');line.append(link('item',d.id,d.name+(d.quantity>1?' ×'+displayNumber(d.quantity):''),d.image));
   if(d.word)line.append(badge(d.word));li.append(line);
   if(d.conditions.length)li.append(el('small','',d.conditions.join(' · ')));
   return li;
  }));
  return list;
 }
 function sourceList(item){
  if(!item.sources.length)return el('p','kb-empty','Nie ma jeszcze znanego źródła.');
  const list=el('ul','kb-list');
  list.append(...item.sources.map(s=>{
   const li=el('li'),line=el('div','kb-row'),path=el('div','kb-path');
   s.path.forEach((step,i)=>{
    if(i)path.append(el('span','kb-arrow','→'));
    path.append(step.kind?link(step.kind,step.id,step.label):el('span','',step.label));
   });
   path.append(el('span','kb-arrow','→'),el('strong','',item.name+(s.quantity>1?' ×'+displayNumber(s.quantity):'')));
   line.append(path);if(s.word)line.append(badge(s.word));li.append(line);
   if(s.conditions.length)li.append(el('small','',s.conditions.join(' · ')));
   if(s.needs.length){
    const needs=el('div','kb-needs');needs.append(el('small','','Potrzebne:'),...s.needs.map(n=>link('item',n.id,displayNumber(n.count)+'× '+n.name)));li.append(needs);
   }
   return li;
  }));
  return list;
 }
 function itemView(item){
  const top=el('div','kb-hero q-'+item.quality),text=el('div');
  text.append(el('h3','',item.name),chips([departments.find(d=>d[0]===item.dept)?.[1],item.category==='pvp'&&'PvP',item.requiredLevel>1&&'Od poziomu '+displayNumber(item.requiredLevel),races(item)]));
  top.append(icon(item.image,item.name,true),text);
  const effects=baseBonusLines(item.stats,displayNumber),list=el('ul','kb-effects');list.append(...effects.map(t=>el('li','',t)));
  const about=[...(effects.length?[list]:[]),...(item.description?[el('p','kb-text',item.description)]:[])];
  return [top,...(about.length?[section('Efekty',...about)]:[]),section('Skąd zdobyć',sourceList(item)),...(item.upgrades?[upgradeSection(item.upgrades)]:[]),...(item.contents.length?[section('Co można z tego dostać',dropList(item.contents,''))]:[])];
 }
 // Jeden poziom naraz: tabela wszystkich poziomów nie mieści się na telefonie.
 function upgradeSection({groups,endless,burns}){
  const box=el('div','kb-upgrade');
  const draw=()=>{
   const group=groups[picked.group]??groups[0],step=group.steps[picked.step]??group.steps[0];
   const pick=(key,value)=>()=>{picked[key]=value;if(key==='group')picked.step=0;draw();};
   const facts=el('dl','kb-stats');
   for(const [label,value] of [['Szansa powodzenia',displayNumber(step.chance)+'%'],[currencyNames[step.currency]??step.currency,BigInt(step.gold)>0n?displayNumber(BigInt(step.gold)):'Nie jest wymagane']]){
    const cell=el('div');cell.append(el('dt','',label),el('dd','',value));facts.append(cell);
   }
   const materials=el('div','kb-needs');
   materials.append(el('small','',step.materials.length?'Materiały:':'Bez materiałów.'),...step.materials.map(m=>{
    const name=displayNumber(m.count)+'× '+m.name;
    return m.id?link('item',m.id,name,m.image):el('span','kb-chip',name);
   }));
   box.replaceChildren(
    ...(groups.length>1?[row('kb-chips','Rasa',groups.map((g,i)=>chip(g.races.join(', '),g===group,pick('group',i))))]:[]),
    row('kb-slots','Poziom ulepszenia',group.steps.map((x,i)=>chip('+'+x.level,x===step,pick('step',i)))),
    facts,materials);
   if(step.target){const after=el('div','kb-needs');after.append(el('small','','Przekucie w:'),step.target.id?link('item',step.target.id,step.target.name,step.target.image):el('span','',step.target.name));box.append(after);}
   box.append(el('p','kb-note','Ulepsza Kowal (wymaga Podstawowego Kowalstwa). Szansa i materiały bez premii Twojej postaci (także bez zniżki na materiały).'
    +(burns?' Przedmiot PvP płonie po nieudanej próbie, chyba że chroni go Smocze Życzenie.':'')+(endless?' Poziomy nie mają końca.':'')));
  };
  draw();return section('Ulepszenia',box);
 }
 function bonusView(e){
  const top=el('div','kb-hero'),text=el('div');
  text.append(el('h3','',e.name));
  const effect=e.dept==='efekty';
  if(effect)top.append(icon(e.image,e.name,true));
  top.append(text);
  const list=el('ul','kb-list');
  // Jedna karta na źródło bonusu, w środku miejsca i ich wartości.
  const sources=new Map();for(const r of e.rows)sources.set(r.label,[...(sources.get(r.label)??[]),r]);
  list.append(...[...sources].map(([label,rows])=>{
   const li=el('li');
   if(rows[0].places)li.append(el('strong','',label));
   li.append(...rows.map(r=>{const line=el('div','kb-row');line.append(el('span','',r.places?r.places.join(', '):label),el('span','kb-word',r.value));return line;}));
   return li;
  }));
  return [top,el('p','kb-text',e.text),...(e.rows.length?[section(effect?'W liczbach':'Na czym może być',list)]:[]),...(e.itemId?[link('item',e.itemId,'Skąd zdobyć',e.image)]:[])];
 }
 function enemyView(e){
  const top=el('div','kb-hero'),text=el('div');
  text.append(el('h3','',e.name),chips([modes[e.mode],e.level&&!e.playerLevel&&'Poziom '+displayNumber(e.level),e.playerLevel&&'Poziom walczącej postaci']));
  top.append(portrait(e,true),text);
  const stats=el('dl','kb-stats');
  const stat=(label,value)=>{const box=el('div');box.append(el('dt','',label),el('dd','',value));stats.append(box);};
  for(const [key,label] of Object.entries(numbers))if(e[key]!==undefined)stat(label,displayNumber(e[key]));
  if(!stats.childElementCount)stat('Siła','zależy od Twojej postaci');
  const common=el('div','kb-needs');
  if(e.layers.length)common.append(el('small','','Oraz'),button('kb-link','łup wspólny dla wielu potworów',()=>go('common')));
  return [top,section('Statystyki',stats),section('Lokacje',chips(e.maps)),section('Co wypada',dropList(e.drops,e.layers.length?'Tylko łup wspólny.':'Nic nie wypada.'),common)];
 }
 function card(entry){
  if(tab==='bonus'){
   const effect=entry.dept==='efekty',b=button(effect?'kb-card':'kb-card kb-name','',()=>go(tab,entry.id));
   if(effect)b.append(icon(entry.image,entry.name));
   b.append(el('strong','',entry.name));return b;
  }
  if(tab==='race'||tab==='technique')return el('div','kb-card kb-name',entry.name+(tab==='race'&&!entry.creationEnabled?' (wkrótce)':''));
  const b=button('kb-card'+(entry.quality?' q-'+entry.quality:''),'',()=>go(tab,entry.id));
  const note=tab==='item'
   ?[entry.requiredLevel>1&&!entry.name.includes('(poz.')?'Poz. '+displayNumber(entry.requiredLevel):'',races(entry)].filter(Boolean).join(' · ')
   :[entry.level&&!entry.playerLevel?'Poz. '+displayNumber(entry.level):'',entry.maps.join(', ')].filter(Boolean).join(' · ');
  b.append(tab==='enemy'?portrait(entry):icon(entry.image,entry.name),el('strong','',entry.name),el('small','',note));return b;
 }
 function params(){
  if(view!==null)return {kind:tab,id:view};
  const search=filters.q.trim()!=='';
  return {kind:tab,page:String(pageNumber),...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!=='')),
   ...(tab==='item'&&!search?{dept:picked.dept,set:picked.set,...(picked.slot?{slot:picked.slot}:{})}:{}),
   ...(tab==='enemy'&&!search?{mode:picked.mode}:{}),...(tab==='bonus'&&!search&&picked.bonus?{dept:picked.bonus}:{})};
 }
 async function load(){
  if(!isVisible()||!characterId())return;
  const mine=++request,character=characterId();
  const current=()=>mine===request&&isVisible()&&characterId()===character;
  status.textContent='Ładowanie…';body.replaceChildren();
  try{
   const result=await api.knowledge(params());if(!current())return;
   status.textContent='';
   if(result.slot!==undefined){picked.set=result.set;picked.slot=result.slot;}
   if(result.layers&&!result.layers.some(l=>l.id===picked.layer))picked.layer=result.layers[0]?.id??'';
   drawPicker(result);
   const nodes=history.length?[button('kb-back','← Wstecz',back)]:[];
   if(view!==null)nodes.push(...{item:itemView,enemy:enemyView,bonus:bonusView}[tab](result.entry));
   else{
    if(result.text)nodes.push(el('p','kb-text',result.text));
    if(tab==='common')nodes.push(...result.layers.filter(l=>l.id===picked.layer).map(l=>section(l.name,...(l.conditions.length?[el('p','kb-text',l.conditions.join(' · '))]:[]),dropList(l.drops,''))));
    else{
     const grid=el('div','kb-grid');grid.append(...result.entries.map(card));nodes.push(grid);
     if(!result.entries.length)status.textContent='Brak wyników';
     else if(result.total>result.entries.length){
      const pager=el('div','kb-pager'),prev=button('kb-pick','‹ Poprzednia',()=>{pageNumber--;void load();}),next=button('kb-pick','Następna ›',()=>{pageNumber++;void load();});
      prev.disabled=result.page===1;next.disabled=!result.hasNext;prev.dataset.pending=prev.disabled?'1':'0';next.dataset.pending=next.disabled?'1':'0';
      pager.append(prev,el('span','','Strona '+result.page),next);nodes.push(pager);
     }
    }
   }
   body.replaceChildren(...nodes);
  }catch(e){if(current())status.textContent=e.message==='not_found'?'Tego wpisu nie ma w bazie.':'Nie udało się pobrać bazy wiedzy: '+e.message;}
 }
 return {show:open};
}
