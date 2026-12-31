import {TowerSession} from './tower-session.mjs';
import {swallowHeldKeys} from './tower-dialog.mjs';
import {advanceKaio,kaioDelta,KAIO_RADIUS as R,KAIO_AROUND,KAIO_SWING_TICKS,KAIO_TICKS_PER_SECOND} from '../battle/kaio-game.mjs';

const SIZE=360,MID=180,TICK_MS=1000/KAIO_TICKS_PER_SECOND,TAU=Math.PI*2;
const map={w:1,arrowup:1,' ':1,a:2,arrowleft:2,d:4,arrowright:4,j:8};
const kinds={
 'catch-monkey':{title:'Złap małpę',help:'Biegaj dookoła planety i skacz: przyciski pod planszą albo klawisze A / D (← →) i W / spacja.',prey:'monkey',won:'Małpa złapana!'},
 'hit-grasshopper':{title:'Uderz pasikonika',help:'Biegaj, skacz i bij młotkiem: przyciski pod planszą albo klawisze A / D (← →), W / spacja i J.',prey:'grasshopper',won:'Pasikonik trafiony!'}
};
// Dopóki pliku nie ma, rysujemy zaślepkę.
const art=path=>{const image=new Image();image.src='/engine-art/ui/kaio/'+path;return image;};
const ready=image=>image.naturalWidth>0;

