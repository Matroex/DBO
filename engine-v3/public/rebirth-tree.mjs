// Wzmocnienia → Umiejętności → Drzewko Odrodzenia [T-008]. Stan przychodzi razem ze stroną Odrodzenia.
import {h} from '/guild-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

// [ścieżka, nazwa, tło, położenie 16 węzłów w % obrazu według rysunków właściciela]
const paths=[
 ['intelligence','Inteligencja','a',[[48.0,5.4],[48.8,20.6],[48.8,38.3],[49.2,50.1],[32.4,54.5],[33.2,43.2],[66.7,44.5],[68.3,55.3],[35.3,31.3],[65.0,31.8],[85.8,38.7],[84.1,16.1],[12.7,15.3],[8.9,39.4],[87.0,59.3],[10.4,61.2]]],
 ['ki','Energia KI','b-plomien',[[48.3,4.3],[48.3,19.5],[48.3,32.5],[35.4,43.6],[61.2,43.6],[31.1,24.1],[63.1,24.4],[69.1,33.0],[25.7,33.6],[81.1,36.1],[14.9,27.8],[17.8,13.5],[36.5,12.6],[58.1,12.8],[74.5,13.3],[49.4,52.1]]],
 ['strength','Siła','c-piesc',[[47.8,4.9],[49.9,12.5],[40.1,13.3],[31.2,14.8],[60.1,12.6],[49.9,26.2],[74.4,21.8],[51.8,39.2],[53.0,58.1],[54.7,75.6],[84.6,12.2],[12.1,24.2],[12.5,39.4],[11.9,56.8],[11.7,73.3],[82.9,39.8]]],
 ['speed','Szybkość','d-but',[[47.3,5.9],[46.9,23.5],[32.4,32.0],[59.2,40.5],[33.2,43.9],[54.2,50.0],[37.3,54.8],[76.4,56.1],[83.0,36.6],[70.6,25.4],[82.8,15.5],[9.3,14.7],[20.7,22.9],[18.9,37.6],[9.5,55.8],[51.1,32.9]]],
 ['endurance','Wytrzymałość','e-sylwetka',[[49.9,5.7],[51.8,18.4],[54.9,28.6],[72.6,28.4],[35.8,27.2],[54.9,38.4],[39.6,41.0],[70.7,42.0],[53.7,55.4],[52.8,62.1],[38.1,61.1],[66.1,62.2],[88.6,15.2],[13.2,14.7],[13.6,37.9],[90.2,38.1]]]
];
const art=name=>'/engine-art/ui/rebirth/'+name+'.webp';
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
 async function send(action,nodes){
  if(busy)return;
  const id=characterId(),path=shown;busy=true;message='';paint();
  try{await api.rebirthTree(id,action,path,nodes);}
  catch(e){message=errors[e.message]??'Nie udało się zapisać drzewka.';}
  finally{busy=false;}
  if(id===characterId())await changed();
 }
 function paint(){
  if(!data)return;
  parts??=build();
  const tree=data.tree,[,label,background,places]=paths.find(p=>p[0]===shown),nodes=tree.paths[shown];
  const bought=tree.path===shown?tree.nodes:0,locked=!!tree.path&&tree.path!==shown;
  const open=i=>!locked&&i===bought&&!!nodes[i].effect&&nodes[i].value>0&&nodes[i].cost>0;
  const stage=h('div',{class:'dbi-tree-stage'},h('img',{class:'dbi-tree-art',src:art('tlo-'+background),alt:''}),...places.map(([x,y],i)=>{
   const state=i<bought?'kupiony':open(i)?'dostepny':'zablokowany';
   const button=h('button',{type:'button',class:'dbi-tree-node '+state,'aria-pressed':String(i===selected),'aria-label':'Węzeł '+(i+1)+(nodes[i].name?': '+nodes[i].name:'')+', '+(i<bought?'kupiony':open(i)?'dostępny':'zablokowany'),onclick:()=>{selected=i;message='';paint();parts.box.querySelector('.dbi-tree-info').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}},
    i?String(i+1):h('img',{src:art('rdzen-zenkai'),alt:''}));
   button.style.left=x+'%';button.style.top=y+'%';button.style.backgroundImage='url('+art('wezel-'+state)+')';
   return button;
  }));
  const node=nodes[selected],info=[h('h3',{},'Węzeł '+(selected+1)+(node.name?' · '+node.name:''))];
  if(node.description)info.push(h('p',{},node.description));
  if(!node.effect)info.push(h('p',{},'Ten węzeł jest jeszcze pusty.'));
  else if(!node.value||!node.cost)info.push(h('p',{},'Ten węzeł nie ma jeszcze ustawionej siły i kosztu.'));
  else info.push(h('p',{},'Efekt: +'+node.value.toLocaleString('pl-PL')+'% · koszt: '+node.cost+' pkt'));
  if(selected<bought)info.push(h('p',{},'Kupiony.'));
  if(open(selected)){
   const button=h('button',{type:'button',class:'dbi-rb-button',onclick:()=>{
    if(confirmClick(tree.path?'Kupić węzeł za '+node.cost+' pkt?':'Ścieżkę wybierasz na zawsze. Kupić węzeł 1 ścieżki '+label+' za '+node.cost+' pkt?'))void send('unlock',bought);
   }},'Odblokuj');
   button.disabled=busy||tree.free<node.cost;info.push(button);
  }
  if(bought&&tree.resetZeni){
   const reset=h('button',{type:'button',class:'dbi-tree-reset',onclick:()=>{if(confirmClick('Zresetować węzły za '+tree.resetZeni+' Zeni? Punkty wrócą, ścieżka zostaje.'))void send('reset',bought);}},'Zresetuj punkty ('+tree.resetZeni+' Zeni)');
   reset.disabled=busy;info.push(reset);
  }
  parts.box.replaceChildren(
   h('p',{class:'dbi-rb-points'},'Wolne punkty odrodzenia: '+tree.free),
   h('div',{class:'dbi-tree-paths'},...paths.map(([id,name])=>h('button',{type:'button','aria-pressed':String(id===shown),onclick:()=>{shown=id;selected=0;message='';paint();}},name+(tree.path===id?' ✓':'')))),
   h('p',{},tree.path?(locked?'Podgląd. Wybrana ścieżka: '+paths.find(p=>p[0]===tree.path)[1]+'.':'Twoja ścieżka.'):'Możesz obejrzeć wszystkie ścieżki. Wybierzesz jedną na zawsze.'),
   stage,h('div',{class:'dbi-tree-info'},...info),h('p',{class:'dbi-rb-message','aria-live':'polite'},message));
 }
 return {set(next){
  if(!next){parts?.tabs.remove();parts?.box.remove();parts=null;data=null;root.classList.remove('show-tree');return;}
  if(forId!==characterId()){forId=characterId();shown=next.tree.path??'strength';selected=0;message='';}
  data=next;paint();
 }};
}
