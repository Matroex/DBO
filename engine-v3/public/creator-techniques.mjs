// Panel „Techniki walki”: lista z filtrem rasa/typ i formularz Podstawy → Poziomy → Efekty → Wymagania → Grafiki.
// Poprawność sprawdza serwer i odpowiada nazwą pola (details.field), które tu podświetlamy.
import {raceLabels} from '/race-labels.mjs';
import {techniqueRaces} from '/technique-levels.mjs';
import {toForm,toData,formField,activeDefaults,five} from '/technique-form.mjs';
import {effectList,effectDefaults,usesDuration} from '/technique-effects.mjs';
import {legacyTechniqueUpgrades} from '/technique-upgrade-rules.mjs';
import {techniqueImage} from '/technique-art.mjs';
import {confirmClick} from '/confirm-click.mjs';

const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const kindLabels={active:'Technika bojowa',transformation:'Przemiana'};
// Kolumny tabeli poziomów: [klucz, nagłówek, {puste pole}].
const activeColumns=[['cost','Koszt KI'],['baseDamage','Obrażenia'],['cooldownMs','Odnowienie na mapie (s)'],['cooldownRounds','Odnowienie (tury)','domyślne'],['shots','Seria ciosów (pociski)','1']];
const formColumns={pvm:[['statMultiplier','Mnożnik statystyk'],['durationMinutes','Czas (minuty)']],
 pvp:[['cost','Koszt KI'],['costHpPct','Koszt % aktualnego HP'],['damagePct','Bonus do obrażeń %'],['durationRounds','Czas (tury)'],['cooldownRounds','Odnowienie (tury)'],['backlashMultiplier','Mnożnik obrażeń zwrotnych']]};
const number=value=>value===''?undefined:Number(value);

