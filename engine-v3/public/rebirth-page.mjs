// Wzmocnienia → Odrodzenie [T-008]. DOM powstaje raz na postać, potem zmieniamy tylko wartości, więc
// paski, sylwetka i wykres płynnie przechodzą do nowego stanu (bez ruchu przy prefers-reduced-motion).
import {h} from '/guild-view.mjs';
import {confirmClick} from '/confirm-click.mjs';

const errors={rebirth_disabled:'Odrodzenie jest wyłączone.',rebirth_conflict:'Stan się zmienił. Sprawdź dane i spróbuj jeszcze raz.',rebirth_locked:'Nie spełniasz wymagań odrodzenia.',rebirth_training:'Najpierw zakończ i odbierz trening.',rebirth_spirit:'Najpierw zakończ rozwój duchowy.',rebirth_travel:'Najpierw dokończ lot.',rebirth_battle:'Najpierw zakończ walkę na mapie.',rebirth_tower_battle:'Najpierw dokończ walkę w Wieży Mocy.',rebirth_loot:'Najpierw odbierz łup z ostatniej walki.',rebirth_tower_loot:'Najpierw odbierz łup w Wieży Mocy.'};
const axes=[['strength','Siła'],['speed','Szybkość'],['intelligence','Inteligencja'],['endurance','Wytrzymałość'],['divineKi','Boska KI'],['ki','KI']];
const number=(n,digits=0)=>Number(n).toLocaleString('pl-PL',{maximumFractionDigits:digits});
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const svg=(tag,attrs={},...children)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);node.append(...children);return node;};
// Sylwetka: ciemna warstwa i odsłaniana od dołu pełna. Na obrazie 600×800 postać zajmuje wiersze 12–780.
const figure=(name,file)=>h('img',{class:'dbi-rb-'+name,src:'/engine-art/ui/rebirth/sylwetka-'+file+'.webp',alt:''});
// Granica od góry w % wysokości; gotowość rośnie skokami co 1%.
const cut=share=>{const p=Math.floor(share*100+1e-9);return p<=0?100:p>=100?0:(781-7.69*p)/8;};
const reveal=(full,empty,share)=>{full.style.clipPath='inset('+cut(share)+'% 0 0 0)';empty.style.clipPath='inset(0 0 '+(100-cut(share))+'% 0)';};

