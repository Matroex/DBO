// Menu, ekran startowy i obrazki Panelu Twórcy. Edytory i ich zapis zostają w content-studio.mjs.
import {installItemPicker,pictureList,picture,artUrl,portraitUrl,questPicture} from '/creator-gallery.mjs';

// [nazwa, panel, dział kreatora map, ikona, opis]
// Menu ma działy z nagłówkami; „Dla zaawansowanych” jest zwinięty, bo to dawne formularze i duplikaty widoków z mapy.
const startEntry=['Start','startPanel',null,'🏠','Od czego zacząć'];
const sections=[
 ['Świat gry',[
  ['Mapy','mapsPanel','maps','🗺️','Rysuj teren, stawiaj postacie i obiekty'],
  ['Questy i dialogi','mapsPanel','quests','📜','Zadania, rozmowy i nagrody'],
  ['Potwory i bossowie','mapsPanel','enemies','👾','Kto walczy na której mapie'],
  ['World Bossy','bossPanel',null,'🐲','Wędrujący bossowie, łup i czasy'],
  ['Światowe World Bossy','groupBossPanel',null,'🌍','Bossowie dla wielu graczy naraz'],
  ['Przedmioty na mapie','mapsPanel','pickups','📍','Rzeczy do podniesienia z ziemi']
 ],true],
 ['Postacie NPC',[
  ['Handlarze','coreRulesPanel','shops','🛒','Sklepy NPC i ich towar'],
  ['Skup od graczy','coreRulesPanel','sale','💰','Co gracz może sprzedać i za ile'],
  ['Kowale','coreRulesPanel','blacksmiths','⚒️','Kowale NPC i wymiana pyłu'],
  ['Łowcy głów','coreRulesPanel','headhunters','🎯','Zlecenia dzienne i nagrody'],
  ['Bulma','coreRulesPanel','keepers','💊','Magazyn i przenośne kapsuły'],
  ['Mistrz Znaków','coreRulesPanel','mark_rules','🔷','Znaki: procenty, szanse Sakwy, ceny i NPC'],
  ['Wyniesienie technik','coreRulesPanel','ascension','✨','Boska technika: % za punkt Boskiej KI'],
  ['Księgi technik','coreRulesPanel','technique_books','📖','Szansa udanego czytania Księgi rozwoju']
 ],true],
 ['Przedmioty',[
  ['Przedmioty','itemPanel',null,'⚔️','Lista, statystyki, obrazki; co jest do dokończenia'],
  ['Szkatułki i klucze','coreRulesPanel','chest_rules','🎁','Ukryty drop i losowana zawartość'],
  ['Karty DBOIdle','coreRulesPanel','card_rules','🃏','Włącznik, szanse, Pył i lista kart'],
  ['Tytuły','itemPanel','titles','🏷️','Nazwa, kolor i statystyki tytułu; „+ Nowy tytuł”'],
  ['Wytwarzanie','craftPanel',null,'🔨','Co kowal robi z jakich składników'],
  ['Ulepszanie','upgradePanel',null,'✨','Koszt i szansa kolejnych poziomów (+1, +2…)'],
  ['Plany i czipy','planRulesPanel',null,'💾','Losowe bonusy z planów, czipów i zwojów'],
  ['Sety','setPanel',null,'🛡️','Bonusy za komplet przedmiotów PvP'],
  ['Znaki','signRulesPanel',null,'🔣','Bonusy przedmiotów-znaków']
 ],true],
 ['Zasady gry',[
  ['Wieża Mocy','coreRulesPanel','power_tower','🗼','Piętra, bossowie, drop i nagrody za progi'],
  ['Wysoka Wieża','coreRulesPanel','high_tower','🏯','Dungeon: poziom, piętra, wejścia i skrzynie'],
  ['Techniki walki','techniquePanel',null,'💥','Ataki specjalne i ich ulepszenia'],
  ['Bonusy form finalnych','coreRulesPanel','form_pool','🌟','Pula bonusów: nazwy, kroki, maks. poziom i ceny'],
  ['Medale','medalPanel',null,'🏅','20 medali: licznik, bonus i 5 stopni'],
  ['Cząsteczki','particlePanel',null,'✨','Nazwy, grafiki i szansa dropu cząsteczek'],
  ['Parametry gry','coreRulesPanel',null,'📊','Wzory, limity, ceny i nagrody (wybierz z listy)'],
  ['Poziomy kowalstwa','smithRulesPanel',null,'📈','Ile doświadczenia daje kowalowi każda próba'],
  ['Limit bossów','bossDailyPanel',null,'⏳','Ile razy dziennie można walczyć z bossem']
 ],true],
 ['Publikacja',[
  ['Publikacja','releasePanel',null,'🚀','Sprawdź zmiany i pokaż je graczom']
 ],true],
 ['Dla zaawansowanych',[
  ['Questy jako formularz','questEditor',null,'🧾','To samo co „Questy i dialogi”, ale z polami i JSON'],
  ['Przeciwnicy: statystyki i łupy','enemyEditor',null,'🎒','Statystyki potworów i tabele łupów'],
  ['Znajdźki jako formularz','pickupPanel',null,'📌','To samo co „Przedmioty na mapie”, ale z ID'],
  ['Kontrola map','mapsPanel','publish','🧭','Geometria i historia map']
 ],false]
];
const allEntries=[startEntry,...sections.flatMap(section=>section[1])];

