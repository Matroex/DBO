// Kreator → Karty DBOIdle [57a]: włącznik, szanse, Pył i karty. Listę kart wczytuje się z pliku JSON (nie ma jej w repozytorium).
import {confirmClick} from './confirm-click.mjs';
const rarityNames={common:'Common',uncommon:'Uncommon',rare:'Rare',very_rare:'Very Rare',super_rare:'Super Rare'};
const colorNames={yellow:'żółty',blue:'niebieski',black:'czarny',green:'zielony',red:'czerwony'};

// Dopisuje tylko karty o nowych id; istniejących nie rusza.
export function addNew(current,imported){
 const ids=new Set(current.map(c=>c.id)),fresh=imported.filter(c=>!ids.has(c.id)&&ids.add(c.id));
 return {cards:[...current,...fresh],added:fresh.length,skipped:imported.length-fresh.length};
}
// Bez `text` parser opisu wywala formularz, więc taki plik odpada w całości przed zmianą listy.
export function assertCardList(cards){
 if(!Array.isArray(cards)||!cards.length||cards.some(c=>!c||['id','name','text'].some(key=>typeof c[key]!=='string')))throw Error('to nie jest lista kart (każda potrzebuje id, name i text)');
}
// Te same limity co validateCardRules na serwerze.
const limits={name:80,character:60,race:60,cost:99,power:1e6};
export function newCardError(card,cards,badSentence){
 const whole=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
 if(!/^[a-z0-9][a-z0-9-]{0,63}$/.test(card.id??''))return 'id to małe litery, cyfry i „-” (do 64 znaków).';
 if(cards.some(c=>c.id===card.id))return 'karta o id „'+card.id+'” już jest.';
 if(!card.name)return 'podaj nazwę.';
 for(const [key,label] of [['name','Nazwa'],['character','Postać'],['race','Rasa']])
  if((card[key]??'').length>limits[key])return label+': najwyżej '+limits[key]+' znaków.';
 if(!whole(card.cost,limits.cost))return 'Koszt: liczba całkowita od 0 do '+limits.cost+'.';
 if(card.kind!=='spell'&&!whole(card.power,limits.power))return 'Siła: liczba całkowita od 0 do '+limits.power+'.';
 const bad=badSentence?.(card,[...cards,card])??null;
 return bad===null?null:'gra nie zna zdania „'+bad+'”.';
}
// Import bez ilustracji nie kasuje tej, którą karta o tym samym id ma już w kreatorze.
export function keepImages(current,imported){
 const images=new Map(current.map(c=>[c.id,c.image]));
 return imported.map(c=>!c.image&&images.get(c.id)?{...c,image:images.get(c.id)}:c);
}