export function initRebirth({root,api,characterId,visible,menu,changed}){
 // scale: największa statystyka widziana u tej postaci, żeby po odrodzeniu wykres się skurczył.
 let data=null,view=null,busy=false,shownFor=null,request=0,scale=1;

 // Liczby i wykres: przejście od tego, co widać, do nowej wartości.
 const running=new WeakMap();
 function tween(node,target,paint){
  const state=running.get(node)??{now:target.map(()=>0),frame:0};running.set(node,state);
  cancelAnimationFrame(state.frame);
  const from=state.now,started=performance.now(),length=still()?0:1100;
  const step=time=>{
   const t=length?Math.min(1,Math.max(0,(time-started)/length)):1,eased=1-(1-t)**3;
   state.now=target.map((v,i)=>(from[i]??0)+(v-(from[i]??0))*eased);paint(state.now);
   if(t<1)state.frame=requestAnimationFrame(step);
  };
  if(length)state.frame=requestAnimationFrame(step);else step(started);
 }
 const bar=label=>{const fill=h('span',{}),node=h('div',{class:'dbi-rb-bar',role:'progressbar','aria-label':label,'aria-valuemin':'0','aria-valuemax':'100'},fill);
  return {node,set(share){fill.style.width=Math.min(100,share*100)+'%';node.setAttribute('aria-valuenow',String(Math.min(100,Math.floor(share*100))));}};};

 function radar(){
  const point=(i,r)=>{const a=-Math.PI/2+i*Math.PI/3;return [150+Math.cos(a)*r,125+Math.sin(a)*r];};
    const now=svg('polygon',{class:'dbi-rb-now'}),after=svg('polygon',{class:'dbi-rb-after'}),dots=axes.map(()=>svg('circle',{r:'3.5',class:'dbi-rb-dot'}));
  const labels=axes.map(([,label],i)=>{const [x,y]=point(i,108);return svg('text',{x,y:y+4,'text-anchor':Math.abs(x-150)<5?'middle':x>150?'start':'end'},label);});
  const spokes=axes.map((_,i)=>{const [x,y]=point(i,95);return svg('line',{x1:'150',y1:'125',x2:x,y2:y,class:'dbi-rb-ring'});});
  const node=svg('svg',{viewBox:'-50 0 400 250',role:'img',class:'dbi-rb-radar'},...[19,38,57,76,95].map(r=>svg('circle',{cx:'150',cy:'125',r,class:'dbi-rb-ring'})),...spokes,now,after,...dots,...labels);
  return {node,set(stats){
   const max=scale=Math.max(scale,...axes.map(([key])=>stats.current[key]??0));
   const radii=[...axes.map(([key])=>95*(stats.current[key]??0)/max),...axes.map(([key])=>95*(stats.after[key]??0)/max)];
   node.setAttribute('aria-label',axes.map(([key,label])=>label+': teraz '+number(stats.current[key]??0)+', po odrodzeniu '+number(stats.after[key]??0)).join('; '));
   tween(node,radii,values=>{
    now.setAttribute('points',axes.map((_,i)=>point(i,values[i]).join(',')).join(' '));
    after.setAttribute('points',axes.map((_,i)=>point(i,values[i+6]).join(',')).join(' '));
    dots.forEach((dot,i)=>{const [x,y]=point(i,values[i]);dot.setAttribute('cx',x);dot.setAttribute('cy',y);});
   });
  }};
 }

 function build(){
  const readiness=h('strong',{}),removal=h('strong',{}),full=figure('full','pelna'),empty=figure('empty','pusta'),chart=radar(),level=h('span',{}),levelBar=bar('Poziom do odrodzenia'),count=h('span',{});
  const gains=h('ul',{}),message=h('p',{class:'dbi-rb-message','aria-live':'polite'}),pressure=h('p',{class:'dbi-rb-pressure'}),points=h('p',{class:'dbi-rb-points'}),rows=h('div',{class:'dbi-rb-rows'});
  const button=h('button',{type:'button',class:'dbi-rb-button',onclick:()=>void send()},'Odródź się');
  const categories=data.categories.map(c=>{
   const bonus=h('small',{}),progress=bar(c.label),percent=h('span',{class:'dbi-rb-percent'}),value=h('small',{}),earned=h('strong',{});
   progress.node.append(percent);
   rows.append(h('article',{},h('div',{class:'dbi-rb-row-head'},h('h4',{},c.label),bonus,earned),progress.node,value));
   return {bonus,progress,percent,value,earned};
  });
  root.replaceChildren(h('h2',{},'Odrodzenie'),
   h('div',{class:'dbi-rb-top'},
    h('div',{class:'dbi-rb-card'},h('h3',{},'Gotowość do odrodzenia: ',readiness),h('div',{class:'dbi-rb-figure'},empty,full)),
    h('div',{class:'dbi-rb-card'},h('h3',{},'Procent zmniejszenia statystyk: ',removal),chart.node,h('p',{class:'dbi-rb-legend'},h('span',{class:'dbi-rb-key-now'},'teraz'),h('span',{class:'dbi-rb-key-after'},'po odrodzeniu'))),
    h('div',{class:'dbi-rb-card'},h('h3',{},'Wymagania odrodzenia'),h('p',{},'Osiągnij poziom: ',level),levelBar.node,h('p',{},'Odrodzenia: ',count),h('h3',{},'Odrodzenie przyzna Ci:'),gains,button,message)),
   pressure,points,rows);
  // Stan „pusty”, od którego wszystko napełnia się po zbudowaniu strony.
  reveal(full,empty,0);levelBar.set(0);for(const c of categories)c.progress.set(0);
  root.getBoundingClientRect();
  return {readiness,removal,full,empty,chart,level,levelBar,count,gains,message,pressure,points,button,categories};
 }

 function paint(){
  if(!data?.enabled||!visible())return;
  view??=build();
  const d=data,v=view;
  tween(v.readiness,[d.readiness*100],([x])=>v.readiness.textContent=Math.floor(x+1e-9)+'%');
  tween(v.removal,[d.removalPct],([x])=>v.removal.textContent=number(x,1)+'%');
  tween(v.points,[d.points],([x])=>v.points.textContent='Twoje aktualne punkty odrodzenia: '+number(Math.round(x)));
  reveal(v.full,v.empty,d.readiness);
  v.chart.set(d.stats);
  v.level.textContent=number(d.level)+' / '+number(d.wall);v.levelBar.set(d.level/d.wall);
  v.count.textContent=d.count+' / '+d.maxRebirths;
  const earned=d.categories.reduce((sum,c)=>sum+c.points,0);
  v.gains.replaceChildren(...['+'+number(d.nextExpBonusPct-d.expBonusPct)+'% EXP (łącznie +'+number(d.nextExpBonusPct)+'%)','+'+number(earned)+' punktów odrodzenia','bonusy z kategorii poniżej','ścianę poziomu wyższą o '+number(d.wallStep)].map(text=>h('li',{},text)));
  v.pressure.textContent='Boska presja: −'+number(d.pressurePct)+'% statystyk, −'+number(d.expPenaltyPct,1)+'% zdobywanego doświadczenia';
  d.categories.forEach((c,i)=>{
   const row=v.categories[i],own=d.bonuses[c.id];
   row.bonus.textContent='Aktualny możliwy bonus do zdobycia: '+number(c.bonusPct,2)+'% do '+c.bonus+(own?' (masz już '+number(own,2)+'%)':'');
   row.progress.set(c.progress);row.percent.textContent=Math.floor(c.progress*100)+'%';
   row.value.textContent=number(Math.min(c.value,c.goal))+' / '+number(c.goal);
   row.earned.textContent=c.points+' / '+c.maxPoints+' pkt';
  });
  v.button.disabled=busy||!d.canRebirth;
 }

 async function send(){
  if(busy||!data?.canRebirth||!confirmClick('Odrodzić się? Poziom i EXP wrócą do 1, a wytrenowane statystyki zmaleją o '+number(data.removalPct,1)+'%.'))return;
  busy=true;const id=characterId(),parts=view;parts.button.disabled=true;parts.message.textContent='';
  try{
   const next=await api.rebirthNow(id,data.count);
   if(id!==characterId())return;
   data=next;parts.message.textContent='Odrodzenie zakończone.';menu(data);changed();
  }catch(e){parts.message.textContent=errors[e.message]??'Nie udało się odrodzić.';}
  finally{busy=false;paint();}
 }

 async function refresh(){
  const id=characterId(),mine=++request;
  if(!id)return;
  if(id!==shownFor){data=view=null;scale=1;shownFor=id;root.replaceChildren();menu(null);}
  try{
   const next=await api.rebirth(id);
   if(mine!==request||id!==characterId())return;
   data=next;
  }catch{if(mine===request&&visible()&&!view)root.replaceChildren(h('p',{},'Nie udało się wczytać Odrodzenia.'));return;}
  menu(data.enabled?data:null);paint();
 }
 // Wejście na stronę: paski napełniają się od zera.
 return {refresh,off:()=>data?.enabled===false,show(){view=null;root.replaceChildren();paint();void refresh();}};
}