// Prediction is visual only; completion comes from the server.
export async function openKaioDialog(api,{kind,race='goku',drawHero,onClear,onClose,...options}){
 const game=kinds[kind],hammer=kind==='hit-grasshopper';
 const dialog=document.createElement('dialog');dialog.className='tower-climb kaio-game';
 dialog.innerHTML='<h2></h2><p class="tower-help"></p><canvas role="img" aria-label="Planeta Kaio, Twoja postać i zwierzak"></canvas><p role="status"></p><button type="button" data-retry hidden>Spróbuj ponownie</button><div class="tower-keys"><button type="button" data-key="2" aria-label="W lewo">←</button><button type="button" data-key="1">Skok</button>'+(hammer?'<button type="button" data-key="8">Młotek</button>':'')+'<button type="button" data-key="4" aria-label="W prawo">→</button></div><button type="button" data-close>Zamknij</button>';
 document.body.append(dialog);
 const $=(/** @type {string} */selector)=>/** @type {any} */(dialog.querySelector(selector));
 const canvas=$('canvas'),ctx=/** @type {CanvasRenderingContext2D} */(canvas.getContext('2d')),status=$('[role=status]'),retry=$('[data-retry]');
 $('h2').textContent=game.title;$('.tower-help').textContent=game.help;
 const ratio=Math.min(3,window.devicePixelRatio||1)*1.2;canvas.width=canvas.height=Math.round(SIZE*ratio);
 const sky=art('sky.webp'),planet=art('planet.png'),preyArt=art(game.prey+'.png'),action=art(race+(hammer?'-hammer':'-catch')+'.png');
 const keys=new Set(),pointers=new Map();
 let closed=false,timer,frame,done,last=0,acc=0,previous=null,predicted=null,wonAt=0,shownText='';
 const session=new TowerSession({climbStart:api.gameStart,climbTick:api.gameTick},/** @type {any} */({...options,onState:(/** @type {any} */state)=>{
  predicted=session.queue.reduce(advanceKaio,state);previous??=predicted;
  if(state.cleared&&!closed&&!done){onClear?.(state);wonAt=performance.now();say(game.won);done=setTimeout(()=>{swallowHeldKeys(map);close();},1400);}
 }}));
 session.maxInput=15;
 function say(text){if(text!==shownText)status.textContent=shownText=text;}
 function clear(){keys.clear();pointers.clear();}
 function close(){if(closed)return;closed=true;clearInterval(timer);clearTimeout(done);cancelAnimationFrame(frame);window.removeEventListener('blur',clear);dialog.remove();onClose?.();}
 $('[data-close]').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,(/** @type {any} */e)=>{
  const key=e.key.toLowerCase();if(!map[key])return;
  e.preventDefault();e.stopPropagation();
  if(type==='keydown')keys.add(key);else keys.delete(key);
 });
 for(const b of /** @type {NodeListOf<HTMLElement>} */(dialog.querySelectorAll('[data-key]'))){
  b.style.touchAction='none';
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,Number(b.dataset.key));};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>pointers.delete(e.pointerId);
  b.oncontextmenu=e=>e.preventDefault();
 }
 window.addEventListener('blur',clear);
 function fail(e){session.failed=true;retry.hidden=false;say('Błąd sesji: '+e.message);}
 const send=()=>session.send(()=>predicted?.cleared).catch(fail);
 const held=()=>[...keys].reduce((n,k)=>n|map[k],0)|[...pointers.values()].reduce((n,k)=>n|k,0);

 // Rysuje w układzie stojącym na powierzchni: (0,0) to stopy, „w górę” to od środka planety.
 function standing(s,h,paint){
  const angle=s/R;
  ctx.save();ctx.translate(MID+Math.sin(angle)*(R+h),MID-Math.cos(angle)*(R+h));ctx.rotate(angle);paint();ctx.restore();
 }
 const disc=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();};
 const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
 const stars=(y,now)=>{for(let i=0;i<3;i++)disc(Math.cos(now/160+i*2)*13,y+Math.sin(now/160+i*2)*4,2.2,'#ffe36a');};
 function world(){
  if(ready(sky))ctx.drawImage(sky,0,0,SIZE,SIZE);
  else{
   const g=ctx.createRadialGradient(MID,MID,R,MID,MID,SIZE*.75);g.addColorStop(0,'#f3a6c4');g.addColorStop(1,'#4b2a6e');box(0,0,SIZE,SIZE,g);
   for(let i=0;i<28;i++)box((i*131)%SIZE,(i*97)%SIZE,1.8,1.8,'#fff9');
  }
  if(ready(planet)){ctx.drawImage(planet,0,0,SIZE,SIZE);return;}
  disc(MID,MID,R,'#5fae3f');disc(MID,MID,R-12,'#8a5c34');disc(MID,MID,R-16,'#a9743f');
  for(let i=0;i<9;i++)disc(MID+Math.sin(i*2.4)*(20+i*6),MID+Math.cos(i*2.4)*(20+i*6),5+i%3*2,'#8a5c34');
  standing(70,0,()=>{box(-24,-30,48,32,'#f1e3c0');ctx.fillStyle='#c0503c';ctx.beginPath();ctx.moveTo(-31,-28);ctx.lineTo(0,-52);ctx.lineTo(31,-28);ctx.fill();box(-6,-16,12,18,'#6e4a2c');box(9,-22,9,9,'#7fc4e8');});
  standing(KAIO_AROUND-90,0,()=>{box(-4,-26,8,28,'#6e4a2c');for(const [x,y,r] of [[0,-44,17],[-13,-33,12],[13,-33,12]])disc(x,y,r,'#2f7d3a');});
 }
 function monkey(p,now){
  const row=wonAt?2:p.h>0?1:0,pose=wonAt||p.h>0||!p.rest?Math.floor(now/110)%4:0;
  ctx.scale(p.face<0?-1:1,1);
  if(ready(preyArt)){ctx.drawImage(preyArt,pose*80,row*80,80,80,-20,-36,40,40);return;}
  const step=row===0?[-3,0,3,0][pose]:0;
  ctx.strokeStyle='#7a4a24';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7,-9);ctx.quadraticCurveTo(-21,-10,-17,-25);ctx.stroke();
  box(-7+step,-7,5,8,'#5f391c');box(3-step,-7,5,8,'#5f391c');disc(0,-13,9,'#9a6232');disc(5,-24,8,'#9a6232');disc(7,-23,5,'#f0c896');disc(-1,-27,3,'#f0c896');
  disc(6,-25,1.4,'#1b1008');disc(10,-25,1.4,'#1b1008');if(wonAt)stars(-36,now);
 }
 function grasshopper(p,now){
  ctx.scale(p.face<0?-1:1,1);
  if(ready(preyArt)){ctx.drawImage(preyArt,Math.floor(now/70)%4*80,wonAt?80:0,80,80,-20,-20,40,40);return;}
  const wing=wonAt?0:Math.sin(now/28)*7;
  ctx.fillStyle='#ffffffb0';for(const x of [-6,1]){ctx.beginPath();ctx.ellipse(x,-7-wing/2,6,10+wing/3,-.5,0,TAU);ctx.fill();}
  ctx.strokeStyle='#2f6b22';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-6,2);ctx.lineTo(-14,-5);ctx.lineTo(-17,9);ctx.moveTo(2,3);ctx.lineTo(4,11);ctx.moveTo(12,-7);ctx.quadraticCurveTo(18,-18,23,-14);ctx.stroke();
  ctx.fillStyle='#6fc043';ctx.beginPath();ctx.ellipse(0,0,13,6,0,0,TAU);ctx.fill();disc(12,-2,6,'#86d455');disc(14,-4,2.2,wonAt?'#fff':'#16240f');
  if(wonAt)stars(-15,now);
 }
 function hero(p,moving,now){
  const swing=p.swing?(KAIO_SWING_TICKS-p.swing)/(KAIO_SWING_TICKS-1):0,acting=hammer?p.swing:wonAt;
  ctx.scale(1.1,1.1);ctx.translate(0,-14);
  if(acting&&ready(action)){const f=Math.max(0,Math.min(3,Math.floor(hammer?swing*4:(now-wonAt)/150)));ctx.drawImage(action,f*80,(p.face<0?0:1)*96,80,96,-20,-34,40,50);return;}
  // Wiersz arkusza chodu: 2 = w lewo, 3 = w prawo.
  drawHero?.(ctx,moving?Math.floor(now/110)%4:0,now,p.face<0?2:3);
  if(!hammer)return;
  // Zaślepka młotka: w spoczynku nad ramieniem, w zamachu opada przed postać.
  ctx.scale(p.face<0?-1:1,1);ctx.translate(7,-8);ctx.rotate(p.swing?-.5+swing*2.2:-.7);
  box(-2,-22,4,24,'#8a5c34');box(-10,-31,20,11,'#8f9aa6');box(-10,-31,20,3,'#c9d3dd');
 }
 function draw(now){
  const alpha=Math.min(1,acc/TICK_MS);
  const between=(a,b)=>({...b,s:a.s+kaioDelta(a.s,b.s)*alpha,h:a.h+(b.h-a.h)*alpha});
  const me=between(previous.hero,predicted.hero),it=between(previous.prey,predicted.prey);
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.imageSmoothingEnabled=false;
  world();
  standing(it.s,it.h,()=>(hammer?grasshopper:monkey)(it,now));
  standing(me.s,me.h,()=>hero(me,!!(held()&6)&&!predicted.over&&!wonAt,now));
  const left=Math.ceil((predicted.limit-Math.min(predicted.limit,predicted.tick))/KAIO_TICKS_PER_SECOND);
  ctx.font='bold 18px Georgia,serif';ctx.textAlign='left';ctx.lineWidth=4;ctx.strokeStyle='#0a1424';ctx.fillStyle=left<=10?'#ff9a7a':'#ffe3a0';
  ctx.strokeText(left+' s',10,24);ctx.fillText(left+' s',10,24);
  if(!session.failed&&!wonAt){retry.hidden=!predicted.over;say(session.full?'Czekam na serwer…':predicted.over?'Czas minął. Możesz spróbować od razu jeszcze raz.':hammer?'Traf pasikonika młotkiem!':'Dotknij małpy, żeby ją złapać!');}
 }
 function animate(now){
  if(closed)return;
  // Bez sesji czas się nie zbiera: inaczej po „Spróbuj ponownie” gra wyprzedza zegar serwera (climb_tick_conflict).
  if(!last||!predicted)last=now;acc+=Math.min(100,now-last);last=now;
  try{while(predicted&&acc>=TICK_MS&&!session.failed&&!predicted.cleared&&!predicted.over){
   const input=held();
   // Czas czekania na serwer przepada: po odpowiedzi gra rusza dalej bez przewijania. Pełny takt trzyma obraz w miejscu.
   if(!session.enqueue(input)){if(session.full)acc=TICK_MS;break;}
   acc-=TICK_MS;previous=predicted;predicted=advanceKaio(predicted,input);
   // Wygraną i koniec czasu wysyłamy od razu, bez czekania na kolejną paczkę.
   if(predicted.cleared||predicted.over)void send();
  }}catch(e){fail(e);}
  if(predicted)draw(now);frame=requestAnimationFrame(animate);
 }
 async function start(){
  retry.hidden=true;say('Rozpoczynanie sesji…');
  previous=predicted=null;acc=0;clear();
  try{await session.start();}catch(e){fail(e);}
 }
 // start() chowa ten przycisk, a z nim fokus: bez oddania go w oknie klawisze nie docierają.
 retry.onclick=()=>{if(session.busy)return;void start();$('[data-key]').focus();};
 dialog.showModal();
 await start();
 if(!closed){timer=session.autoSend(send);frame=requestAnimationFrame(animate);}
 return {close};
}
