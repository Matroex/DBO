// Widok walki ręcznej Wysokiej Wieży [52b–52e]: tła, arkusze animacji i panel z przyciskami.
// Wyniki liczy serwer; tu z różnic między kolejnymi stanami powstają tylko animacje.
const ART='/engine-art/ui/wieza/';
const BOSSES=['kamienny-wartownik','rycerz-popiolu','zelazny-dowodca','czarny-paladyn','wladca-wiezy'];
const GUARDS={'Rycerz wieży':'rycerz-wiezy','Rycerz elity':'rycerz-elity','Strażnik wieży':'straznik-wiezy'};
const RACES=['saiyan','ziemianin','nameczanin','demon-mrozu','majin'];
export const floorArt=floor=>(floor-1)%5+1;
export const foeArt=(foe,i,floor)=>foe.boss?BOSSES[(floor-1)%5]:GUARDS[foe.name]??Object.values(GUARDS)[i%3];
// Widok boczny: postać idzie w prawo, próg bramy na tłach wypada przy x≈669.
export const heroX=position=>80+position,foeX=z=>120+z;
const FEET=245,TELEGRAPH=800,FLIGHT=200;
// Arkusz chodu z mapy ma wiersze: przód, tył, w lewo, w prawo (jak spriteDirection).
const WALK_RIGHT=3*96;
// [pierwsza klatka, liczba, ms na klatkę] według LISTA.md [52e].
const HERO={punch:[0,8,50],ki:[8,16,50],release:[20,4,50],dodge:[24,9,50],hit:[33,7,50]};
const FOE={stance:[0,4,150],march:[4,4,100],attack:[24,8,50],hit:[32,4,75],death:[36,12,50]};
const loop=([from,count,ms],now)=>from+Math.floor(now/ms)%count;
const once=([from,count,ms],time)=>time<0||time>=count*ms?null:from+Math.floor(time/ms);