export function createShell({el,shown,definitions,maps,itemArtUrl}){
 const nav=el('studioTabs'),shell=nav.parentElement,frame=el('mapsFrame');
 const rows=kind=>definitions().filter(d=>d.kind===kind);
 const find=(kind,id)=>definitions().find(d=>d.kind===kind&&d.id===id);
 const mapArt=id=>artUrl(maps().find(m=>m.id===id)?.art);
 const itemArt=id=>itemArtUrl(find('item',id)?.data.image);
 const questArt=id=>questPicture(maps(),id,find('quest',id)?.data.mapId);
 const enemyArt=id=>{
  const enemy=find('enemy',id);if(enemy)return portraitUrl(enemy.data.name);
  const table=find('loot_table',id)?.data;return itemArt((table?.rows??table?.entries)?.[0]?.itemId);
 };
 // Cel to ID przedmiotu, przeciwnika, mapy albo nazwa moba.
 const targetArt=value=>{
  const enemy=find('enemy',value)??rows('enemy').find(d=>d.data.name===value);
  return itemArt(value)??(enemy?portraitUrl(enemy.data.name):mapArt(value));
 };

 let current='startPanel',tab=null;
 const buttons=[];
 // Która pozycja menu pasuje do wybranego zestawu parametrów.
 function rulesTab(){
  const value=el('coreRuleSelect').value;
  return value==='shops'?el('coreRulesPanel').dataset.shop??'shops':['blacksmiths','headhunters','keepers','mark_rules','chest_rules','card_rules','ascension','technique_books'].includes(value)||value==='power_tower'||value==='high_tower'?value:'';
 }
 function mark(){
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.panel===current&&(current!=='mapsPanel'||b.dataset.tab===tab)&&(current!=='coreRulesPanel'||(b.dataset.tab??'')===rulesTab())));
  nav.querySelector('[aria-pressed=true]')?.closest('details')?.setAttribute('open','');
 }
 function select(panel,next=null){
  current=panel;
  for(const entry of allEntries)el(entry[1]).hidden=entry[1]!==panel;
  shell.classList.toggle('on-maps',panel==='mapsPanel');
  // Pasek u góry (Zapisz wszystko, Opublikuj) jest taki sam w każdym dziale; starsze osobne przyciski
  // „Zapisz misję / Sprawdź / Publikuj katalog / Przywróć” zastąpiły Zapisz wszystko i dział Publikacja.
  if(panel==='mapsPanel'){
   tab=next??tab??'maps';window.dboMapsTab=tab;
   frame.contentWindow?.dboOpenTab?.(tab);
  }
  mark();shown(panel);
 }
 // Kreator map sam przełącza działy (np. „Edytuj quest” z mapy), więc menu idzie za nim.
 window.dboMapsShown=next=>{tab=next;window.dboMapsTab=next;if(current==='mapsPanel')mark();};

 function item([label,panel,next,icon,description]){
  const button=document.createElement('button');button.type='button';button.dataset.panel=panel;if(next)button.dataset.tab=next;
  button.setAttribute('aria-label',label);button.title=label+' — '+description;
  button.append(Object.assign(document.createElement('i'),{textContent:icon}),Object.assign(document.createElement('b'),{textContent:label}),Object.assign(document.createElement('small'),{textContent:description}));
  button.onclick=()=>{
   // Pozycja menu może wskazać konkretny zestaw w panelu parametrów.
   // „Tytuły” to ten sam edytor przedmiotów z filtrem na tytuły, „Przedmioty” pokazuje wszystko.
   if(panel==='itemPanel'){const filter=el('itemFilter');filter.value=next==='titles'?'title':'';filter.dispatchEvent(new Event('change'));el('itemPanel').querySelector('h2').textContent=next==='titles'?'Tytuły':'Przedmioty';}
   const rules=panel==='coreRulesPanel'&&next?el('coreRuleSelect'):null;
   // Handlarze i skup to dwa widoki jednego zestawu 'shops'.
   if(rules)el(panel).dataset.shop=next;
   if(rules&&!rules.disabled){rules.value=next==='sale'?'shops':next;rules.dispatchEvent(new Event('change'));}
   select(panel,next);
  };buttons.push(button);return button;
 }
 nav.append(item(startEntry),...sections.map(([title,entries,open])=>{
  const box=document.createElement('details');box.open=open;box.append(Object.assign(document.createElement('summary'),{textContent:title}),...entries.map(item));return box;
 }));

 // Obrazki w polach wyboru
 const add=(id,options)=>{
  const control=el(id),box=pictureList(control,options),anchor=control.closest('label')??control;
  anchor.after(box);
 };
 add('itemSelect',{art:itemArt,icon:'📦',replace:true});
 add('enemySelect',{art:enemyArt,icon:'👾',replace:true});
 add('quests',{art:questArt,icon:'📜',replace:true});
 add('craftSelect',{art:id=>{const d=find('recipe','smith-crafting')?.data?.[id];return itemArt(d?.outputs?.[0]??d?.output??d?.itemId);},icon:'🔨',replace:true});
 add('pickupSelect',{art:id=>itemArt(find('pickup',id)?.data.itemId),icon:'📍',replace:true});
 const particleOf=id=>find('combat_rules','particles')?.data.particles?.find(p=>'particle:'+p.id===id);
 installItemPicker(id=>!!find('item',id)||!!particleOf(id),id=>itemArt(id)||artUrl(particleOf(id)?.image),id=>find('item',id)?.data??(particleOf(id)?{slot:'particle'}:undefined),()=>{
  const items=new Map(rows('item').map(d=>[d.id,d.data]));
  return {art:id=>items.has(id)?itemArtUrl(items.get(id).image):artUrl(particleOf(id)?.image),definition:id=>items.get(id)??(particleOf(id)?{slot:'particle'}:undefined)};
 });
 for(const id of ['newMap','mapId','stepMap','pickupMap'])add(id,{art:mapArt,icon:'🗺️',collapsed:true,title:'Wybierz mapę z obrazków'});
 add('target',{art:targetArt,icon:'🎯',collapsed:true,title:'Wybierz cel z obrazków'});

 // Czy zmiany idą do szkicu — prostymi słowami.
 const state=el('draftState'),revision=el('revision');
 new MutationObserver(()=>{
  const editing=revision.textContent.includes('· szkic');
  state.textContent=editing?'✏️ Edytujesz szkic — gracze nie widzą zmian, dopóki nie opublikujesz.':'👀 Tylko oglądasz — kliknij „Rozpocznij edycję”, żeby coś zmienić.';
  state.classList.toggle('editing',editing);
 }).observe(revision,{childList:true,characterData:true,subtree:true});

 // Ekran startowy
 const tiles=[
  ['Zmień lub dodaj mapę','mapsPanel','maps',()=>maps().map(m=>artUrl(m.art)).filter(Boolean),()=>maps().length+' map'],
  ['Napisz quest','mapsPanel','quests',()=>rows('quest').slice(0,4).map(d=>questArt(d.id)).filter(Boolean),()=>rows('quest').length+' questów'],
  ['Ustaw potwory i bossów','mapsPanel','enemies',()=>rows('enemy').map(d=>portraitUrl(d.data.name)),()=>rows('enemy').length+' przeciwników'],
  ['Dodaj przedmiot','itemPanel',null,()=>rows('item').map(d=>itemArt(d.id)).filter(Boolean),()=>rows('item').length+' przedmiotów'],
  ['Pokaż zmiany graczom','releasePanel',null,()=>[],()=>'Sprawdzenie i publikacja']
 ];
 function start(){
  el('startTiles').replaceChildren(...tiles.map(([title,panel,next,pictures,count])=>{
   const button=document.createElement('button');button.type='button';
   const strip=document.createElement('span');strip.className='strip';
   const art=[...new Set(pictures())].slice(0,4);
   strip.append(...(art.length?art.map(a=>picture(a)):[Object.assign(document.createElement('i'),{textContent:'🚀'})]));
   button.append(strip,Object.assign(document.createElement('b'),{textContent:title}),Object.assign(document.createElement('small'),{textContent:count()}));
   button.onclick=()=>select(panel,next);return button;
  }));
 }
 select('startPanel');
 return {loaded:start,select};
}
