import {TowerSession} from './tower-session.mjs';
import {advanceTower,TOWER_TICK_MS,TOWER_SUMMIT} from './tower-physics.mjs';

// A self-contained test dialog. Prediction is visual only; completion comes from the server.
export async function openTowerDialog(api,options){
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<h2>Wspinaczka na wieżę</h2><p>W / ↑ – wspinanie, A / ← i D / → – omijanie ptaków</p><canvas width="320" height="360" aria-label="Wieża i ptaki"></canvas><p role="status"></p><div><button data-key="2">← Lewo</button><button data-key="1">↑ Góra</button><button data-key="4">Prawo →</button></div><button data-close>Zamknij</button>';
 document.body.append(dialog);
 const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d'),status=dialog.querySelector('[role=status]');
 const keys=new Set(),pointers=new Map(),map={w:1,arrowup:1,a:2,arrowleft:2,d:4,arrowright:4};
 let closed=false,timer,frame,last=0,acc=0,predicted=null,confirmed=null;
 const session=new TowerSession(api,{...options,onState:s=>{
  confirmed=s;predicted=session.queue.reduce((state,input)=>advanceTower(state,input),s);
  if(s.cleared&&!closed){clearInterval(timer);status.textContent='Szczyt osiągnięty! Serwer potwierdził ukończenie wspinaczki.';options.onClear?.(s);}
 }});
 function clear(){keys.clear();pointers.clear();}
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
 function fail(e){clearInterval(timer);session.failed=true;status.textContent='Błąd sesji: '+e.message;}
 function draw(s){
  const time=s.tick*TOWER_TICK_MS/1000,camera=Math.max(0,Math.min(TOWER_SUMMIT-280,s.height-125)),y=h=>328-h+camera;
  ctx.fillStyle='#93cde5';ctx.fillRect(0,0,320,360);
  ctx.fillStyle='#b19c76';ctx.fillRect(84,y(TOWER_SUMMIT),152,TOWER_SUMMIT);
  ctx.fillStyle='#755a42';ctx.fillRect(90,y(TOWER_SUMMIT),6,TOWER_SUMMIT);ctx.fillRect(224,y(TOWER_SUMMIT),6,TOWER_SUMMIT);
  for(let h=0;h<=TOWER_SUMMIT;h+=24){ctx.fillStyle='#9a805c';ctx.fillRect(96,y(h),128,3);}
  ctx.fillStyle='#476635';ctx.fillRect(0,y(0)+9,320,40);ctx.fillStyle='#f6d280';ctx.fillRect(66,y(TOWER_SUMMIT),188,10);
  for(let i=0;i<7;i++){const offset=((time*(95+i*12)+i*.43*320)%392)-36,x=i%2?offset:320-offset,by=y(170+i*175),wing=Math.sin(time*16)*6;
   ctx.strokeStyle='#293240';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-12,by+wing);ctx.lineTo(x,by);ctx.lineTo(x+12,by+wing);ctx.stroke();}
  ctx.fillStyle='#e8bc87';ctx.beginPath();ctx.arc(s.x,y(s.height)-13,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#e67e22';ctx.fillRect(s.x-6,y(s.height)-7,12,15);
  if(!session.failed&&!confirmed?.cleared)status.textContent=s.tick<s.recoveryUntil?'Ptak cię strącił. Wracasz na dół.':'Wysokość: '+Math.floor(s.height/TOWER_SUMMIT*100)+'% (serwer: '+Math.floor(confirmed.height/TOWER_SUMMIT*100)+'%)';
 }
 function animate(now){
  if(closed)return;
  if(!last)last=now;acc+=Math.min(100,now-last);last=now;
  try{while(acc>=TOWER_TICK_MS&&!session.failed&&!confirmed?.cleared&&!predicted?.cleared){
   acc-=TOWER_TICK_MS;const input=[...keys].reduce((n,k)=>n|map[k],0)|[...pointers.values()].reduce((n,k)=>n|k,0);
   if(session.enqueue(input))predicted=advanceTower(predicted,input);
  }}catch(e){fail(e);}
  if(predicted)draw(predicted);frame=requestAnimationFrame(animate);
 }
 dialog.showModal();status.textContent='Rozpoczynanie sesji…';
 try{await session.start();if(closed)return;timer=setInterval(()=>{void session.flush().catch(fail);},200);frame=requestAnimationFrame(animate);}catch(e){fail(e);}
 return {close};
}