// Paczka ticków po 25 ms: co 250 ms, a po zmianie klawiszy już po 125 ms. Nowe klawisze cofają się najwyżej o 125 ms.
// Cisza w sieci dłuższa niż paczka (400 ms) nie jest doganiana.
export const TOWER_BATCH_MS=16*25;
export function manualTowerBatch(elapsedMs,bits,sentBits,capMs=TOWER_BATCH_MS){
 const ticks=Math.floor(Math.min(capMs,elapsedMs)/25),changed=bits!==sentBits;
 if(ticks<(changed?5:10))return null;
 return Array.from({length:ticks},(_,i)=>changed&&sentBits!==null&&i<ticks-5?sentBits:bits);
}
// Podczas zamachu bossa paczka to 10 ticków, więc stan wraca częściej i odskok zdąża. Koszt: przy wolnym łączu walka wtedy zwalnia.
export const TOWER_WINDUP_BATCH_MS=10*25;
const bossWindup=tower=>!!tower?.foes.some(f=>f.boss&&f.hp>0&&f.windupMs!==null);
// Puls strony: co tyle sprawdzamy klawisze i zegar walki.
export const runManualTowerPulse=step=>setInterval(step,25);
// Zegar walki: kiedy i jaką paczkę wysłać. blocked to inne zajęcie strony, które wstrzymuje walkę; tower to ostatni stan z serwera.
export function createManualTowerClock(){
 let at=0,sent=null,stepping=false;
 const reset=now=>{at=now;sent=null;};
 return {
  reset,
  take(now,bits,blocked,tower){
   // Własny krok w drodze nie zatrzymuje zegara walki, choć sam też blokuje stronę.
   if(stepping)return null;
   if(blocked){reset(now);return null;}
   const elapsed=now-at,cap=bossWindup(tower)?TOWER_WINDUP_BATCH_MS:TOWER_BATCH_MS,inputs=manualTowerBatch(elapsed,bits,sent,cap);
   if(!inputs)return null;
   at+=Math.max(0,elapsed-cap);sent=bits;stepping=true;
   return inputs;
  },
  accept(ticks){at+=ticks*25;},
  done(){stepping=false;}
 };
}
export function createTowerAnimator(){
 let prev=null,hero=null,foes=[],shots=[],numbers=[];
 function update(tower,hp,now){
  if(!prev||prev.floor!==tower.floor){
   hero=null;shots=[];numbers=[];
   foes=tower.foes.map(f=>({x:foeX(f.z),gone:f.hp<=0,movedAt:-1e9,act:null,windEnd:null}));
   prev={...tower,hp,heroShown:heroX(tower.position),movedAt:-1e9,at:now,framed:now,span:250,heroSpan:250};
   return;
  }
  const acted=tower.heroMs>prev.heroMs;
  const used=tower.slots?.some((s,i)=>s.readyMs>(prev.slots?.[i]?.readyMs??0));
  const released=acted&&prev.charge&&!tower.charge;
  // Chwila, w której cios dochodzi do celu: pięść w klatce 3 albo dolot pocisku.
  let impact=now;
  if(released||acted&&used&&!tower.charge){
   const start=released?HERO.release:HERO.ki,wait=released?0:(20-8)*50;
   hero={seq:start,at:now};
   shots.push({at:now+wait});impact=now+wait+FLIGHT;
  }else if(tower.dodgeMs>prev.dodgeMs)hero={seq:HERO.dodge,at:now};
  else if(acted&&!tower.charge&&!(tower.form?.turns&&!prev.form?.turns)){hero={seq:HERO.punch,at:now};impact=now+150;}
  if(hp<prev.hp){
   numbers.push({hero:true,text:prev.hp-hp,at:now});
   if(!hero||once(hero.seq,now-hero.at)===null)hero={seq:HERO.hit,at:now};
  }
  let movedAt=prev.movedAt;
  // Ruch rozkładamy na odstęp między stanami (z zapasem na wahania sieci), żeby nie szarpał; odskok zostaje szybki.
  const span=Math.min(340,Math.max(90,now-prev.at+40)),heroSpan=tower.position<prev.position?90:span;
  if(tower.position!==prev.position)movedAt=now;
  tower.foes.forEach((f,i)=>{
   const old=prev.foes[i],state=foes[i];if(!old||!state)return;
   if(f.z!==old.z)state.movedAt=now;
   if(f.hp<old.hp){
    numbers.push({foe:i,text:old.hp-f.hp,at:impact});
    state.act={seq:f.hp>0?FOE.hit:FOE.death,at:impact};
   }
   if(f.windupMs!==null)state.windEnd=now+f.windupMs;
   else if(old.windupMs!==null){state.windEnd=null;if(f.hp>0)state.act={seq:FOE.attack,at:now};}
  });
  prev={...tower,hp,heroShown:prev.heroShown,movedAt,at:now,framed:prev.framed,span,heroSpan};
 }
 function frame(now){
  if(!prev)return null;
  // Kroki z serwera przychodzą paczkami: pozycja dogania je płynnie.
  // Stała prędkość: z każdą klatką ubywa część drogi proporcjonalna do czasu, który został na dojście.
  const step=Math.max(0,now-prev.framed),share=span=>{const left=prev.at+span-prev.framed;return left>step?step/left:1;};
  prev.heroShown+=(heroX(prev.position)-prev.heroShown)*share(prev.heroSpan);
  const sprite=hero?once(hero.seq,now-hero.at):null;
  const walking=now-prev.movedAt<350;
  const out={floor:prev.floor,hero:{x:prev.heroShown,frame:sprite,walk:null},foes:[],shots:[],impacts:[],numbers:[],charge:prev.charge};
  if(sprite===null){
   if(prev.charge)out.hero.frame=loop([8,12,50],now);
   else if(walking)out.hero.walk=Math.floor(now/100)%4;
   else out.hero.frame=0;
  }
  prev.foes.forEach((f,i)=>{
   const state=foes[i];if(!state||state.gone)return;
   state.x+=(foeX(f.z)-state.x)*share(prev.span);
   const act=state.act?once(state.act.seq,now-state.act.at):null;
   let index;
   if(state.act?.seq===FOE.death){
    const time=now-state.act.at;
    if(time>=900){state.gone=true;return;}
    index=time<0?loop(FOE.stance,now):act??47;
   }else if(f.hp<=0){state.gone=true;return;}
   // Zapowiedź ciosu ma pierwszeństwo przed reakcją na trafienie: to sygnał do odskoku.
   else if(state.windEnd!==null)index=8+Math.max(0,Math.min(15,Math.floor((TELEGRAPH-(state.windEnd-now))/50)));
   else index=act??(now-state.movedAt<350?loop(FOE.march,now):loop(FOE.stance,now));
   out.foes.push({i,x:state.x,frame:index,art:foeArt(f,i,prev.floor),boss:f.boss,warn:state.windEnd!==null});
  });
  prev.framed=now;
  const target=prev.foes.findIndex(f=>f.hp>0),aim=foes[target<0?foes.length-1:target]?.x??600;
  shots=shots.filter(s=>now-s.at<FLIGHT+400);
  for(const s of shots){
   const time=now-s.at;if(time<0)continue;
   if(time<FLIGHT)out.shots.push({x:out.hero.x+35+(aim-out.hero.x-35)*time/FLIGHT,y:FEET-40,frame:loop([0,8,50],time)});
   else{const index=once([0,8,50],time-FLIGHT);if(index!==null)out.impacts.push({x:aim,y:FEET-45,frame:index});}
  }
  numbers=numbers.filter(n=>now-n.at<700);
  for(const n of numbers)if(now>=n.at)out.numbers.push({x:n.hero?out.hero.x:foes[n.foe].x,y:FEET-95-(now-n.at)/20,text:n.text,hero:!!n.hero});
  return out;
 }
 return {update,frame,reset(){prev=null;}};
}