export function cardForm(host,data,{onChange=()=>{},upload,abilities}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const changed=()=>onChange(data);
 const number=(label,value,write,step='any')=>{
  const wrap=el('label',label),input=el('input');input.type='number';input.min='0';input.step=step;input.value=value??'';
  input.oninput=()=>{write(input.valueAsNumber);changed();};wrap.append(input);return wrap;
 };
 const fields=(legend,...nodes)=>{const set=el('fieldset');set.className='fields';set.append(el('legend',legend),...nodes);return set;};
 let query='';
 const list=el('div');
 // Pole PNG obok ścieżki; `write` dostaje adres wgranego pliku.
 function artField(path,label,write){
  const art=el('div');art.append(path);
  if(upload){
   const file=el('input');file.type='file';file.accept='image/png';file.setAttribute('aria-label',label);
   file.onchange=async()=>{file.setCustomValidity('');if(!file.files[0])return;try{path.value=await upload(file.files[0]);write(path.value);}catch(e){file.setCustomValidity(e.message);file.reportValidity();}};
   art.append(file);
  }
  return art;
 }
 // Podpowiedź pod opisem; rozstrzyga i tak serwer przy zapisie, tym samym parserem.
 function description(card,label){
  const wrap=el('div'),area=el('textarea'),hint=el('small');
  area.value=card.text??'';area.rows=3;area.style.minWidth='240px';area.maxLength=400;area.setAttribute('aria-label',label);hint.setAttribute('role','status');
  const check=()=>{const bad=abilities?.badSentence(card,data.cards)??null;hint.textContent=bad===null?'':'Gra nie zna zdania: „'+bad+'”';area.setAttribute('aria-invalid',String(bad!==null));};
  area.oninput=()=>{card.text=area.value.trim();check();};check();
  wrap.append(area,hint);return {wrap,area,check};
 }
 function patternHelp(){
  const box=el('details');box.append(el('summary','Jakie zdania w opisie rozumie gra (N = liczba, … = nazwa, [ ] = opcjonalne)'));
  for(const [title,patterns] of Object.entries(abilities?.patterns??{})){
   const items=el('ul');items.append(...patterns.map(text=>el('li',text)));box.append(el('h4',title),items);
  }
  return box;
 }
 function newCardForm(){
  const box=el('details'),note=el('p');box.append(el('summary','Dodaj nową kartę'));note.setAttribute('role','status');
  // Niedodana karta to jeszcze nie zmiana szkicu.
  box.oninput=box.onchange=event=>event.stopPropagation();
  const card={kind:'warrior',color:'yellow',rarity:'common',text:''};
  const field=(label,key,control)=>{const wrap=el('label',label);control.value=card[key]??'';control.addEventListener('input',()=>{card[key]=control.type==='number'?control.valueAsNumber:control.value.trim();text.check();});if(limits[key])control[control.type==='number'?'max':'maxLength']=limits[key];wrap.append(control);return wrap;};
  const textInput=(type='text')=>{const x=el('input');x.type=type;return x;};
  const select=options=>{const x=el('select');x.append(...Object.entries(options).map(([v,t])=>new Option(t,v)));return x;};
  const text=description(card,'Opis nowej karty'),image=textInput(),add=el('button','Dodaj kartę');add.type='button';
  image.oninput=()=>{card.image=image.value.trim();};
  add.onclick=()=>{
   const error=newCardError(card,data.cards,abilities?.badSentence);
   if(error)return void(note.textContent='Błąd: '+error);
   const added=Object.fromEntries(Object.entries(card).filter(([key,v])=>v!==''&&!(key==='power'&&card.kind==='spell')||key==='text'));
   data.cards.push(added);query=added.id;search.value=query;renderList();changed();
   box.replaceWith(newCardForm());host.querySelector('.card-added').textContent='Dodano kartę „'+added.name+'”. Kliknij „Zapisz parametry”, potem „Opublikuj”.';
  };
  const inputs=el('div');inputs.className='fields';
  inputs.append(field('Id','id',textInput()),field('Nazwa','name',textInput()),field('Rodzaj','kind',select({warrior:'Wojownik',spell:'Zaklęcie'})),field('Kolor','color',select(colorNames)),
   field('Koszt','cost',textInput('number')),field('Siła (wojownik)','power',textInput('number')),field('Rzadkość','rarity',select(rarityNames)),field('Postać','character',textInput()),field('Rasa','race',textInput()));
  const art=el('label','Ilustracja');art.append(artField(image,'Wgraj ilustrację nowej karty',path=>{card.image=path;}));
  box.append(inputs,el('label','Opis'),text.wrap,art,add,note);
  return box;
 }
 let search;
 function cardRow(card){
  const tr=el('tr'),cell=node=>{const td=el('td');td.append(node);return td;};
  const input=(key,label,type='number')=>{
   const x=el('input');x.type=type;x.value=card[key]??'';x.setAttribute('aria-label',label+': '+card.name);
   x.oninput=()=>{const value=type==='number'?x.valueAsNumber:x.value.trim();if(value==='')delete card[key];else card[key]=value;changed();};
   return x;
  };
  const rarity=el('select');rarity.setAttribute('aria-label','Rzadkość: '+card.name);
  rarity.append(...Object.entries(rarityNames).map(([v,t])=>new Option(t,v)));rarity.value=card.rarity;
  rarity.onchange=()=>{card.rarity=rarity.value;changed();};
  const text=description(card,'Opis: '+card.name);
  text.area.addEventListener('input',changed);
  const art=artField(input('image','Ilustracja','text'),'Wgraj ilustrację: '+card.name,path=>{card.image=path;changed();});
  tr.append(el('td',card.name+' ('+colorNames[card.color]+') ['+card.id+']'),cell(input('cost','Koszt')),
   cell(card.kind==='spell'?el('span','—'):input('power','Siła')),cell(rarity),cell(input('character','Postać','text')),cell(input('race','Rasa','text')),cell(text.wrap),cell(art));
  return tr;
 }
 function renderList(){
  const found=data.cards.filter(c=>(c.name+' '+c.id).toLocaleLowerCase('pl').includes(query));
  const table=el('table'),head=el('tr');
  for(const label of ['Karta','Koszt','Siła','Rzadkość','Postać','Rasa','Opis','Ilustracja'])head.append(el('th',label));
  table.append(head,...found.slice(0,50).map(cardRow));
  const wide=el('div');wide.style.overflowX='auto';wide.append(table);
  list.replaceChildren(el('p','Kart: '+data.cards.length+(found.length>50?'. Pokazane 50 z '+found.length+', zawęź wyszukiwaniem.':'')),wide);
 }
 // Domyślnie tylko dopisuje nowe id; zastąpienie całej listy to osobny wybór z potwierdzeniem.
 function importBox(){
  const file=el('input'),mode=el('select'),note=el('p'),replace=el('button'),wrap=el('label','Wczytaj karty z pliku JSON'),modeLabel=el('label','Sposób wczytania');
  file.type='file';file.accept='.json,application/json';note.setAttribute('role','status');replace.type='button';replace.hidden=true;
  mode.append(new Option('Dodaj tylko nowe (istniejące bez zmian)','add'),new Option('Zastąp całą listę','replace'));
  wrap.append(file);modeLabel.append(mode);
  let pending=null;
  const reset=()=>{pending=null;replace.hidden=true;note.textContent='';file.value='';};
  const done=message=>{renderList();changed();note.textContent=message+' Kliknij „Zapisz parametry”, potem „Opublikuj”.';};
  // Sam wybór trybu i pliku niczego nie zmienia w szkicu.
  mode.oninput=file.oninput=event=>event.stopPropagation();
  mode.onchange=event=>{event.stopPropagation();reset();};
  file.onchange=async event=>{
   event.stopPropagation();
   try{
    const cards=JSON.parse(await file.files[0].text());
    assertCardList(cards);
    if(mode.value==='add'){
     const result=addNew(data.cards,cards);data.cards=result.cards;file.value='';
     const summary='Dodano '+result.added+', pominięto '+result.skipped+' (id już na liście).';
     if(result.added)done(summary);else note.textContent=summary;
    }else{
     const ids=new Set(cards.map(c=>c.id));
     pending=cards;replace.hidden=false;replace.textContent='Zastąp listę ('+cards.length+' kart)';
     note.textContent='W pliku brakuje '+data.cards.filter(c=>!ids.has(c.id)).length+' kart z obecnej listy. Znikną z gry: gracze ich nie zobaczą, a talie z nimi przestaną być grywalne.';
    }
   }catch(e){reset();note.textContent='Błąd: '+e.message;}
  };
  replace.onclick=()=>{
   if(!pending||!confirmClick('Zastąpić całą listę kart?'))return;
   data.cards=keepImages(data.cards,pending);const count=pending.length;reset();done('Zastąpiono listę: '+count+' kart.');
  };
  const box=el('fieldset');box.className='fields';box.append(el('legend','Import'),modeLabel,wrap,replace,note);
  return box;
 }
 function render(){
  const toggle=el('label','System kart włączony dla graczy (menu, drop, otwieranie, targ)'),enabled=el('input');
  enabled.type='checkbox';enabled.checked=data.enabled;enabled.onchange=()=>{data.enabled=enabled.checked;changed();};toggle.prepend(enabled);
  const searchLabel=el('label','Szukaj karty');search=el('input');search.type='search';search.value=query;
  search.oninput=event=>{event.stopPropagation();query=search.value.trim().toLocaleLowerCase('pl');renderList();};searchLabel.append(search);
  const added=el('p');added.className='card-added';added.setAttribute('role','status');
  host.replaceChildren(toggle,
   fields('Drop i Holo',number('Szansa na kartę z jednego zabójstwa (%)',data.dropPct,v=>data.dropPct=v),number('Holo kosztuje tyle razy więcej Pyłu niż daje zniszczenie',data.holoMultiplier,v=>data.holoMultiplier=v,'1')),
   fields('Szanse rzadkości (%)',...Object.entries(rarityNames).map(([key,label])=>number(label,data.rarityWeights[key],v=>data.rarityWeights[key]=v))),
   fields('Gwarantowana karta w Boosterze (%)',...['very_rare','super_rare'].map(key=>number(rarityNames[key],data.boosterTopWeights[key],v=>data.boosterTopWeights[key]=v))),
   fields('Pył za zniszczenie',...Object.entries(rarityNames).map(([key,label])=>number(label,data.dust[key],v=>data.dust[key]=v,'1'))),
   importBox(),newCardForm(),added,patternHelp(),searchLabel,list);
  renderList();
 }
 render();
 return ()=>data;
}
