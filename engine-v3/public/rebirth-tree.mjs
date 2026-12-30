// Wzmocnienia → Umiejętności → Drzewko Odrodzenia [T-008]. Stan przychodzi razem ze stroną Odrodzenia.
import {h} from '/guild-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

// [ścieżka, nazwa, tło, położenie 16 węzłów w % obrazu według rysunków właściciela (rozsunięte do odstępu 16% szerokości, żeby kafelki 15% się nie stykały), ile % wysokości obrazu pokazać (niżej jest pusto)]
const paths=[
 ['intelligence','Inteligencja','a',[[48,5.4],[48.8,20.6],[49.7,38.3],[49.2,50.1],[32.4,54.5],[33.2,43.2],[66.7,44.5],[68.3,55.3],[33.7,31.3],[65.7,31.8],[85.8,38.7],[84.1,16.1],[12.7,15.3],[8.9,39.4],[87,59.3],[10.4,61.2]],67],
 ['ki','Energia KI','b-plomien',[[50.4,5.3],[47.9,25.3],[47.9,35.3],[34.4,45.3],[61.2,45.3],[31.1,23.8],[63.9,25.3],[67.1,35.3],[28.3,33.8],[83.1,36.1],[12.3,27.8],[17.8,13.5],[34.4,12.6],[58.1,15.3],[74.5,13.3],[50.4,55.3]],61],
 ['strength','Siła','c-piesc',[[47.8,5.3],[53.2,15.3],[37.2,15.3],[21.2,14.5],[69.2,12.2],[49.9,26.2],[74.4,22.2],[51.8,39.2],[53,58.1],[54.7,75.6],[85.2,12.2],[12.1,24.5],[12.5,39.4],[11.9,56.8],[11.7,73.3],[82.9,39.8]],81],
 ['speed','Szybkość','d-but',[[47.3,5.9],[46.9,21.7],[33.5,33.2],[59.2,41.7],[33.5,43.9],[54.2,51.7],[37.3,54.8],[76.4,56.1],[83,36.6],[70.6,25.4],[82.8,15.4],[9.3,13.2],[20.7,23.2],[17.5,37.6],[9.5,55.8],[51.1,31.7]],66],
 ['endurance','Wytrzymałość','e-sylwetka',[[49.9,5.7],[51.8,18.4],[54.9,28.5],[72.6,28.4],[35.8,27.2],[55.1,38.5],[39.1,41],[71.1,42],[53.7,53.2],[52.3,63.2],[36.3,61.1],[68.3,63.2],[88.6,15.2],[13.2,14.7],[13.6,37.9],[90.2,38.1]],69]
];
const art=name=>'/engine-art/ui/rebirth/'+name+'.webp';
const pl=n=>Number(n).toLocaleString('pl-PL',{maximumFractionDigits:3});
// Ścieżki z własnymi ikonami węzłów (pozostałe pokazują numer).
const icons={intelligence:'int',ki:'ki',strength:'str',speed:'spd',endurance:'end'};
const stats=['siłę','szybkość','wytrzymałość','inteligencję','KI'];
// [T-009] Opis działania węzła na danym poziomie. v: siła, k: koszt KI, p: siła dodatkowa, t: odnowienie w turach.
const effects={
 zenkaiPvm:v=>v+'% szansy na Zenkai Power po walce PvM',overLevel:v=>'+'+v+'% zdobywanego doświadczenia',trainings:v=>'+'+v+'% bazowej wartości treningu',
 kiZap:(v,k,p,t,n)=>Math.min(100,n)+'% szansy na obrażenia równe '+p+'% Twojej KI. Koszt '+k+'% maks. KI, odnowienie '+t+' tur',
 kiAttack:v=>'ataki silniejsze o '+v+'% Twojej KI',kiShare:v=>v+'% KI przechodzi po równo na siłę, szybkość, wytrzymałość i inteligencję',
 kiIgnore:v=>v+'% obrażeń technik pomija redukcję obrażeń technik',kiEndurance:v=>'wytrzymałość +'+v+'% Twojej KI',kiMind:v=>'inteligencja przeciwnika −'+v+'% Twojej KI',
 kiDrain:(v,k,p,t)=>v+'% szansy na wyssanie '+p+'% KI przeciwnika. Koszt '+k+' KI, odnowienie '+t+' tur',
 kiTraining:v=>'+'+v+'% wyniku treningu KI',
 kiAura:(v,k,p,t,n)=>'gdy masz więcej KI, przeciwnik traci tę różnicę (najwyżej '+p+'% statystyki): '+stats.slice(0,n).join(', '),
 kiDisintegrate:(v,k,p)=>p+'% szansy co turę, po trafieniu przeciwnik traci '+v+'% maks. HP co turę do końca walki',
 kiAwaken:(v,k,p)=>v+'% szansy na KI większą o '+p+'% w walce',
 kiDominance:(v,k,p)=>'+'+v+' do bazowych obrażeń technik za każdy 1% przewagi KI (liczone do '+p+'%)',
 kiOverload:(v,k,p,t)=>v+'% szansy na przeładowanie: techniki +'+p+'% do końca walki. Koszt '+k+'% aktualnego KI, odnowienie '+t+' tur',
 // [T-012] Siła. n: siła węzła jako liczba, level: poziom, r: reguły ścieżek z kreatora.
 strCrush:(v,k,p,t,n)=>Math.min(100,n)+'% szansy na zmiażdżenie: przeciwnik traci '+p+'% obrony do końca walki. Koszt '+k+' KI, odnowienie '+t+' tur',
 strVigor:v=>'zdrowie +'+v+' za każdy punkt przewagi siły nad przeciwnikiem',
 strWeak:(v,k,p,t,n,level,r)=>(level>=r.weakTopLevel?pl(r.weakShownTopPct)+'% szans na trafienie w słaby punkt (punkty: '+pl(r.weakTopPoints)+')':pl(r.weakShownPct)+'% szans na trafienie w słaby punkt')+', każde trafienie pogłębia ranę o '+v+'% zadanych obrażeń',
 strTwin:(v,k,p)=>v+'% szansy, że do końca walki dodajesz do ataku ciosy: '+p,
 strFrenzy:(v,k,p)=>v+'% szansy na wszystkie statystyki większe o '+p+'% w walce',
 strWrath:(v,k,p)=>'za każde '+p+'% straconego HP obrażenia +'+v+'%',
 strDaze:(v,k,p,t,n)=>Math.min(100,n)+'% szansy, że wróg nie wyprowadzi ciosu przez '+p+' tur. Koszt '+k+' KI, odnowienie '+t+' tur',
 strGiant:v=>'obrażenia krytyczne +'+v+'%, gdy masz więcej siły niż wróg wytrzymałości i inteligencji razem',
 strSurge:(v,k,p)=>v+'% szansy na siłę większą o '+p+'% w walce',
 strFinish:v=>'dobijasz przeciwnika, który ma mniej niż '+v+'% HP',
 strTraining:v=>'+'+v+'% wyniku treningu siły',
 strThird:(v,k,p)=>'co '+p+'. trafiony atak zadaje dodatkowo '+v+'% pozostałego HP celu',
 strRage:(v,k,p,t,n,level,r)=>'przez '+p+' tur HP nie spada poniżej '+v+'%. Koszt '+k+' KI, odnowienie '+t+' tur. Samo odpala się poniżej '+pl(r.rageAutoHpPct)+'% HP',
 // [T-013] Szybkość.
 spdStrike:(v,k,p,t)=>'cios za '+v+' + '+p+'% Twojej szybkości, pomija obronę i unik. Koszt '+k+' KI, odnowienie '+t+' tur',
 spdCounter:v=>'po uniku kontra za '+v+'% Twojej szybkości',
 spdMomentum:v=>'gdy jesteś szybszy, '+v+'% różnicy szybkości dodaje się do siły i KI',
 spdLastDodge:(v,k,p,t,n)=>'przy szansie na unik od '+pl(Number(p.replace(',','.'))-n)+'% nieudany unik losuje się drugi raz',
 spdWind:(v,k,p)=>'za każdy 1% przewagi szybkości siła, wytrzymałość, inteligencja i KI +'+v+'% (liczone do '+p+'%)',
 spdFlurry:(v,k,p)=>'co '+p+'. atak to seria pełnych ciosów: '+v,
 spdConfuse:(v,k,p,t,n)=>Math.min(100,n)+'% szansy, że wróg nie wyprowadzi ciosu przez '+p+' tur. Koszt '+k+' KI, odnowienie '+t+' tur',
 spdTempo:v=>'statystyki i bonusy wroga −'+v+'%',
 spdBurst:(v,k,p)=>v+'% szansy na szybkość większą o '+p+'% w walce',
 spdReply:v=>'po udanym uniku od razu cios za '+v+'% Twojego ataku',
 spdTraining:v=>'+'+v+'% wyniku treningu szybkości',
 spdBlade:v=>'+'+v+'% Twojej szybkości do obrażeń i obrażeń technik',
 spdPerfect:(v,k,p,t,n)=>Math.min(100,n)+'% szansy, że przez '+p+' tur omijasz każdy cios, także nieuchronny. Koszt '+k+' KI, odnowienie '+t+' tur',
 // [T-014] Inteligencja.
 intMirror:(v,k,p,t,n,level,r)=>'za każde '+p+'% przewagi inteligencji następny atak wroga rani też jego za '+v+'% zadanych obrażeń (najwyżej ataków: '+r.mirrorMaxAttacks+'). Koszt '+k+' KI, odnowienie '+t+' tur',
 intShield:v=>'zdrowie i obrona +'+v+' za każdy punkt przewagi inteligencji nad przeciwnikiem',
 intBonus:v=>'Twoje bonusy w walce (np. szansa na krytyk) +'+v+' pkt proc.',
 intFirst:(v,k,p)=>'zaczynasz walkę; obrażenia +'+v+'% za każdy 1% przewagi inteligencji (liczone do '+p+'%)',
 intSteal:v=>v+'% szansy na przechwycenie techniki lub umiejętności wroga; użyjesz jej za darmo w następnym ataku',
 intGenius:v=>'siła, szybkość, wytrzymałość i KI +'+v+' za każdy punkt przewagi inteligencji',
 intStance:(v,k,p,t)=>'obrażenia równe '+v+'% Twojej inteligencji, wróg traci tury: '+p+'. Koszt '+k+' KI, odnowienie '+t+' tur',
 intDuel:v=>'sam na sam: bonusy wroga −'+v+' pkt proc.',
 intInsight:(v,k,p)=>v+'% szansy na inteligencję większą o '+p+'% w walce',
 intRead:v=>'ataki, techniki i umiejętności przeciw Tobie chybiają dodatkowo z szansą '+v+'%',
 intTraining:v=>'+'+v+'% wyniku treningu inteligencji',
 intLast:v=>'raz na walkę śmiertelny cios nic Ci nie robi, a '+v+'% jego obrażeń wraca do wroga',
 intParalyze:(v,k,p,t)=>'atak, obrona, HP i KI wroga −'+v+'% do końca walki. Koszt '+k+' KI, odnowienie '+t+' tur',
 // [T-011] Wytrzymałość.
 endWave:(v,k,p,t,n)=>Math.min(100,n)+'% szansy na falę: do końca walki co turę obrażenia równe '+p+'% Twojej wytrzymałości. Koszt '+k+' KI, odnowienie '+t+' tur',
 endStrength:v=>'siła +'+v+'% Twojej wytrzymałości',endReflect:v=>'odbijasz '+v+'% otrzymanych obrażeń',
 endStone:v=>v+'% siły, szybkości, inteligencji i KI przechodzi w wytrzymałość',endDrain:v=>'leczysz się o '+v+'% zadanych obrażeń',
 endBastion:(v,k,p)=>'+'+v+'% obrony i życia za każdy 1% przewagi wytrzymałości (liczone do '+p+'%)',
 endRegen:(v,k,p,t)=>'leczysz '+v+'% maks. HP. Koszt '+k+' KI, odnowienie '+t+' tur',
 endMountain:v=>'gdy masz więcej wytrzymałości, '+v+'% różnicy dodaje się do wszystkich Twoich statystyk',
 endWill:(v,k,p)=>v+'% szansy na wytrzymałość większą o '+p+'% w walce',
 endSecond:(v,k,p)=>'raz na walkę, poniżej '+p+'% HP: leczysz '+v+'% maks. HP i tyle samo obrażeń dostaje przeciwnik',
 endTraining:v=>'+'+v+'% wyniku treningu wytrzymałości',
 endFury:(v,k,p)=>'za każde '+p+'% straconego HP ataki i techniki +'+v+'%',
 endCharge:(v,k,p,t)=>'obrona spada do zera, a ataki i techniki zyskują '+v+'% jej wartości przez '+p+' tur. Koszt '+k+' KI, odnowienie '+t+' tur'
};
function effectText(node,level,rules){
 // Węzeł 15: siła to 1. poziom, przyrost od 2.
 const value=Math.round((node.value+node.step*(node.effect==='kiDominance'?level-1:level))*1000)/1000,cost=node.kiCost+node.kiCostStep*level;
 return Object.hasOwn(effects,node.effect)?effects[node.effect](pl(value),pl(cost),pl(node.extra),node.cooldown,value,level,rules):'+'+pl(value)+'% (bonus kategorii)';
}
const errors={rebirth_disabled:'Odrodzenie jest wyłączone.',rebirth_locked:'Drzewko otwiera się po pierwszym odrodzeniu.',rebirth_conflict:'Stan się zmienił. Spróbuj jeszcze raz.',tree_path_locked:'Masz już wybraną inną ścieżkę.',tree_node_closed:'Tego węzła nie da się teraz kupić.',tree_points:'Masz za mało punktów odrodzenia.',insufficient_funds:'Masz za mało Zeni.'};

