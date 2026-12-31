import {TowerSession,towerFrame} from './tower-session.mjs';
import {advanceTower,TOWER_TICK_MS,TOWER_SUMMIT} from './tower-physics.mjs';

const W=320,H=440,GROUND=H-34,FALL_MS=450;
const mix=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')+')';

// Klawisz wciąż trzymany po samoczynnym zamknięciu nie może zejść postacią z miejsca questa; nowe naciśnięcie działa normalnie.
export function swallowHeldKeys(map){
 const swallow=e=>{if(!map[e.key.toLowerCase()])return;if(e.repeat){e.preventDefault();e.stopImmediatePropagation();}else window.removeEventListener('keydown',swallow,true);};
 window.addEventListener('keydown',swallow,true);
}

// Prediction is visual only; completion comes from the server.
export async function openTowerDialog(api,options){
 const dialog=document.createElement('dialog');dialog.className='tower-climb';
 dialog.innerHTML='<h2>Wspinaczka na wieżę</h2><p class="tower-help">W / ↑ – wspinanie, A / ← i D / → – omijanie ptaków</p><canvas aria-label="Wieża, ptaki i Twoja postać"></canvas><p role="status"></p><div class="tower-keys"><button data-key="2">← Lewo</button><button data-key="1">↑ Góra</button><button data-key="4">Prawo →</button></div><button data-close>Zamknij</button>';
 document.body.append(dialog);
 const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),status=dialog.querySelector('[role=status]');
 const ratio=Math.min(3,window.devicePixelRatio||1)*1.2;canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
 const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const sheet=new Image();sheet.src='/engine-art/player/goku-walk.png';
 // Gra podaje drawHero (z aktywną przemianą); bez niego rysujemy zwykły sprite. Wiersz 1 arkusza to widok od tyłu.
 const drawHero=options.drawHero??((c,pose)=>{if(sheet.naturalWidth)c.drawImage(sheet,pose*80,96,80,96,-20,-34,40,50);});
 const keys=new Set(),pointers=new Map(),map={w:1,arrowup:1,a:2,arrowleft:2,d:4,arrowright:4};
 let closed=false,timer,frame,last=0,acc=0,previous=null,predicted=null,confirmed=null,fall=null,shownText='';
 const session=new TowerSession(api,{...options,onState:s=>{
  confirmed=s;predicted=session.queue.reduce((state,input)=>advanceTower(state,input),s);previous??=predicted;
  // Jak w main: na szczycie minigra znika sama.
  if(s.cleared&&!closed){options.onClear?.(s);swallowHeldKeys(map);close();}
 }});
 function say(text){if(text!==shownText)status.textContent=shownText=text;}
 function clear(){keys.clear();pointers.clear();}
 // Klawisz wciąż trzymany po samoczynnym zamknięciu nie może zejść postacią z miejsca questa; nowe naciśnięcie działa normalnie.
 function close(){if(closed)return;closed=true;clearInterval(timer);cancelAnimationFrame(frame);window.removeEventListener('blur',clear);dialog.remove();options.onClose?.();}
 dialog.querySelector('[data-close]').onclick=close;
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('keydown',e=>{if(map[e.key.toLowerCase()]){e.preventDefault();keys.add(e.key.toLowerCase());}});
 dialog.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 for(const b of dialog.querySelectorAll('[data-key]')){
  b.style.touchAction='none';
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,Number(b.dataset.key));};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>pointers.delete(e.pointerId);
 }
 window.addEventListener('blur',clear);
 function fail(e){clearInterval(timer);session.failed=true;say('Błąd sesji: '+e.message);}
 const send=()=>session.send(()=>predicted?.cleared).catch(fail);
 const held=()=>[...keys].reduce((n,k)=>n|map[k],0)|[...pointers.values()].reduce((n,k)=>n|k,0);

 function cloud(x,y,s){ctx.beginPath();for(const [dx,dy,r] of [[0,0,14],[16,-7,17],[34,0,13],[17,4,18]])ctx.arc(x+dx*s,y+dy*s,r*s,0,Math.PI*2);ctx.fill();}
 function scene(camera,time,y){
  const t=camera/(TOWER_SUMMIT-300),sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,mix([74,148,214],[20,26,78],t));sky.addColorStop(1,mix([190,232,246],[232,150,120],t));
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(255,255,255,'+Math.max(0,t-.35)+')';for(let i=0;i<26;i++)ctx.fillRect((i*97)%W,(i*53)%220,1.6,1.6);
  // Góry w oddali i chmury przesuwają się wolniej niż wieża (paralaksa).
  for(const [base,speed,color,step] of [[GROUND-30,.12,'#6f93a8',58],[GROUND-6,.22,'#4c7a62',44]]){
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,H);
   for(let i=0;i<=W/step+1;i++){const x=i*step;ctx.lineTo(x,base+camera*speed-34-((i*37)%46));ctx.lineTo(x+step/2,base+camera*speed);}
   ctx.lineTo(W,H);ctx.fill();
  }
  ctx.fillStyle='rgba(255,255,255,.78)';
  for(let i=0;i<9;i++)cloud((i*131+(calm?0:time*(5+i%3*3)))%(W+90)-60,((i*173+camera*.45)%(H+80))-40,.55+(i%3)*.22);
  // Trawa u stóp wieży.
  const g=y(0)+16;ctx.fillStyle='#3f7a34';ctx.fillRect(0,g,W,H);ctx.fillStyle='#6fae45';ctx.fillRect(0,g,W,6);
 }
 function tower(y){
  const top=y(TOWER_SUMMIT),bottom=y(0)+22,body=ctx.createLinearGradient(86,0,234,0);
  body.addColorStop(0,'#6e5440');body.addColorStop(.22,'#c9a97c');body.addColorStop(.5,'#e6caa0');body.addColorStop(.8,'#b8956a');body.addColorStop(1,'#5f4534');
  ctx.fillStyle=body;ctx.fillRect(86,top,148,bottom-top);
  for(let h=0,row=0;h<=TOWER_SUMMIT;h+=22,row++){
   const yy=y(h);if(yy<-40||yy>H+40)continue;
   ctx.fillStyle='rgba(84,58,38,.45)';ctx.fillRect(86,yy,148,2);
   for(let x=96+(row%2)*18;x<226;x+=36)ctx.fillRect(x,yy-20,2,20);
   // Uchwyty do wspinaczki.
   const gx=108+(row*61)%104;ctx.fillStyle='#5b4130';ctx.fillRect(gx,yy-9,12,4);ctx.fillStyle='#f3ddb4';ctx.fillRect(gx,yy-10,12,2);
   if(row%11===6){ctx.fillStyle='#3a2a2a';ctx.beginPath();ctx.arc(160,yy-14,11,Math.PI,0);ctx.rect(149,yy-14,22,18);ctx.fill();ctx.fillStyle='#f2b552';ctx.fillRect(154,yy-12,12,12);}
   if(row%9===4){ctx.fillStyle='#4f8f45';for(let i=0;i<5;i++)ctx.fillRect(88+(i%2)*5,yy-18+i*7,7,5);}
  }
  // Szczyt: pierścień i kopuła pałacu jak wieża na mapie.
  ctx.fillStyle='#8d3b32';ctx.beginPath();ctx.ellipse(160,top,106,15,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#f6d280';ctx.beginPath();ctx.ellipse(160,top-5,100,12,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e9dcc0';ctx.beginPath();ctx.ellipse(160,top-10,62,40,0,Math.PI,0);ctx.fill();
  ctx.fillStyle='#c0503c';ctx.beginPath();ctx.ellipse(160,top-34,40,18,0,Math.PI,0);ctx.fill();
  ctx.fillStyle='#f6d280';ctx.fillRect(158,top-66,4,16);ctx.beginPath();ctx.arc(160,top-68,5,0,Math.PI*2);ctx.fill();
 }
 function bird(x,y,dir,flap){
  ctx.save();ctx.translate(x,y);ctx.scale(dir,1);
  const wing=Math.sin(flap)*11;
  ctx.fillStyle='#26324a';ctx.beginPath();ctx.moveTo(-3,-1);ctx.quadraticCurveTo(-8,-12-wing,-19,-wing);ctx.quadraticCurveTo(-8,-wing/3,0,4);ctx.fill();
  ctx.fillStyle='#34435f';ctx.beginPath();ctx.ellipse(0,1,12,6,0,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(10,-3,5,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(-19,-3);ctx.lineTo(-18,5);ctx.fill();
  ctx.fillStyle='#f2a33a';ctx.beginPath();ctx.moveTo(14,-4);ctx.lineTo(21,-1);ctx.lineTo(14,1);ctx.fill();
  ctx.fillStyle='#fff';ctx.fillRect(10,-5,2,2);
  ctx.fillStyle='#1b2438';ctx.beginPath();ctx.moveTo(2,0);ctx.quadraticCurveTo(-1,-14-wing,-15,3-wing);ctx.quadraticCurveTo(-4,3-wing/3,5,4);ctx.fill();
  ctx.restore();
 }
 function draw(now){
  const alpha=Math.min(1,acc/TOWER_TICK_MS),view=towerFrame(previous,predicted,alpha);
  let {x,height}=view,spin=0;
  if(fall){
   const p=(now-fall.start)/FALL_MS;
   if(p>=1)fall=null;else{height=fall.height*(1-p*p);x=fall.x+(160-fall.x)*p;spin=calm?0:p*Math.PI*4;}
  }
  const time=Math.max(0,predicted.tick-1+alpha)*TOWER_TICK_MS/1000;
  const camera=Math.max(0,Math.min(TOWER_SUMMIT-(H-130),height-150)),y=h=>GROUND-h+camera;
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.imageSmoothingEnabled=false;
  scene(camera,time,y);tower(y);
  for(let i=0;i<7;i++){const offset=((time*(95+i*12)+i*.43*320)%392)-36,bx=i%2?offset:320-offset,by=y(170+i*175);if(by>-30&&by<H+30)bird(bx,by,i%2?1:-1,time*14+i);}
  // Postać: klatki chodu widziane od tyłu zmieniają się wraz z wysokością, więc w bezruchu stoi.
  const input=predicted.tick<predicted.recoveryUntil||predicted.cleared?0:held();
  const climbing=!!(input&1),moving=input!==0,pose=moving||climbing?Math.floor((height+x)/11)%4:0;
  const sway=calm||!climbing?0:Math.sin(height/14)*.11;
  ctx.fillStyle='rgba(40,25,15,.28)';ctx.beginPath();ctx.ellipse(x+5,y(height)+6,15,24,0,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(x,y(height));ctx.rotate(spin||sway+((input&4)?.09:0)-((input&2)?.09:0));ctx.scale(1.45,1.45);ctx.translate(0,9+(climbing&&!calm?Math.abs(Math.sin(height/14))*-2:0));
  drawHero(ctx,pose,now);ctx.restore();
  if(climbing&&!calm){ctx.fillStyle='rgba(240,225,190,.8)';for(let i=0;i<4;i++){const f=(now/380+i/4)%1;ctx.globalAlpha=1-f;ctx.fillRect(x+(i%2?9:-12)+Math.sin(i*3)*3,y(height)+24+f*18,3,3);}ctx.globalAlpha=1;}
  if(fall){ctx.fillStyle='rgba(220,50,40,'+Math.max(0,.4-(now-fall.start)/700)+')';ctx.fillRect(0,0,W,H);}
  // Pasek wysokości.
  const ratioUp=height/TOWER_SUMMIT;
  ctx.fillStyle='rgba(10,20,36,.7)';ctx.fillRect(W-22,20,10,H-40);
  ctx.fillStyle='#f6c55a';ctx.fillRect(W-20,22+(H-44)*(1-ratioUp),6,(H-44)*ratioUp);
  ctx.fillStyle='#fff';ctx.fillRect(W-24,20+(H-44)*(1-ratioUp),14,3);
  ctx.font='bold 13px Georgia,serif';ctx.textAlign='right';ctx.lineWidth=3;ctx.strokeStyle='#0a1424';ctx.fillStyle='#ffe3a0';
  const label=Math.round(ratioUp*100)+'%';ctx.strokeText(label,W-28,32);ctx.fillText(label,W-28,32);
  if(!session.failed)say(session.full?'Czekam na serwer…':predicted.tick<predicted.recoveryUntil?'Ptak cię strącił. Wracasz na dół.':'Wysokość: '+label);
 }
 function animate(now){
  if(closed)return;
  if(!last)last=now;acc+=Math.min(100,now-last);last=now;
  try{while(acc>=TOWER_TICK_MS&&!session.failed&&!confirmed?.cleared&&!predicted?.cleared){
   const input=held();
   // Czas czekania na serwer przepada: po odpowiedzi gra rusza dalej bez przewijania. Pełny takt trzyma obraz w miejscu.
   if(!session.enqueue(input)){if(session.full)acc=TOWER_TICK_MS;break;}
   acc-=TOWER_TICK_MS;previous=predicted;predicted=advanceTower(predicted,input);
   if(predicted.recoveryUntil!==previous.recoveryUntil)fall={start:now,x:previous.x,height:previous.height};
   // Szczyt wysyłamy od razu, bez czekania na kolejną paczkę co sekundę.
   if(predicted.cleared)void send();
  }}catch(e){fail(e);}
  if(predicted)draw(now);frame=requestAnimationFrame(animate);
 }
 dialog.showModal();say('Rozpoczynanie sesji…');
 try{await session.start();if(closed)return;timer=session.autoSend(send);frame=requestAnimationFrame(animate);}catch(e){fail(e);}
 return {close};
}
