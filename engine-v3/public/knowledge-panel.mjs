// Baza wiedzy: przedmioty, potwory i łup wspólny z linkami w obie strony. Wszystko przez textContent.
import {artSource} from '/legacy-ui.mjs';
import {baseBonusLines} from './bonus-labels.mjs';
import {displayNumber} from './display-number.mjs';
import {raceLabels} from './race-labels.mjs';
import {allowedItemRaces} from './item-categories.mjs';

const tabs=[['item','Przedmioty'],['enemy','Potwory'],['common','Łup wspólny'],['race','Rasy'],['technique','Techniki']];
const modes={mob:'Potwór',boss:'Boss',worldboss:'World Boss',groupboss:'Światowy World Boss'};
const numbers={hp:'Życie',attack:'Atak',defense:'Obrona',exp:'Doświadczenie',gold:'Złoto'};
const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const button=(className,text,onclick)=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};
const art=path=>artSource(path)??(/^assets\/[A-Za-z0-9_./-]+$/.test(path??'')&&!path.includes('..')?'/engine-art/'+path.slice(7):null);
function icon(path,name,big=false){
 const box=el('span',big?'kb-icon kb-big':'kb-icon'),src=art(path);
 const letter=()=>box.replaceChildren(Array.from(name)[0]??'?');
 if(!src){letter();return box;}
 const img=new Image();img.alt='';img.loading='lazy';img.onerror=letter;img.src=src;box.append(img);return box;
}
const races=item=>allowedItemRaces(item).map(r=>raceLabels[r]??r).join(', ');