export function initRebirthTree({root,api,characterId,changed}){
 let data=null,shown='strength',selected=0,busy=false,message='',parts=null,forId=null;
 function build(){
  const tabs=h('div',{class:'dbi-tree-tabs'}),box=h('div',{class:'dbi-tree'});
  const mode=(tree,label)=>h('button',{type:'button','aria-pressed':String(!tree),onclick:()=>{
   root.classList.toggle('show-tree',tree);
   for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.textContent===label));
  }},label);
  tabs.append(mode(false,'Umiejętności'),mode(true,'Drzewko Odrodzenia'));
  root.querySelector('header').after(tabs);root.append(box);
  return {tabs,box};
 }
 async function send(action,node,level){
  if(busy)return;
  const id=characterId(),path=shown;busy=true;message='';paint();
  try{await api.rebirthTree(id,action,path,node,level);}
  catch(e){message=errors[e.message]??'Nie udało się zapisać drzewka.';}
  finally{busy=false;}
  if(id===characterId())await changed();
 }
 function paint(){
  if(!data)return;
  parts??=build();
  const tree=data.tree,[,label,background,places,height]=paths.find(p=>p[0]===shown),nodes=tree.paths[shown];
  const locked=!!tree.path&&tree.path!==shown,levels=tree.path===shown?tree.levels:nodes.map(()=>0),total=levels.reduce((a,b)=>a+b,0);
  // Najwyżej tyle poziomów węzła na odrodzenie, ile ustawia kreator; kolejny węzeł otwiera 1. poziom poprzedniego.
  const ready=i=>!!nodes[i].effect&&nodes[i].value+nodes[i].step>0&&nodes[i].cost>0,cap=i=>Math.min(nodes[i].levels,tree.levelsPerRebirth*data.count);
  const open=i=>!locked&&ready(i)&&(!i||levels[i-1]>0)&&levels[i]<cap(i);
  const stage=h('div',{class:'dbi-tree-stage '+shown},h('img',{class:'dbi-tree-art',src:art('tlo-'+background),alt:''}),...places.map(([x,y],i)=>{
   const state=open(i)?'dostepny':levels[i]?'kupiony':'zablokowany';
   const button=h('button',{type:'button',class:'dbi-tree-node '+state,'aria-pressed':String(i===selected),'aria-label':'Węzeł '+(i+1)+(nodes[i].name?': '+nodes[i].name:'')+', '+(levels[i]?'poziom '+levels[i]+', ':'')+(open(i)?'dostępny':levels[i]?'kupiony':'zablokowany'),onclick:()=>{selected=i;message='';paint();parts.box.querySelector('.dbi-tree-info').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}},
    Object.hasOwn(icons,shown)?h('img',{src:art(icons[shown]+'-'+String(i+1).padStart(2,'0')),alt:''}):i?String(i+1):h('img',{src:art('rdzen-zenkai'),alt:''}),levels[i]?h('small',{},h('i',{},String(levels[i]))):'');
   button.style.left=x+'%';button.style.top=y*100/height+'%';button.style.backgroundImage='url('+art('wezel-'+state)+')';
   return button;
  }));
  const board=h('div',{class:'dbi-tree-board'},stage);board.style.setProperty('--ratio',String(62.5/height));
  stage.style.aspectRatio='500 / '+8*height;stage.firstChild.style.height=1e4/height+'%';
  const node=nodes[selected],level=levels[selected],info=[h('h3',{},'Węzeł '+(selected+1)+(node.name?' · '+node.name:''))];
  if(node.description)info.push(h('p',{},node.description));
  if(!node.effect)info.push(h('p',{},'Ten węzeł jest jeszcze pusty.'));
  else if(!ready(selected))info.push(h('p',{},'Ten węzeł nie ma jeszcze ustawionej siły i kosztu.'));
  else{
   info.push(h('p',{},'Poziom '+level+' / '+node.levels+' · koszt poziomu: '+node.cost+' pkt'));
   if(level)info.push(h('p',{},'Teraz: '+effectText(node,level,tree.kiRules)));
   if(level<node.levels)info.push(h('p',{},'Następny poziom: '+effectText(node,level+1,tree.kiRules)));
   if(level&&level<node.levels&&level>=cap(selected))info.push(h('p',{},'Kolejny poziom po następnym odrodzeniu (poziomów na odrodzenie: '+tree.levelsPerRebirth+').'));
  }
  if(open(selected)){
   const button=h('button',{type:'button',class:'dbi-rb-button',onclick:()=>{
    if(confirmClick(tree.path?'Kupić poziom za '+node.cost+' pkt?':'Ścieżkę wybierasz na zawsze. Kupić węzeł 1 ścieżki '+label+' za '+node.cost+' pkt?'))void send('unlock',selected,level);
   }},level?'Ulepsz':'Odblokuj');
   button.disabled=busy||tree.free<node.cost;info.push(button);
  }
  // Umiejętności drzewka odpalają się same na mapie, w wieżach i na bossach; gracz może to wyłączyć.
  if(nodes.some((n,i)=>levels[i]&&['kiZap','kiDrain','kiOverload','endWave','endRegen','endCharge','strCrush','strDaze','strRage','spdStrike','spdConfuse','spdPerfect','intMirror','intStance','intParalyze'].includes(n.effect))){
   const toggle=h('button',{type:'button',class:'dbi-tree-reset','aria-pressed':String(tree.auto),onclick:()=>void send('auto',0,tree.auto?0:1)},'Umiejętności odpalają się same (mapa, wieże, bossy): '+(tree.auto?'TAK':'NIE'));
   toggle.disabled=busy;info.push(toggle);
  }
  if(total&&tree.resetZeni){
   const reset=h('button',{type:'button',class:'dbi-tree-reset',onclick:()=>{if(confirmClick('Zresetować węzły za '+tree.resetZeni+' Zeni? Punkty wrócą, ścieżka zostaje.'))void send('reset',0,total);}},'Zresetuj punkty ('+tree.resetZeni+' Zeni)');
   reset.disabled=busy;info.push(reset);
  }
  parts.box.replaceChildren(
   h('p',{class:'dbi-tree-points'},'Wolne punkty odrodzenia:',h('strong',{},String(tree.free))),
   h('div',{class:'dbi-tree-paths'},...paths.map(([id,name])=>h('button',{type:'button','aria-pressed':String(id===shown),onclick:()=>{shown=id;selected=0;message='';paint();}},name+(tree.path===id?' ✓':'')))),
   h('p',{class:'dbi-tree-note'},tree.path?(locked?'Podgląd. Wybrana ścieżka: '+paths.find(p=>p[0]===tree.path)[1]+'.':'Twoja ścieżka.'):'Możesz obejrzeć wszystkie ścieżki. Wybierzesz jedną na zawsze.'),
   h('div',{class:'dbi-tree-main'},board,h('div',{class:'dbi-tree-info'},...info)),h('p',{class:'dbi-rb-message','aria-live':'polite'},message));
 }
 return {set(next){
  if(!next){parts?.tabs.remove();parts?.box.remove();parts=null;data=null;root.classList.remove('show-tree');return;}
  if(forId!==characterId()){forId=characterId();shown=next.tree.path??'strength';selected=0;message='';}
  data=next;paint();
 }};
}