export function createTowerScene(canvas,{walkSprite,format}){
 const ctx=canvas.getContext('2d'),animator=createTowerAnimator(),cache=new Map();
 let race='saiyan',raf=0,until=0;
 canvas.width=1520;canvas.height=560;
 const image=path=>{
  let img=cache.get(path);
  if(!img){img=new Image();img.src=ART+path+'.png';cache.set(path,img);}
  return img.complete&&img.naturalWidth?img:null;
 };
 // Klatka arkusza w skali 50%; (ax, ay) to punkt podparcia w skali sceny.
 const cell=(img,columns,index,w,h,x,y,ax,ay)=>ctx.drawImage(img,index%columns*w,Math.floor(index/columns)*h,w,h,Math.round(x-ax),Math.round(y-ay),w/2,h/2);
 function paint(now){
  const view=animator.frame(now);if(!view)return;
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,760,280);
  const back=image('tlo/pietro-'+floorArt(view.floor));
  if(back)ctx.drawImage(back,0,0,760,280);
  for(const foe of [...view.foes].reverse()){
   const sheet=image('animacje/'+foe.art);
   if(sheet)cell(sheet,8,foe.frame,512,384,foe.x,FEET,128,176);
   else{
    const still=image('przeciwnicy/'+foe.art);if(still)ctx.drawImage(still,foe.x-96,FEET-146,192,160);
    // Zapowiedź ciosu jest w klatkach arkusza; bez niego zostaje sam znak.
    if(foe.warn){ctx.font='bold 34px Georgia,serif';ctx.textAlign='center';ctx.fillStyle='#ffce4a';ctx.fillText('!',foe.x,FEET-130);}
   }
  }
  const sheet=image('animacje/gracz-'+race),walk=walkSprite();
  if(view.hero.walk===null&&sheet)cell(sheet,8,view.hero.frame,320,256,view.hero.x,FEET,80,112);
  else if(walk.complete&&walk.naturalWidth)ctx.drawImage(walk,(view.hero.walk??0)*80,WALK_RIGHT,80,96,view.hero.x-40,FEET-93,80,96);
  const shot=image('animacje/pocisk-ki'),blast=image('animacje/uderzenie-ki');
  if(shot)for(const s of view.shots)cell(shot,4,s.frame,224,176,s.x,s.y,75,44);
  if(blast)for(const s of view.impacts)cell(blast,4,s.frame,256,256,s.x,s.y,64,64);
  ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#160f14';
  const text=(value,x,y,color,size)=>{ctx.font='bold '+size+'px Georgia,serif';ctx.fillStyle=color;ctx.strokeText(value,x,y);ctx.fillText(value,x,y);};
  for(const n of view.numbers)text('-'+format(n.text),n.x,n.y,n.hero?'#ff8a7a':'#fff1b8',18);
  if(view.charge)text('Ładowanie '+(view.charge.ms/1000).toFixed(1)+' s',view.hero.x,FEET-105,'#8fd8ff',15);
 }
 // Pętla stoi, gdy okno jest ukryte albo po walce wybrzmiały ostatnie animacje.
 function animate(now){
  if(!canvas.offsetParent||now>until){raf=0;return;}
  paint(now);raf=requestAnimationFrame(animate);
 }
 const wake=()=>{if(!raf&&canvas.offsetParent)raf=requestAnimationFrame(animate);};
 // Okno bywa otwierane już po pierwszym stanie (np. po przeładowaniu): zmiana rozmiaru płótna budzi pętlę.
 new ResizeObserver(wake).observe(canvas);
 return {
  update(tower,hp,raceId,running){
   race=RACES.includes(raceId)?raceId:'saiyan';
   const now=performance.now();animator.update(tower,hp,now);
   until=running?Infinity:now+2000;
   // Arkusze piętra wczytują się od razu, a nie przy pierwszym rysowaniu.
   tower.foes.forEach((f,i)=>image('animacje/'+foeArt(f,i,tower.floor)));image('animacje/pocisk-ki');image('animacje/uderzenie-ki');
   paint(now);wake();
  },
  reset(){animator.reset();}
 };
}