export function createTechniquePanel(ctx){
 const {el}=ctx;let selected=null,working=null,isNew=false,dirty=false,tab='pvm',invalid=null;
 const rows=()=>ctx.definitions().filter(d=>d.kind==='technique');
 const current=()=>rows().find(d=>d.id===selected);
 const particles=()=>ctx.definitions().find(d=>d.kind==='combat_rules'&&d.id==='particles')?.data.particles??[];
 const art=(data,level)=>techniqueImage({id:data.id,formId:data.kind==='transformation'?data.formId:undefined},{base:'/world-editor-art/',level,alt:data.name??data.id});
 function open(id){selected=id;const d=current();working=d?toForm(d.data,legacyTechniqueUpgrades):null;isNew=false;dirty=false;invalid=null;}
 function load(){open(rows().some(d=>d.id===selected)?selected:rows()[0]?.id??null);render();}
 function start(form){working=form;selected=null;isNew=true;dirty=true;invalid=null;ctx.onDirty();render();ctx.controls();}
 function touch(){dirty=true;ctx.onDirty();ctx.controls();}
 const leave=()=>!dirty||confirmClick('Odrzucić niezapisane zmiany techniki?');

 function renderList(){
  const race=el('techniqueRaceFilter'),kind=el('techniqueKindFilter').value;
  if(!race.options.length)race.append(new Option('Wszystkie rasy',''),...Object.entries(raceLabels).map(([value,label])=>new Option(label,value)));
  const shown=rows().filter(d=>(!kind||(d.data.kind??'active')===kind)&&(!race.value||!techniqueRaces(d.data)||techniqueRaces(d.data).includes(race.value)));
  el('techniqueList').replaceChildren(...shown.map(d=>{
   const b=make('button');b.type='button';b.dataset.id=d.id;b.setAttribute('aria-pressed',String(d.id===selected));
   const text=make('span');text.append(make('strong',d.data.name??d.id),make('small',kindLabels[d.data.kind??'active']+' · '+(techniqueRaces(d.data)?.map(r=>raceLabels[r]??r).join(', ')??'wszystkie rasy')));
   b.append(art(d.data,1),text);
   b.onclick=()=>{if(d.id===selected||!leave())return;open(d.id);render();ctx.controls();};
   return b;
  }));
  if(!shown.length)el('techniqueList').append(make('p','Brak technik dla tego filtra.','muted'));
 }
 // Pole formularza; data-field to nazwa z komunikatu walidacji.
 function field(host,label,control,fieldName){
  const wrap=make('label',label);control.dataset.field=fieldName;wrap.append(control);host.append(wrap);return control;
 }
 function input(value,set,{type='text',placeholder,max,step}={}){
  const n=document.createElement('input');n.type=type;n.value=value??'';if(placeholder)n.placeholder=placeholder;if(max)n.maxLength=max;if(type==='number'){n.min='0';n.step=step??'any';}
  n.oninput=()=>{set(type==='number'?number(n.value):n.value);touch();};return n;
 }
 function select(options,value,set){
  const n=document.createElement('select');n.append(...options.map(([v,label])=>new Option(label,v)));n.value=value??'';
  n.onchange=()=>{set(n.value);touch();};return n;
 }
 function checkbox(label,checked,set,fieldName){
  const wrap=make('label'),n=document.createElement('input');n.type='checkbox';n.checked=checked;if(fieldName)n.dataset.field=fieldName;
  n.onchange=()=>{set(n.checked);touch();};wrap.append(n,make('span',label));return wrap;
 }
 function section(title){const s=make('section');s.append(make('h3',title));el('techniqueEditor').append(s);return s;}
 function table(head){const wrap=make('div',undefined,'tech-scroll'),t=make('table'),tr=make('tr');tr.append(...head.map(h=>make('th',h)));t.append(tr);wrap.append(t);return {wrap,t};}

 function basics(){
  const s=section('Podstawy'),f=working,grid=make('div',undefined,'fields');s.append(grid);
  const id=field(grid,'Identyfikator (mały, bez spacji; nie zmienisz go później)',input(f.id,v=>f.id=v,{max:128}),'id');id.dataset.fixed=isNew?'':'1';
  field(grid,'Nazwa',input(f.name,v=>f.name=v,{max:200}),'name');
  field(grid,'Typ',select(Object.entries(kindLabels),f.kind,v=>{f.kind=v;f.formId??=ctx.forms()[0]?.id;render();}),'kind');
  if(f.kind==='transformation'){
   field(grid,'Wygląd postaci',select(ctx.forms().map(x=>[x.id,x.name]),f.formId,v=>f.formId=v),'formId');
   field(grid,'Waluta puli bonusów (forma finalna)',select([['','— bez puli —'],...particles().map(p=>[p.id,p.name])],f.poolCurrency,v=>{f.poolCurrency=v;render();}),'poolCurrency');
   if(f.poolCurrency)s.append(make('p','Forma z pulą nie ma własnego mnożnika PvM: „Mnożnik statystyk” z poziomów jest pomijany (wpisz 1), a mnożnik kupuje gracz w puli.','muted'));
   field(grid,'Zastępuje przemianę (gracz ma najwyżej jedną z form zastępujących tę samą)',select([['','— żadnej —'],...ctx.definitions().filter(d=>d.kind==='technique'&&d.data.kind==='transformation'&&d.id!==f.id).map(d=>[d.id,d.data.name??d.id])],f.replaces,v=>f.replaces=v),'replaces');
  }else{
   field(grid,'Trafia na mapie',select([['all','Wszystkich przeciwników'],['one','Jeden cel']],f.singleTarget?'one':'all',v=>f.singleTarget=v==='one'),'singleTarget');
   field(grid,'Współczynnik statystyki KI',input(f.kiAttackFactor,v=>f.kiAttackFactor=v,{type:'number',placeholder:f.id==='dzialo_ki'?'0.5':'z Mechaniki technik'}),'kiAttackFactor');
  }
  const description=make('textarea');description.value=f.description;description.maxLength=600;description.oninput=()=>{f.description=description.value;touch();};
  field(s,'Opis dla gracza',description,'description');
  const races=make('div',undefined,'tech-races');races.dataset.field='races';
  races.append(make('strong','Rasy:'),checkbox('Wszystkie',f.allRaces,on=>{f.allRaces=on;f.races=on?[]:Object.keys(raceLabels);render();}),
   ...Object.entries(raceLabels).map(([value,label])=>checkbox(label,f.races.includes(value),on=>{f.allRaces=false;f.races=on?[...f.races,value]:f.races.filter(r=>r!==value);render();})));
  s.append(races);
 }
 function costCell(level,i){
  const box=make('div',undefined,'tech-cost'),percent=level.costKiPct!==undefined;
  const set=(pct,value)=>{delete level.costKi;delete level.costKiPct;level[pct?'costKiPct':'costKi']=value;};
  const mode=select([['flat','stały'],['pct','% maks. KI']],percent?'pct':'flat',v=>{set(v==='pct',v==='pct'?10:100);render();});mode.setAttribute('aria-label','Rodzaj kosztu KI, poziom '+(i+1));
  const value=input(percent?level.costKiPct:level.costKi,v=>set(level.costKiPct!==undefined||mode.value==='pct',v),{type:'number'});
  value.dataset.field='levels.'+i+'.costKi';value.setAttribute('aria-label','Koszt KI, poziom '+(i+1));
  box.append(value,mode);return box;
 }
 function levels(){
  const s=section('Poziomy'),f=working,transformation=f.kind==='transformation';
  if(transformation){
   const tabs=make('div',undefined,'tech-tabs');tabs.setAttribute('role','tablist');
   for(const [key,label] of [['pvm','PvM'],['pvp','PvP']]){const b=make('button',label);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',String(tab===key));b.onclick=()=>{tab=key;render();ctx.controls();};tabs.append(b);}
   s.append(tabs,make('p',tab==='pvm'?'PvM: gracz włącza przemianę na czas; mnoży pięć statystyk.':'PvP: ruch w układzie walki; koszt, bonus do obrażeń i tury.','muted'));
  }
  const rows=transformation?f.forms:f.active;
  // „Czas (tury)” techniki bojowej pokazuje się, gdy używa go któryś zaznaczony efekt.
  const columns=transformation?formColumns[tab]:[...activeColumns,...usesDuration(rows)?[['durationRounds','Czas (tury)']]:[]];
  const {wrap,t}=table(['Poziom',...columns.map(c=>c[1])]);
  rows.forEach((level,i)=>{
   const tr=make('tr');tr.append(make('td',String(i+1)));
   for(const [key,label,placeholder] of columns){
    const td=make('td');
    if(key==='cost')td.append(costCell(level,i));
    else{
     const seconds=key==='cooldownMs';
     const n=input(seconds&&level[key]!==undefined?level[key]/1000:level[key],v=>{if(v===undefined)delete level[key];else level[key]=seconds?Math.round(v*1000):v;},{type:'number',placeholder});
     n.dataset.field='levels.'+i+'.'+key;n.setAttribute('aria-label',label+', poziom '+(i+1));td.append(n);
    }
    tr.append(td);
   }
   t.append(tr);
  });
  s.append(wrap);
 }
 // Zaznaczony efekt dostaje tabelę z własnymi polami na każdy poziom. Przemiana: osobno dla otwartej zakładki PvM albo PvP.
 function effects(){
  const f=working,transformation=f.kind==='transformation',passive=transformation,name=transformation&&tab==='pvm'?'pvmEffects':'effects',rows=transformation?f.forms:f.active;
  const s=section(transformation?'Efekty '+(tab==='pvm'?'PvM':'PvP'):'Efekty');
  s.append(make('p',!transformation?'Działają w walkach turowych (arena, turniej, fabuła, gildie) i na mapie. Seria ciosów z tabeli dzieli obrażenia po równo (Działo KI: każdy pocisk o 10% słabszy). Obrażenia i serię ciosów ustawisz w tabeli poziomów; obrażenia 0 przy zaznaczonym efekcie to technika bez ciosu.'
   :tab==='pvm'?'Działają w walkach turowych i na mapie, dopóki przemiana jest włączona.':'Działają w walce przez tyle tur, ile trwa przemiana.','muted'));
  for(const effect of effectList(passive,name==='pvmEffects')){
   const on=rows[0][name]?.[effect.id]!==undefined;
   const box=checkbox(effect.label+(effect.hint?' — '+effect.hint:''),on,checked=>{
    for(const level of rows){
     if(checked)level[name]={...level[name],[effect.id]:effectDefaults(effect.id,passive)};
     else{delete level[name][effect.id];if(!Object.keys(level[name]).length)delete level[name];}
    }
    render();ctx.controls();
   },'levels.0.'+name+'.'+effect.id);
   s.append(box);
   if(!on||!Object.keys(effect.fields).length)continue;
   const fields=Object.entries(effect.fields),{wrap,t}=table(['Poziom',...fields.map(([,def])=>def[0])]);
   rows.forEach((level,i)=>{
    const tr=make('tr');tr.append(make('td',String(i+1)));
    for(const [key,def] of fields){
     const td=make('td'),values=level[name][effect.id];
     const n=input(values[key],v=>values[key]=v,{type:'number'});
     n.dataset.field='levels.'+i+'.'+name+'.'+effect.id+'.'+key;n.setAttribute('aria-label',effect.label+': '+def[0]+', poziom '+(i+1));td.append(n);tr.append(td);
    }
    t.append(tr);
   });
   s.append(wrap);
  }
 }
 function requirements(){
  const s=section('Wymagania'),f=working,list=particles();
  s.append(make('p','Poziom 1 daje nagroda questa „Odblokowanie techniki”. Poniżej koszt ulepszeń. Wymagany poziom to liczba albo odrodzenie, np. G200.','muted'));
  const {wrap,t}=table(['Na poziom','Dostępne','Poziom postaci','Statystyka KI','Boska KI','Złoto',...list.map(p=>p.name)]);
  f.upgrades.forEach((u,i)=>{
   const to=i+2,tr=make('tr');tr.append(make('td',String(to)));
   const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=u.enabled;enabled.setAttribute('aria-label','Ulepszenie na poziom '+to+' dostępne');enabled.onchange=()=>{u.enabled=enabled.checked;touch();};
   const cell=(control,label,key)=>{const td=make('td');control.setAttribute('aria-label',label+', poziom '+to);td.append(control);tr.append(td);if(key)control.dataset.upgrade=i+'.'+key;return control;};
   cell(enabled,'Dostępne');
   cell(input(u.level,v=>u.level=v,{max:10}),'Poziom postaci','level');
   cell(input(u.kiStat,v=>u.kiStat=v,{type:'number',step:'1'}),'Statystyka KI','kiStat');
   cell(input(u.divineKi,v=>u.divineKi=v,{type:'number',step:'1',placeholder:'0'}),'Boska KI','divineKi');
   cell(input(u.gold,v=>u.gold=v,{type:'number',step:'1'}),'Złoto','gold');
   for(const p of list)cell(input(u.particles[p.id],v=>u.particles[p.id]=v,{type:'number',step:'1',placeholder:'0'}),p.name,'particles');
   t.append(tr);
  });
  s.append(wrap);
 }
 function graphics(){
  const s=section('Grafiki'),f=working,row=make('div',undefined,'tech-art-row');
  s.append(make('p','Każdy poziom ma własny plik w assets/techniques. Gdy pliku brak, gracz widzi zaślepkę.','muted'),row);
  for(let level=1;level<=5;level++){
   const figure=make('figure');figure.append(art({id:f.id||'nowa',name:'Poziom '+level,kind:f.kind,formId:f.formId},level),make('figcaption','Poziom '+level+': '+(f.id.replaceAll(':','-')||'<identyfikator>')+'_'+level+'.png'));row.append(figure);
  }
 }
 function render(){
  renderList();
  const host=el('techniqueEditor'),scroll=window.scrollY;host.replaceChildren();
  if(!working){host.append(make('p','Wybierz technikę z listy albo utwórz nową.','muted'));el('techniqueError').textContent='';return;}
  basics();levels();effects();requirements();graphics();
  lock();mark();window.scrollTo(window.scrollX,scroll);
 }
 function mark(){
  el('techniqueError').textContent=invalid?.message??'';
  if(!invalid)return null;
  const name=invalid.field.replace('costKiPct','costKi'),upgrade=/^upgrades\.(\d+)(?:\.(\w+))?$/.exec(name);
  // Serwer numeruje tylko włączone ulepszenia; tu są wszystkie cztery wiersze.
  const index=upgrade?working.upgrades.map((u,i)=>u.enabled?i:null).filter(i=>i!==null)[Number(upgrade[1])]:null;
  const target=el('techniqueEditor').querySelector(upgrade?'[data-upgrade^="'+index+'.'+(upgrade[2]??'')+'"]':'[data-field="'+name+'"]');
  target?.classList.add('field-error');target?.setAttribute('aria-invalid','true');return target;
 }
 function lock(){
  const locked=ctx.locked();
  for(const n of el('techniqueEditor').querySelectorAll('input,select,textarea'))n.disabled=locked||n.dataset.fixed==='1';
  el('techniqueSave').disabled=locked||!working||!dirty;
  el('techniqueDiscard').disabled=ctx.isBusy()||!dirty;
  el('techniqueCopy').disabled=el('techniqueNew').disabled=locked||dirty;
  if(!working)el('techniqueCopy').disabled=true;
 }
 el('techniqueRaceFilter').onchange=el('techniqueKindFilter').onchange=()=>renderList();
 el('techniqueNew').onclick=()=>start(toForm({id:'',name:'',cost:100,baseDamage:100,levels:five(activeDefaults),upgrades:[]}));
 el('techniqueCopy').onclick=()=>{const copy=structuredClone(working);copy.id=(working.id+'_kopia').slice(0,128);copy.name=(working.name+' (kopia)').slice(0,200);start(copy);};
 el('techniqueDiscard').onclick=()=>{if(isNew)selected=null;load();ctx.controls();};
 el('techniqueSave').onclick=()=>void ctx.run(async()=>{
  const data=toData(working);invalid=null;mark();
  if(isNew&&rows().some(d=>d.id===data.id))invalid={field:'id',message:'Taki identyfikator już istnieje.'};
  else try{await ctx.save(isNew?'create':'edit',current(),data);}
  catch(e){if(!e.details)throw e;invalid={...e.details,field:formField(e.details.field)};}
  if(invalid){
   const key=invalid.field.split('.').at(-1);
   if(working.kind==='transformation'&&invalid.field.startsWith('levels.'))tab=invalid.field.includes('.pvmEffects')||formColumns.pvm.some(c=>c[0]===key)?'pvm':'pvp';
   render();el('techniqueEditor').querySelector('.field-error')?.scrollIntoView({block:'center'});
   ctx.status('Nie zapisano: '+invalid.message);return;
  }
  dirty=false;selected=data.id;load();ctx.status(data.name+': zapisano w szkicu.');
 });
 return {load,isDirty:()=>dirty,controls:lock};
}