export function initKnowledgePanel({api,characterId,page,isVisible}){
 const filters={q:'',category:'',race:'',from:'',to:''};
 let tab='item',view=null,pageNumber=1,request=0,categories=[];
 const history=[];
 const head=el('header','kb-head'),nav=el('nav','kb-tabs'),form=el('form','kb-filters'),status=el('p','kb-status'),body=el('div','kb-body');
 head.append(el('h2','','Baza wiedzy'));status.setAttribute('role','status');nav.setAttribute('aria-label','Działy bazy wiedzy');
 page.replaceChildren(head,nav,form,status,body);

 let timer=null;
 const control=(label,node,key)=>{
  const wrap=el('label','',label);node.value=filters[key];node.name=key;
  const apply=()=>{filters[key]=node.value;pageNumber=1;void load();};
  if(node.tagName==='SELECT')node.onchange=apply;
  else node.oninput=()=>{clearTimeout(timer);filters[key]=node.value;timer=setTimeout(apply,300);};
  wrap.append(node);return wrap;
 };
 const input=(type,max)=>{const x=el('input');x.type=type;if(type==='number'){x.min='1';x.max=max;x.inputMode='numeric';}else x.maxLength=100;return x;};
 const select=options=>{const x=el('select');x.append(...options.map(([v,name])=>new Option(name,v)));return x;};
 function drawFilters(){
  form.hidden=view!==null||tab==='common';
  if(form.hidden)return;
  const list=[control('Nazwa',input('search'),'q')];
  if(tab==='item')list.push(control('Dział',select([['','Wszystkie'],...categories.map(c=>[c.id,c.label])]),'category'),
   control('Rasa',select([['','Wszystkie'],...Object.entries(raceLabels)]),'race'));
  if(tab==='item'||tab==='enemy')list.push(control('Poziom od',input('number','9999999'),'from'),control('do',input('number','9999999'),'to'));
  form.replaceChildren(...list);
 }
 form.onsubmit=e=>{e.preventDefault();clearTimeout(timer);pageNumber=1;void load();};
 function drawTabs(){
  nav.replaceChildren(...tabs.map(([key,label])=>{
   const b=button('kb-tab',label,()=>{history.length=0;view=null;tab=key;pageNumber=1;Object.assign(filters,{q:'',category:'',from:'',to:''});open();});
   if(key===tab)b.setAttribute('aria-current','page');return b;
  }));
 }
 function open(){drawTabs();drawFilters();void load();}
 function go(kind,id){history.push({tab,view,pageNumber,scroll:scrollY});tab=kind;view=kind==='common'?null:id;open();page.scrollIntoView({block:'start'});}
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
  const top=el('div','kb-hero'),text=el('div');
  text.append(el('h3','',item.name),chips([categories.find(c=>c.id===item.category)?.label,item.requiredLevel>1&&'Od poziomu '+displayNumber(item.requiredLevel),races(item)]));
  top.append(icon(item.image,item.name,true),text);
  const effects=baseBonusLines(item.stats,displayNumber),list=el('ul','kb-effects');list.append(...effects.map(t=>el('li','',t)));
  const about=[...(effects.length?[list]:[]),...(item.description?[el('p','kb-text',item.description)]:[])];
  return [top,...(about.length?[section('Efekty',...about)]:[]),section('Skąd zdobyć',sourceList(item)),...(item.contents.length?[section('Co można z tego dostać',dropList(item.contents,''))]:[])];
 }
 function enemyView(e){
  const top=el('div','kb-hero'),text=el('div');
  text.append(el('h3','',e.name),chips([modes[e.mode],e.level&&!e.playerLevel&&'Poziom '+displayNumber(e.level),e.playerLevel&&'Poziom walczącej postaci']));
  top.append(...(e.image?[icon(e.image,e.name,true)]:[]),text);
  const stats=el('dl','kb-stats');
  for(const [key,label] of Object.entries(numbers))if(e[key]!==undefined)stats.append(el('dt','',label),el('dd','',displayNumber(e[key])));
  if(!stats.childElementCount)stats.append(el('dt','','Siła'),el('dd','','zależy od Twojej postaci'));
  const common=el('div','kb-needs');
  if(e.layers.length)common.append(el('small','','Oraz'),button('kb-link','łup wspólny dla wielu potworów',()=>go('common')));
  return [top,section('Statystyki',stats),section('Lokacje',chips(e.maps)),section('Co wypada',dropList(e.drops,e.layers.length?'Tylko łup wspólny.':'Nic nie wypada.'),common)];
 }
 function card(entry){
  if(tab==='race'||tab==='technique')return el('div','kb-card',entry.name+(tab==='race'&&!entry.creationEnabled?' (wkrótce)':''));
  const b=button('kb-card','',()=>go(tab,entry.id)),text=el('span');
  text.append(el('strong','',entry.name),el('small','',tab==='item'
   ?[entry.requiredLevel>1?'Poz. '+displayNumber(entry.requiredLevel):'',races(entry)].filter(Boolean).join(' · ')
   :[modes[entry.mode],entry.level&&!entry.playerLevel?'poz. '+displayNumber(entry.level):'',entry.maps.join(', ')].filter(Boolean).join(' · ')));
  b.append(...(tab==='item'||entry.image?[icon(entry.image,entry.name)]:[]),text);return b;
 }
 async function load(){
  if(!isVisible()||!characterId())return;
  const mine=++request,character=characterId();
  const current=()=>mine===request&&isVisible()&&characterId()===character;
  status.textContent='Ładowanie…';body.replaceChildren();
  try{
   // Nazwy działów przychodzą z listy przedmiotów, a strona przedmiotu może być otwarta jako pierwsza (z potwora).
   const params=view!==null?{kind:tab,id:view}:{kind:tab,page:String(pageNumber),...Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==''))};
   const result=await api.knowledge(params);if(!current())return;
   status.textContent='';
   const nodes=history.length?[button('kb-back','← Wstecz',back)]:[];
   if(view!==null)nodes.push(...(tab==='item'?itemView:enemyView)(result.entry));
   else{
    if(result.text)nodes.push(el('p','kb-text',result.text));
    if(tab==='common')nodes.push(...result.layers.map(l=>section(l.name,...(l.conditions.length?[el('p','kb-text',l.conditions.join(' · '))]:[]),dropList(l.drops,''))));
    else{
     if(result.categories&&result.categories.length!==categories.length){categories=result.categories;drawFilters();}
     const grid=el('div','kb-grid');grid.append(...result.entries.map(card));nodes.push(grid);
     if(!result.entries.length)status.textContent='Brak wyników';
     else if(result.total>result.entries.length){
      const pager=el('div','kb-pager'),prev=button('','Poprzednia',()=>{pageNumber--;void load();}),next=button('','Następna',()=>{pageNumber++;void load();});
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