const share=(value,max)=>Math.max(0,Math.min(1,value/Math.max(1,max)));
// Stan jednego kafelka: odnowienie (z częścią do odsłonięcia) ma pierwszeństwo przed brakiem KI.
export function tileState(total,left,cost,ki){
 if(left>0)return {state:'cooldown',share:share(left,total),seconds:Math.ceil(left/1000)};
 return {state:cost>ki?'noki':'ready',share:0,seconds:0};
}

export function createTowerHud(root,{format,techniqueImage}){
 const q=name=>root.querySelector('[data-hud="'+name+'"]'),totals=new Map(),icons=new Map();
 const bar=(name,value,max,label)=>{q(name+'-fill').style.setProperty('--share',share(value,max));q(name).textContent=label+'  '+format(value)+' / '+format(max);};
 return {
  reset(){totals.clear();icons.clear();},
  update({tower,hero,name,running,known}){
   const target=tower.foes.find(f=>f.hp>0);
   q('name').textContent=name;q('floor').textContent=tower.floor+' / '+tower.floors;
   bar('hp',Math.max(0,hero.hp),hero.maxHp,'HP');bar('ki',hero.ki,hero.maxKi,'KI');
   q('foe-name').textContent=target?.name??'Brama otwarta';q('foe-name').title=q('foe-name').textContent;q('name').title=name;
   // Czytnik ekranu słyszy zmianę celu, a nie każde trafienie.
   const said=target?'Cel: '+target.name+(target.boss?', boss':''):'Brama otwarta';
   if(q('target').textContent!==said)q('target').textContent=said;q('foe-boss').hidden=!target?.boss;
   bar('foe',target?.hp??0,target?.max??1,'HP');q('foe').parentElement.hidden=!target;
   root.querySelector('.tower-controls').hidden=!running;
   for(const button of root.querySelectorAll('[data-tower]')){
    const action=button.dataset.tower,slot=action[0]==='s'?tower.slots?.[Number(action[1])]:null,form=action==='form'?tower.form:null;
    let left=0,cost=0,label='',sub='',off=!running||!tower.slots,technique=null;
    if(action==='walk'){label='Naprzód';off=!running;}
    if(action==='attack'){label='Atak';left=tower.heroMs;}
    if(action==='dodge'){label='Odskok';left=tower.dodgeMs;}
    if(action[0]==='s'){
     label=slot?.name??'—';off||=!slot?.name;
     if(slot?.name){left=slot.readyMs;cost=slot.cost;sub=cost>0?format(cost)+' KI':'';technique=slot.id;}
    }
    if(action==='form'){
     label='Przemiana';off||=!form;
     if(form){technique=form.id;left=form.turns?0:form.readyMs;cost=form.turns?0:form.cost;sub=form.turns?'jeszcze '+form.turns+' tur':form.name;}
    }
    if(!left)totals.delete(action);else if(left>(totals.get(action)??0))totals.set(action,left);
    const tile=tileState(totals.get(action),left,cost,hero.ki);
    button.disabled=off;button.dataset.state=tile.state;button.classList.toggle('active',!!form?.turns);
    button.style.setProperty('--share',tile.share);
    button.querySelector('.tk-seconds').textContent=tile.seconds?tile.seconds+' s':'';
    button.querySelector('.tk-name').textContent=label;button.querySelector('.tk-sub').textContent=sub;
    button.setAttribute('aria-label',[label,sub,tile.seconds?'odnowienie '+tile.seconds+' s':'',tile.state==='noki'?'brak KI':''].filter(Boolean).join(', '));
    button.title=sub?label+' · '+sub:label;
    const holder=button.querySelector('[data-technique]');
    if(holder){
     const info=known.find(t=>t.id===technique),key=technique?technique+':'+(info?.level??1):'';
     if(icons.get(action)!==key){
      icons.set(action,key);
      holder.replaceChildren(...technique?[techniqueImage(info??{id:technique,level:1})]:[]);
     }
    }
   }
  }
 };
}
