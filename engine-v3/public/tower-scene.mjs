import {createRaceSprites} from '/world-forms.mjs';
const clamp=x=>Math.min(1,Math.max(0,x));
const turn=Math.PI*2;
const raceIds=['saiyan','ziemianin','nameczanin','demon-mrozu','majin'];
const steps=48;
const angle=i=>turn*i/steps;
const rise=i=>Math.floor(i/steps)*252+Math.max(0,Math.min(42,(i%steps+steps)%steps-3))*6;
const point=(i,r,camera)=>[180+r*Math.sin(angle(i)),260+camera-rise(i)+27*r/130*Math.cos(angle(i))];
function polygon(c,points,fill){
 c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();
 c.fillStyle=fill;c.fill();c.strokeStyle='#492d34';c.lineWidth=.65;c.stroke();
}
function stair(c,i,h){
 const a=point(i,62,h),b=point(i,151,h),d=point(i+1,151,h),e=point(i+1,62,h);
 const delta=rise(i+1)-rise(i);d[1]+=delta;e[1]+=delta;
 const down=([x,y])=>[x,y+8];
 polygon(c,[a,b,down(b),down(a)],'#b68b5c');
 polygon(c,[b,d,down(d),down(b)],'#126063');
 polygon(c,[b,d,[d[0],d[1]+3],[b[0],b[1]+3]],'#f6bd51');
 polygon(c,[a,b,d,e],Math.cos(angle(i))<0?'#ab9381':i%2?'#f8e9c8':'#e6cca2');
}
export function towerScene(canvas,race){
 const c=canvas.getContext('2d'),walk=createRaceSprites(()=>paint(performance.now()));
 canvas.width=720;canvas.height=840;
 const art={};
 let current,previous,start=0,event='',frame=0,last=-100,loaded=false;
 // Zmiana HP nie mówi, ile pocisków trafiło. Liczniki pochodzą z rozliczonej walki.
 const pulses={hero:[],enemy:[]};
 function schedule(side,count,now){
  const q=pulses[side];
  while(q.length&&q[0].end<=now)q.shift();
  if(!count||reduce.matches||document.hidden)return;
  const interval=Math.min(380,950/count);
  const duration=interval*.76;
  let at=Math.max(now,q.at(-1)?.end??now);
  for(let i=0;i<count;i++){
   q.push({at,end:at+duration});
   at+=interval;
  }
 }
 function pulse(side,now){
  const q=pulses[side];
  while(q.length&&q[0].end<=now)q.shift();
  const p=q[0];
  return p&&p.at<=now?(now-p.at)/(p.end-p.at):-1;
 }
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const mist=document.createElement('canvas');
 mist.width=256;mist.height=64;
 const m=mist.getContext('2d');
 for(const [x,y,rx,ry] of [[120,42,120,14],[92,31,53,27],[151,32,55,18],[50,38,38,16]]){
  m.save();m.translate(x,y);m.scale(rx,ry);
  const g=m.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#ffffff');g.addColorStop(1,'#ffffff00');
  m.fillStyle=g;m.fillRect(-1,-1,2,2);m.restore();
 }
 let from=0,to=0,changed=0;
 function skyHeight(now){
  const u=reduce.matches?1:clamp((now-changed)/1450);
  return from+(to-from)*u*u*(3-2*u);
 }
 const files=['guards','sky','shaft'];
 Promise.all(files.map(async k=>{
  const img=art[k]=new Image();img.src='/engine-art/ui/tower/'+k+'.webp';await img.decode();
 })).then(()=>{loaded=true;paint(performance.now())}).catch(()=>{canvas.setAttribute('aria-label','Nie udało się załadować grafiki wieży')});
 function update(data,now=performance.now()){
  const b=data.battle,t=b?.tower,active=b?.status==='running';
  const foe=active?b.enemies.find(e=>e.hp>0):null;
  const next={hits:t?.hits,floor:active?t.floor:data.floor,group:active?t.group:0,boss:active&&t.group>=t.groups,foe,active,hp:b?.hero?.hp,id:b?.id};
  const old=current;
  if(!old||next.floor!==to){
   from=old?skyHeight(now):next.floor;to=next.floor;changed=now;
  }
  if(!old?.active||old.id!==next.id||b?.behindMs||document.hidden){
   pulses.hero.length=pulses.enemy.length=0;
  }else if(t?.hits&&old.hits){
   for(const side of ['hero','enemy']){
    const count=Math.max(0,t.hits[side]-old.hits[side]);
    if(count<=60)schedule(side,count,now);
   }
  }
  let action='';
  if(old?.active&&b?.outcome==='loss'&&!active)action='loss';
  else if(active&&(!old?.active||old.id!==next.id))action='walk';
  else if(active&&(old.floor!==next.floor||old.group!==next.group))action='advance';
  else if(active&&old.foe&&foe?.id!==old.foe.id)action='kill';

  if(action||!active){previous=old;event=action;start=now}
  current=next;
  canvas.setAttribute('aria-label','Wieża Mocy · piętro '+next.floor+(next.boss?' · Strażnik Piętra':''));
  paint(now);
 }
 function paint(now){
  if(!loaded||!current)return;
  const swing=pulse('hero',now),retaliation=pulse('enemy',now);
  const time=reduce.matches?10000:Math.max(0,now-start);
  const advance=event==='advance',loss=event==='loss'&&time<1150;
  const finish=(advance||event==='kill')&&time<490;
  const progress=event==='walk'?clamp(time/480):advance?clamp((time-490)/500):1;
  const walking=progress<1&&(!advance||progress>0);
  const view=(finish||loss)?previous:current;
  const base=!loss&&!current.active&&current.floor===0;
  const entry=base||event==='walk'&&current.floor===1;
  const phase=(base?0:progress)*steps-3,cam=rise(phase)+(entry?86*(base?1:1-clamp(progress*3)):0);
  c.setTransform(2,0,0,2,0,0);
  const sky=art.sky,w=sky.width/4;
  const clock=reduce.matches?0:now/1000;
  const height=skyHeight(now);
  const blends=[15,60,150].map(n=>clamp((height-n)/10));
  const weights=[1-blends[0],blends[0]-blends[1],blends[1]-blends[2],blends[2]];
  let painted=false;
  for(let i=0;i<4;i++){
   if(!weights[i])continue;
   // Margines na przesunięcie kadru, bez krawędzi sąsiedniej panoramy.
   const dx=16*Math.sin(clock*[.036,.055,.022,.042][i]+i);
   const dy=9*Math.sin(clock*.062+i)+8*Math.sin(height*.09);
   c.globalAlpha=painted?weights[i]:1;
   c.drawImage(sky,i*w+2,0,w-4,sky.height,-20+dx,-53+dy,400,534);
   painted=true;
  }
  const space=blends[1];
  if(space<1){
   for(let j=0;j<7;j++){
    const x=(j*173+clock*(3+j%3))%640-140;
    const y=68+(j*97)%302+7*Math.sin(clock*.13+j);
    c.globalAlpha=(1-space)*.23;
    c.drawImage(mist,x-128,y-32);
   }
  }
  if(space>0){
   c.fillStyle='#edfbff';
   for(let j=1;j<=75;j++){
    const x=(j*137.51+clock*(.45+j%4*.26))%360;
    const y=(j*71.37+clock*.33)%420;
    c.globalAlpha=space*(.52+.32*Math.sin(clock*(1+j%3*.3)+j));
    c.beginPath();c.arc(x,y,j%7===0?1.18:.63,0,turn);c.fill();
   }
  }
  c.globalAlpha=1;
  const hero=race(),index=Math.max(0,raceIds.indexOf(hero)),sprite=walk(hero);
  const attack=swing>=0;
  const reply=retaliation*300;
  const step=Math.round(phase),[px,py]=point(phase,113,cam);
  const jump=walking?Math.abs(Math.sin(progress*turn*10))*3:0;
  const punch=attack?Math.sin(Math.PI*swing):0;
  function actor(){
   const fall=loss?clamp((time-210)/850):0;
   if(!sprite.naturalWidth)return;
   const breath=base&&!reduce.matches?Math.sin(now*.003):0;
   c.save();
   c.translate(px+25*punch-fall*120,py-jump+fall*fall*330-90*fall);
   if(fall){c.translate(0,-32);c.rotate(-fall*4);c.translate(0,32)}
   const dir=base?0:walking&&Math.cos(angle(phase))<0?2:3;
   const pose=walking?Math.floor(progress*24)%4:fall?1:attack?3:0;
   c.imageSmoothingEnabled=false;
   const x=pose*80,y=dir*96;
   // Stopy pozostają na podeście. Tułów oddycha niezależnie od nóg.
   c.drawImage(sprite,x,y+65,80,31,-28,-20,56,22);
   c.translate(breath*.65+3*punch,0);
   c.drawImage(sprite,x,y,80,65,-28,-66-breath,56,46+breath);
   if(attack){
    const skin=['#ffb676','#ffb676','#92c528','#eadce9','#ff95b4'][index];
    const band=['#183386','#261d1e','#8d3431','#573156','#651a39'][index];
    const reach=Math.round(12+24*punch),top=Math.round(-28-punch*8);
    c.translate(0,top);
    c.fillStyle='#160f20';c.fillRect(0,-4,reach,9);
    c.fillStyle=skin;c.fillRect(1,-2,reach,5);
    c.fillStyle=band;c.fillRect(reach-6,-4,6,9);
    // Pięść z przedniej klatki tej samej rasy.
    const [fx,fy]=[[51,54],[49,51],[49,47],[49,48],[49,46]][index];
    c.drawImage(sprite,fx,fy,14,13,reach-1,-5,12,11);
   }
   c.restore();
  }
  if(entry){
   const foot=cam+290;
   c.fillStyle='#826348';c.fillRect(0,foot,360,180);
   for(let j=0;j<4;j++)for(let i=-1;i<7;i++){
    c.fillStyle=(j+i)%2?'#e7d2ab':'#f2dfbb';
    c.fillRect(i*64+j%2*32,foot+j*15,63,14);
   }
  }
  const behind=Math.cos(angle(phase))<0;
  for(let i=step-44;i<step+45;i++)if((!entry||i>=-4)&&Math.cos(angle(i+.5))<0)stair(c,i,cam);
  if(behind)actor();
  for(let y=cam%252-252;y<420;y+=252){
   if(entry&&y>=cam+252)break;
   c.drawImage(art.shaft,30,y,300,253);
   for(const [offset,color] of [[0,'#80532b'],[2,'#ffde81'],[5,'#197778'],[10,'#ffc460']]){
    c.fillStyle=color;c.fillRect(112,y+offset,136,3);
   }
  }
  if(entry){
   c.fillStyle='#907448';c.fillRect(102,cam+252,156,40);
   c.fillStyle='#e3bd78';c.fillRect(98,cam+266,164,18);
   c.fillStyle='#02646a';c.fillRect(98,cam+272,164,6);
  }
  for(let i=step+44;i>=step-44;i--)if((!entry||i>=-4)&&Math.cos(angle(i+.5))>=0)stair(c,i,cam);
  if(view.foe&&(finish||progress>.55)){
   const row=(view.boss?2:0)+(view.floor+view.group)%2;
   const fall=finish?clamp((time-130)/360):0;
   const pose=fall?3:reply>=0&&reply<300?reply<130?1:2:0;
   const size=view.boss?93:70;
   const edges=[[0,310,604,940,1263],[0,310,604,936,1263],[0,293,574,920,1263],[0,300,576,926,1263]][row];
   const ys=[0,300,595,906,1245];
   const [x,y]=point(finish&&advance?3:steps+3,113,cam);
   c.save();c.translate(x+fall*162-(pose===2?24:0),y+fall*fall*315-fall*105);c.rotate(fall*3);
   const img=art.guards;
   c.drawImage(img,edges[pose]*img.width/1263,ys[row]*img.height/1245,(edges[pose+1]-edges[pose])*img.width/1263,(ys[row+1]-ys[row])*img.height/1245,-size/2,-size,size,size);
   c.restore();
  }
  if(!behind)actor();
  if((attack&&swing>.33&&swing<.7)||(reply>155&&reply<240)){
   c.save();c.translate(attack?195:157,py-39);
   for(let j=0;j<9;j++){c.rotate(turn/9);polygon(c,[[0,-4],[j%2?25:14,0],[0,4]],'#fff599')}
   c.restore();
  }
 }
 function animate(now){
  frame=0;
  if(!current||canvas.closest('[hidden]')||!canvas.isConnected)return;
  const idle=now-start>1550&&!pulses.hero.length&&!pulses.enemy.length;
  if(now-last>(idle?80:30)){paint(now);last=now}
  if(!reduce.matches)frame=requestAnimationFrame(animate);
 }
 return {update(data,now){update(data,now);if(!frame)frame=requestAnimationFrame(animate)},
 reset(){cancelAnimationFrame(frame);frame=0;pulses.hero.length=pulses.enemy.length=0;current=previous=null;event='';c.clearRect(0,0,720,840)}};
}
