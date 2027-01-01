/* Visual transformations share the original walk cycle and foot position. */
export function createRaceSprites(redraw){
 const images=new Map();
 return race=>{
  const body=['ziemianin','nameczanin','demon-mrozu','majin'].includes(race)?race:'goku';
  if(!images.has(body)){
   const image=new Image();
   images.set(body,image);
   image.onload=redraw;
   image.src='/engine-art/player/'+body+'-walk.png';
  }
  return images.get(body);
 };
}
// [T-003] Sprite GM i Devil form; widać je tylko na mapie. Aura i pioruny są w arkuszach.
export const devilFormId='gm:devil-form';
export function createGmSprites(redraw){
 let sheets;
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const load=()=>sheets??=['gm','devil','devilintro'].map(name=>{const image=new Image();image.onload=redraw;image.src='/engine-art/forms/body-'+name+'.png';return image;});
 return {
  walk:()=>load()[0],
  // Kolumny co 130 ms; w postoju tylko 0 i 2 (stopy razem), żeby aura żyła bez kroków.
  // introAge (tylko własna postać): 16 klatek przemiany, potem pętla ostatniego wiersza aż do pierwszego kroku.
  devil(ctx,{moving,facing,time,introAge}){
   const [,walk,intro]=load();
   if(introAge!==undefined&&intro.naturalWidth){
    const step=Math.floor(introAge/130),n=step<16?step:12+step%4;
    ctx.drawImage(intro,n%4*96,Math.floor(n/4)*112,96,112,-25,-42,50,58);return true;
   }
   if(!walk.naturalWidth)return false;
   const step=Math.floor(time/130),col=moving?step%4:reduced?.matches?0:step%2*2;
   ctx.drawImage(walk,col*80,facing*96,80,96,-20,-34,40,50);return true;
  }
 };
}
// Wygląd i przyciski przemian. Serwer jest źródłem prawdy: kliknięcie woła choose(formId, '' = forma podstawowa),
// a włączoną formę gra podaje przez set(). Forma bez grafiki zostawia zwykłą postać.
export function createWorldForms(getRace=()=>'saiyan',choose=()=>{}){
 const frostBase={sheet:'body-frost0'};
 const frostForms=['Forma Demona 1','Forma Demona 2','Forma Demona 3','Golden Form','Black Form'].map((name,i)=>({
  id:'frost'+(i+1),name,sheet:'body-frost'+(i+1),ascension:true,frost:true,
  color:['#ff486b','#ed6cff','#a3eaff','#ffbb21','#a94bff'][i],outer:i===4?'#6731c9':undefined
 }));
 const forms = [
  {id:'kaioken', name:'Kaioken', sheet:'body-kaioken', color:'#ff3c39'},
  {id:'ssj', name:'SSJ', color:'#ffd65a', sheet:'body-ssj1'},
  {id:'ssj2', name:'SSJ2', color:'#ffe37a', sheet:'body-ssj2'},
  {id:'ssj3', name:'SSJ3', color:'#ffbf35', sheet:'body-ssj3'},
  {id:'ssj4',name:'SSJ4',sheet:'body-ssj4',color:'#ff973e',ascension:true},
  {id:'ssj-god',name:'SSJ God',sheet:'body-ssjgod',color:'#ff4a4a',ascension:true,fx:'ssjgod'},
  {id:'ssjb',name:'SSJB',sheet:'body-ssjb',color:'#24deff',ascension:true},
  {id:'ssjb-perfect',name:'Perfect SSB',sheet:'body-ssjbperfect',color:'#24deff',ascension:true,fx:'ssjbperfect'},
  {id:'ssjb-kaioken',name:'SSJB z Kaiokenem',sheet:'body-bluekai',color:'#38e5ff',outer:'#ff253d',ascension:true},
  {id:'ultra-instinct',name:'Ultra Instynkt',sheet:'body-instinct',color:'#bacffd',ascension:true},
  {id:'ultra-ego',name:'Ultra Ego',sheet:'body-ego',color:'#b74dff',ascension:true}
 ];
 const demonForms=[{...forms.find(f=>f.id==='kaioken'),sheet:frostBase.sheet},...frostForms];
 const earthForms=[
  {id:'kaioken',name:'Kaioken',color:'#ff3c39',sheet:'body-potential',earth:true},
  {id:'potential',name:'Wydobyty potencjał',color:'#ffffff',sheet:'body-potential',earth:true},
  {id:'mystic',name:'Forma Mystic',color:'#b8e4ff',sheet:'body-mystic',earth:true},
  {id:'beast',name:'Beast Form',color:'#bc6aff',sheet:'body-beast',earth:true}
 ];
 const namekForms=[
  {id:'namek-giant',name:'Powiększenie',sheet:'body-namekgiant',color:'#b8ee7d',scale:1.45,aura:'growth'},
  {id:'namek-pakt-rasy',name:'Pakt Rasy',sheet:'body-namek',color:'#ffffff',aura:'classic'},
  {id:'namek-pakt-krwi',name:'Pakt Krwi',sheet:'body-namek',color:'#ffffff',aura:'classic'},
  {id:'namek-pakt-wyniesienia',name:'Pakt Wyniesienia',sheet:'body-namek',color:'#ffffff',aura:'flame'},
  {id:'namek-pakt-smoka',name:'Pakt Smoka',sheet:'body-namekdragon',color:'#ffcd32',outer:'#ff7512',scale:1.22,aura:'flame'}
 ];
 const majinForms=[
  {id:'buu-kai',name:'Postać Boga Światów',sheet:'body-buukai',color:'#ff489d',aura:'compact'},
  {id:'buu-fuzja',name:'Postać Fuzyjna',sheet:'body-buufusion',color:'#ff489d',aura:'classic'},
  {id:'buu-mystic',name:'Postać Mystic',sheet:'body-buumystic',color:'#ff489d',aura:'classic'},
  {id:'buu-pierwotna',name:'Postać Pierwotna',sheet:'body-buuprimal',scale:.88,color:'#ff489d',aura:'flame'},
  {id:'buu-ssj',name:'Postać Super Saiyana',sheet:'body-buussj',color:'#ffbbe9',outer:'#ff3998',aura:'flame'}
 ];
 const kaioken=forms[0];
 const byRace={saiyan:forms,ziemianin:earthForms,'demon-mrozu':demonForms,
  nameczanin:[kaioken,...namekForms],majin:[kaioken,...majinForms]};
 const available=()=>byRace[getRace()]??forms;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 // Sylwetka ładowania przemiany: rysują ją tylko formy ascension (bez demonich), więc dopiero one ją pobierają.
 let chargeBody;
 let owner, active, previous, entered, pending, synced;
 let unlocked=new Set(), names={}, running='', bar, list;
 // devil: odpowiedź serwera (undefined = jeszcze nieznana, null = brak sprite'a GM); intro: undefined brak, null czeka na mapę.
 let devil, intro;
 function useCharacter(id) {
  if(owner===id)return;
  owner=id;unlocked=new Set();names={};running='';active=previous=undefined;devil=intro=undefined;
  entered=-Infinity;pending=false;synced=false;
 }
 function select(id){
  const next=available().find(f=>f.id===id);
  if(next===active)return;
  previous=active;
  if(next?.frost&&!previous?.frost){previous=frostBase;sheet(previous);}
  active=next;pending=!!active;
  if(active?.ascension&&!active.frost&&!chargeBody){chargeBody=new Image();chargeBody.src='/engine-art/forms/body-kaioken.png';}
 }
 function sheet(form){
  if(form?.sheet&&!form.image){
   form.image=new Image();
   form.image.src='/engine-art/forms/'+form.sheet+'.png';
   // [44c] Gotowe arkusze aury: tył i przód postaci.
   if(form.fx)form.layers=['tyl','przod'].map(side=>{const layer=new Image();layer.src='/engine-art/forms/aura-'+form.fx+'-'+side+'.png';return layer;});
  }
  return form?.image;
 }
 // Przyciski tylko dla posiadanych form; serwer oddaje już tylko formy rasy postaci.
 const owned=()=>[...[...unlocked].map(id=>{const f=available().find(x=>x.id===id);return {id,level:Math.min(5,Math.max(1,names[id]?.level??1)),name:names[id]?.name??f?.name??id,description:names[id]?.description??'',color:f?.color??'#9fb5c8'};}),
  ...typeof devil==='boolean'?[{id:devilFormId,level:1,name:'Devil form',description:'Sam wygląd na mapie, bez wpływu na statystyki i walkę.',color:'#3d8bff'}]:[]];
 // „Forma podstawowa” (id '') to brak przemiany rasy i Devil form.
 const isOn=id=>id===devilFormId?devil===true:id?running===id:!running&&devil!==true;
 const formButton=form=>{
  const button=document.createElement('button');button.type='button';button.dataset.form=form.id;
  button.style.setProperty('--energy',form.color);
  button.setAttribute('aria-pressed',String(isOn(form.id)));
  return button;
 };
 function selector(id){
  useCharacter(id);
  bar=document.createElement('div');
  bar.className='dbi-map-form';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Przemiana postaci');
  refresh();
  return bar;
 }
 // Panel „Przemiany” pod Technikami, jak w głównej wersji gry.
 function panel(host,id){
  useCharacter(id);
  list=document.createElement('section');list.className='dbi-forms';
  host.append(list);refresh();
  return list;
 }
 function refresh(){
  const forms=owned();
  if(bar){
   bar.hidden=!forms.length;
   bar.replaceChildren(...[{id:'',name:'Forma podstawowa',color:'#9fb5c8'},...forms].map(form=>{
    const button=formButton(form);button.textContent=form.name;button.onclick=()=>choose(form.id);return button;
   }));
  }
  if(!list)return;
  list.hidden=!forms.length;
  const heading=document.createElement('h3');heading.textContent='Przemiany';
  const rows=document.createElement('div');rows.className='dbi-form-list';
  rows.append(...forms.map(f=>{
   const button=formButton(f),portrait=document.createElement('img'),text=document.createElement('span'),name=document.createElement('b'),small=document.createElement('small'),state=document.createElement('em');
   portrait.className='dbi-form-portrait';portrait.alt='';portrait.onerror=()=>{portrait.style.visibility='hidden';};
   portrait.src='/engine-art/techniques/'+(f.id===devilFormId?'devil-form':f.id)+'_'+f.level+'.png';
   name.textContent=f.name;small.textContent=f.description;text.append(name,small);
   state.textContent=isOn(f.id)?'Cofnij przemianę':'Przemień się';
   // Włączoną formę wyłącza jej własne id; '' to „Forma podstawowa”, która zdejmuje też Devil form.
   button.append(portrait,text,state);button.onclick=()=>choose(f.id);
   return button;
  }));
  list.replaceChildren(heading,rows);
 }
 // A short gather, enclosing energy shell, reveal, then a smaller walking aura.
 function flame(ctx, color, width, height, time, strength, compact=false){
  if(height<1)return;
  ctx.save();
  ctx.globalAlpha=strength;
  const glow=compact?ctx.createRadialGradient(0,0,4,0,0,height*.71):ctx.createRadialGradient(0,-12,4,0,-12,height);
  glow.addColorStop(0,color+'12');glow.addColorStop(.63,color+'6e');glow.addColorStop(1,color+'00');
  ctx.translate(0,14-height*.50);ctx.scale(width/height,1);
  ctx.fillStyle=glow;ctx.fillRect(-height,-height,height*2,height*2);
  ctx.restore();
  ctx.save();ctx.globalAlpha=strength;
  ctx.beginPath();ctx.moveTo(-width*.88,11);
  for(let n=0;n<=12;n++){
   const t=n/12, ridge=Math.sin(Math.PI*t);
   const x=(t*2-1)*width;
   const tip=11-height*(.15+.85*ridge)+Math.sin(time/140+n*1.7)*3;
   ctx.quadraticCurveTo(x-width*.11,tip+height*.28,x,tip);
  }
  ctx.quadraticCurveTo(width*1.15,19,0,16);ctx.quadraticCurveTo(-width*.9,17,-width*.88,11);
  ctx.fillStyle=color+'48';ctx.strokeStyle=color+'b3';ctx.lineWidth=1.3;ctx.fill();ctx.stroke();ctx.restore();
 }
 function drawAscension(ctx,base,frame,row,time,image){
  const age=time-entered;
  const charging=!reduced.matches&&Number.isFinite(age)&&age>=0&&age<2100;
  const t=reduced.matches?0:time;
  const blue=active.color;
  const buildup=charging?Math.min(1,age/680):1;
  const release=charging?Math.max(0,1-Math.abs(age-920)/380):0;
  const shell=charging?Math.max(0,1-Math.abs(age-900)/270):0;
  const height=51+4*Math.sin(t/270)+release*14;
  // Arkusz aury 7 kolumn po 192 px, klatka co 50 ms: 0-41 wejście, 42-69 pętla. Kotwica stóp (96,156).
  // Arkusz, który się nie wczytał, zostawia aurę rysowaną kodem.
  const sheetAura=active.layers?.every(s=>s.naturalWidth)?active.layers:undefined;
  const step=reduced.matches?42:charging?Math.floor(age/50):42+Math.floor((Number.isFinite(age)?age-2100:time)%1400/50);
  const layer=i=>{
   const s=sheetAura[i];
   ctx.drawImage(s,step%7*192,Math.floor(step/7)*192,192,192,-48,-34-62*50/96,96,100);
  };
  ctx.save();
  if(sheetAura)layer(0);
  else{
  if(active.outer&&(!charging||age>1140)){
   const strength=charging?Math.min(1,(age-1140)/270):.74;
   flame(ctx,active.outer,24,height+9,t+120,strength);
  }
  flame(ctx,blue,18+release*7,height*buildup,t,charging ? .88 : .51);
  if(charging&&age<800){
   ctx.save();ctx.strokeStyle=blue;ctx.lineWidth=2;
   for(let i=0;i<9;i++){
    const p=(age/490+i/9)%1, x=Math.cos(i*2.39)*(19-7*p);
    ctx.globalAlpha=Math.sin(p*Math.PI)*buildup;ctx.beginPath();
    ctx.moveTo(x,14-p*48);ctx.quadraticCurveTo(x+2,11-p*51,x+1,7-p*54);ctx.stroke();
   }
   ctx.restore();
  }
  }
  const action=charging&&age>=240;
  const pose=age<570?0:age<830?1:age<1350?2:3;
  const lift=pose===2&&action?3*Math.sin(Math.PI*(age-830)/520):0;
  // Charge the source silhouette before revealing the new body inside the shell.
  const sourcePose=charging&&age<780;
  const sprite=sourcePose?sheet(previous):image;
  if(sprite?.naturalWidth){
   ctx.drawImage(sprite,(action?pose:frame)*96,(action?4:row)*112,96,112,-24,-34-16*50/96-lift,48,112*50/96);
  }else if(sourcePose&&action&&!active.frost&&chargeBody.naturalWidth){
   ctx.drawImage(chargeBody,pose*96,448,96,112,-24,-34-16*50/96,48,112*50/96);
  }else ctx.drawImage(base,frame*80,row*96,80,96,-20,-34,40,50);
  if(sheetAura){layer(1);ctx.restore();return;}
  if(shell>0){
   ctx.save();ctx.globalAlpha=shell;const radius=25+12*shell;
   const orb=ctx.createRadialGradient(0,-10,2,0,-10,radius);
   orb.addColorStop(0,'#ffffff');orb.addColorStop(.53,'#ffffffed');orb.addColorStop(.78,blue+'ee');orb.addColorStop(1,blue+'00');
   ctx.fillStyle=orb;ctx.fillRect(-radius,-10-radius,2*radius,2*radius);ctx.restore();
  }
  if(charging&&age>850&&age<1500){
   const f=(age-850)/650;ctx.globalAlpha=1-f;ctx.strokeStyle=blue;ctx.lineWidth=2-f;
   ctx.beginPath();ctx.ellipse(0,13,9+36*f,3+9*f,0,0,2*Math.PI);ctx.stroke();ctx.globalAlpha=1;
  }
  if(!reduced.matches){
   if(active.id==='ultra-instinct'){
    for(let i=0;i<6;i++){
     const f=(t/1600+i/6)%1;ctx.globalAlpha=Math.sin(f*Math.PI)*.8;
     ctx.fillStyle='#edfbff';ctx.fillRect(Math.sin(i*2.1+f*3)*20,13-f*57,1.3,2);
    }
   }
  }
  ctx.restore();
 }
 function classicAura(ctx,t,charge,age,duration){
  const pulse=1+.055*Math.sin(t/185);
  const size=charge?1+Math.sin(Math.PI*age/duration)*.35:1;
  ctx.save();
  ctx.translate(0,-11);ctx.scale(size*pulse,size/pulse);
  const grad=ctx.createRadialGradient(0,0,6,0,0,32);
  grad.addColorStop(0,active.color+'11');grad.addColorStop(.58,active.color+'88');grad.addColorStop(1,active.color+'00');
  ctx.save();ctx.scale(.8,1.15);ctx.fillStyle=grad;ctx.fillRect(-32,-32,64,64);ctx.restore();
  ctx.beginPath();ctx.moveTo(-2,26);
  for(let i=0;i<31;i++){
   const angle=Math.PI/2+(i+1)*Math.PI*2/32;
   const tip=i%2===0?1:.8;
   ctx.lineTo(Math.cos(angle)*21*tip,Math.sin(angle)*29*tip+(i%2===0?-3+2*Math.sin(t/150+i):0));
  }
  ctx.closePath();ctx.strokeStyle=active.color+'aa';ctx.fillStyle=active.color+'25';ctx.fill();ctx.stroke();
  ctx.restore();
 }
 // Wyższe klatki 96 × 144 zostawiają miejsce na włosy. Stopy pozostają na tej samej wysokości.
 function drawEarth(ctx,base,image,frame,row,time,age){
  const beast=active.id==='beast',electric=beast||active.id==='mystic',col=active.color;
  const p=reduced.matches||!Number.isFinite(age)?2000:Math.max(0,age);
  const t=reduced.matches?0:time,burst=Math.max(0,1-Math.abs(p-810)/270);
  ctx.save();
  if(!electric){
   ctx.globalAlpha=active.id==='potential'?.68:1;
   classicAura(ctx,t,p<1600,p,1600);
   ctx.globalAlpha=1;
  }else{
   const power=Math.min(1,p/600),h=(beast?67:56)+Math.sin(t/160)*3+burst*11;
   if(beast)flame(ctx,'#7c39ff',27+burst*4,h+5,t,.82*power,true);
   flame(ctx,beast?'#e792ff':'#cfeaff',beast?22:19,h,t*1.35,.76*power,true);
   flame(ctx,'#ffffff',15,h*.86,t*1.75,.48*power,true);
  }
  if(!reduced.matches){
 for(let j=0;j<(beast?32:14);j++){let q=(p/(640+j%4*117)+j*.618)%1;ctx.globalAlpha=Math.sin(q*Math.PI)*Math.min(1,p/400);ctx.fillStyle=j%3?col:'#fff';ctx.fillRect((j%2?1:-1)*(10+j%11+3*Math.sin(q*5+j)),13-q*(beast?78:60),.52,j%3===0?2.9:1.1)}
 ctx.globalAlpha=1;

  }
  const pose=p<100?0:p<810?1:p<1560?2:3;
  const lift=pose===2?3*Math.sin(Math.PI*(p-810)/750):0;
  if(p<100)ctx.drawImage(base,0,0,80,96,-20,-34,40,50);
  else ctx.drawImage(image,(p<1560?pose:frame)*96,(p<1560?4:row)*144,96,144,-24+(pose===1?.26*Math.sin(t*.13):0),-58-lift,48,72);
 if(burst>0){const g=ctx.createRadialGradient(0,-10,0,0,-10,38);g.addColorStop(0,'white');g.addColorStop(.52,'#ffffffee');g.addColorStop(.72,col+'cc');g.addColorStop(1,col+'00');ctx.globalAlpha=burst;ctx.fillStyle=g;ctx.fillRect(-40,-50,80,80);ctx.globalAlpha=1}
 if(p>800&&p<1450){const q=(p-800)/650;ctx.strokeStyle=col;ctx.globalAlpha=1-q;ctx.lineWidth=1.6-q;ctx.beginPath();ctx.ellipse(0,14,7+29*q,1+7*q,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}

  ctx.restore();
 }
 // Skala względem stóp. W wierszu 4 są pozy skupienia, wybuchu i powrotu do chodu.
 function drawPact(ctx,base,image,frame,row,time,age){
  const t=reduced.matches?0:time;
  const p=reduced.matches||!Number.isFinite(age)?1600:Math.max(0,age);
  const charge=p<1600,burst=Math.max(0,1-Math.abs(p-750)/240);
  const initial=previous?.scale??1;
  const scale=initial+((active.scale??1)-initial)*Math.min(1,Math.max(0,(p-150)/750));
  ctx.save();
  ctx.translate(0,14);ctx.scale(scale,scale);ctx.translate(0,-14);
  const power=Math.min(1,p/550),height=57+Math.sin(t/180)*3+burst*11;
  if(active.aura==='classic')classicAura(ctx,t,charge,p,1600);
  if(active.aura==='compact')flame(ctx,active.color,25,height-2,t,.78*power,true);
  if(active.aura==='flame'){
   if(active.outer)flame(ctx,active.outer,23,height+5,t+120,.82*power);
   flame(ctx,active.color,active.outer?19:21,height,t,.9*power);
  }
  if(charge){
   ctx.save();ctx.strokeStyle=active.color;ctx.lineWidth=1.2;
   for(let j=0;j<12;j++){
    const q=(p/610+j*.618)%1,x=(j%2?1:-1)*(14+6*Math.cos(j));
    ctx.globalAlpha=Math.sin(q*Math.PI)*Math.sin(p*Math.PI/1600);
    ctx.beginPath();ctx.moveTo(x,14-q*53);ctx.lineTo(x*.94,10-q*53);ctx.stroke();
   }
   ctx.restore();
  }
  const pose=p<320?0:p<740?1:p<1270?2:3;
  const lift=pose===2?3*Math.sin(Math.PI*(p-740)/530):0;
  if(p<150){
   const source=previous?.aura&&previous.image?.naturalWidth?previous.image:null;
   if(source)ctx.drawImage(source,0,0,96,112,-24,-42,48,58);
   else ctx.drawImage(base,0,0,80,96,-20,-34,40,50);
  }else{
   ctx.drawImage(image,(charge?pose:frame)*96,(charge?4:row)*112,96,112,
    -24+(pose===1?.32*Math.sin(t*.12):0),-42-lift,48,58);
  }
  if(burst>0){
   const g=ctx.createRadialGradient(0,-10,0,0,-10,38);
   g.addColorStop(0,'white');g.addColorStop(.51,'#ffffffed');
   g.addColorStop(.73,active.color+'bc');g.addColorStop(1,active.color+'00');
   ctx.globalAlpha=burst;ctx.fillStyle=g;ctx.fillRect(-40,-50,80,80);ctx.globalAlpha=1;
  }
  if(p>740&&p<1450){
   const q=(p-740)/710;ctx.strokeStyle=active.color;ctx.globalAlpha=1-q;ctx.lineWidth=1.8-q;
   ctx.beginPath();ctx.ellipse(0,14,7+29*q,1+7*q,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
  }
  drawFormLightning(ctx,active.id,Number.isFinite(age)?age:time,reduced.matches);
  ctx.restore();
 }
 function drawBody(ctx,base,frame,row,time){
  if(!active||!available().includes(active))return false;
  const auraOnly=!active.earth&&active.id==='kaioken'&&getRace()!=='saiyan'&&getRace()!=='demon-mrozu';
  const image=auraOnly?undefined:sheet(active);
  if(!auraOnly&&!image?.naturalWidth)return false;
  if(pending&&active.frost&&!sheet(previous)?.naturalWidth)return false;
  // Wejście rusza dopiero z aurami (albo po ich błędzie), inaczej pierwsza przemiana idzie bez nich.
  if(pending&&active.layers?.some(s=>s.complete===false))return false;
  // Tak samo na sylwetkę ładowania: bez niej pierwsza przemiana zaczyna się postacią bazową.
  if(pending&&active.ascension&&!active.frost&&chargeBody.complete===false)return false;
  if(pending){entered=time;pending=false}
  const age=time-entered;
  if(active.aura){drawPact(ctx,base,image,frame,row,time,age);return true;}
  if(active.earth){
   drawEarth(ctx,base,image,frame,row,time,age);
   return true;
  }
  if(active.ascension){
   drawAscension(ctx,base,frame,row,time,image);return true;
  }
  const duration=1600;
  const charge=!reduced.matches&&age<duration;
  const t=reduced.matches?0:time;
  classicAura(ctx,t,charge,age,duration);
  if(image?.naturalWidth){
   // The fifth atlas row holds four full-body action poses, independent of walk input.
   const pose=age<380?0:age<760?1:age<1190?2:3;
   const sourceX=(charge?pose:frame)*96;
   const sourceY=(charge?4:row)*112;
   const lift=charge&&pose===2?3*Math.sin(Math.PI*(age-760)/430):0;
   ctx.drawImage(image,sourceX,sourceY,96,112,-24,-34-16*50/96-lift,48,112*50/96);
  }else ctx.drawImage(base,frame*80,row*96,80,96,-20,-34,40,50);
  if(charge){
   const p=age/duration;
   ctx.save();ctx.strokeStyle=active.color;ctx.globalAlpha=Math.sin(p*Math.PI);
   ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,12,8+27*p,2+7*p,0,0,Math.PI*2);ctx.stroke();
   for(let i=0;i<7;i++){const y=9-((p*60+i*9)%57);ctx.fillStyle=active.color;ctx.fillRect((i%2?1:-1)*(12+i),y,1.5,6)}
   ctx.restore();
  }
  return true;
 }
 function draw(ctx,base,frame,row,time){
  if(!drawBody(ctx,base,frame,row,time))return false;
  // Formy skalowane rysują łuki jeszcze w układzie współrzędnych postaci.
  if(!active.aura)drawFormLightning(ctx,active.id,Number.isFinite(entered)?time-entered:time,reduced.matches);
  return true;
 }
 // Przemiany odblokowuje się technikami pasywnymi; gra podaje tu formId posiadanych form i ich nazwy.
 function setUnlocked(id,ids,labels={}){
  useCharacter(id);unlocked=new Set(ids);names=labels;
  if(!unlocked.has(running)){running='';select('');}
  refresh();
 }
 // Włączona forma według serwera; '' wyłącza. Stan zastany po wejściu do gry nie odtwarza animacji.
 function set(id){
  if(id&&!unlocked.has(id))return;
  const changed=running!==(id||'');
  running=id||'';select(running);
  if(!synced){synced=true;entered=-Infinity;pending=false;}
  if(changed)refresh();
 }
 // Animację przemiany gra tylko włączenie w tej sesji, nie stan zastany po wejściu do gry.
 function setDevil(id,value){
  useCharacter(id);
  if(value===devil)return;
  if(value!==true)intro=undefined;else if(devil===false)intro=null;
  devil=value;refresh();
 }
 // Wiek przemiany do narysowania; ruch ją kończy.
 function introAge(moving,time){
  if(intro===undefined)return undefined;
  if(moving||reduced.matches){intro=undefined;return undefined;}
  intro??=time;return time-intro;
 }
 // Poza wejściem i błyskiem mapa zachowuje oszczędny rytm odświeżania.
 function needsFastFrame(time){
  if(intro!==undefined&&!reduced.matches&&(intro===null||time-intro<2080))return true;
  if(!active||reduced.matches)return false;
  const age=time-entered;
  if(pending)return false;
  if(age<(active.ascension?2100:1600))return true;
  const profile=lightningProfiles[active.id];
  if(!profile)return false;
  const [strong]=profile;
  const elapsed=(Number.isFinite(age)?age:time)-830;
  for(let j=0;j<(strong?3:2);j++){
   if(arcTime(strong,elapsed,j).visible)return true;
  }
  return false;
 }
 return {selector,panel,draw,needsFastFrame,setDevil,introAge,devil:()=>devil,active:()=>Boolean(active),activeId:()=>active?.id??'',setUnlocked,set};
}

const lightningProfiles={
 mystic:[false,'#267dff55','#56baff','#ffffff'],
 beast:[true,'#8927ff55','#ee65ff','#ffffff'],
 ssj2:[false,'#267dff55','#56baff','#ffffff'],
 ssj3:[true,'#267dff55','#69adff','#efffff'],
 'ultra-ego':[true,'#8927ff55','#cf69ff','#fff5ff'],
 'namek-pakt-krwi':[false,'#cfecff66','#ffffff','#ffffff'],
 'namek-pakt-smoka':[true,'#ff630050','#ff7b08','#ffe495'],
 'buu-mystic':[false,'#6e001680','#9e001c','#ff5142'],
 'buu-ssj':[true,'#f714914d','#ff67c2','#fff4fa']
};
function drawFormLightning(ctx,id,elapsed,reducedMotion=false){
 const profile=lightningProfiles[id];
 if(!profile||reducedMotion||!Number.isFinite(elapsed)||elapsed<=830)return;
 const [strong,glow,edge,core]=profile;
 for(let j=0;j<(strong?3:2);j++)arc(ctx,strong,elapsed-830,j,glow,edge,core);
}
function arcTime(strong,t,slot){
 const period=strong?860:1640,time=t+slot*386,part=time%period;
 return {beat:Math.floor(time/period),part,visible:t>=0&&part<=(strong?205:150)};
}
function arc(ctx,strong,t,slot,glow,edge,core){
 const {beat,part,visible}=arcTime(strong,t,slot);
 if(!visible)return;
 let seed=147+slot*57139+beat*871133;const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 rnd();rnd();let side=rnd()<.5?1:-1,top=-20-rnd()*(strong?27:16),x=side*(8+rnd()*6);
 let end=top+17+rnd()*(4-top-12),bend=6+rnd()*6;
 const points=[[x,top]];for(let j=1;j<=13;j++){const v=j/13;points.push([side*(11+Math.sin(v*3.14)*bend+rnd()*6),top+(end-top)*v+rnd()*3])}
 let twig=points[4],fork=[twig];for(let j=1;j<7;j++)fork.push([twig[0]+side*(j+3*rnd()),twig[1]-j*1.7+rnd()*3]);
 let root=points[9],spark=[root];for(let j=1;j<=5;j++)spark.push([root[0]-side*(j*1.6+rnd()*3),root[1]+j*1.6+rnd()*3]);
 ctx.save();ctx.globalAlpha=(part<42?1:part<78?.36:.9)*Math.min(1,(strong?206-part:151-part)/55);
 ctx.lineJoin='round';ctx.lineCap='round';ctx.globalCompositeOperation=edge==='#9e001c'?'source-over':'lighter';
 for(const [path,size] of [[points,1],[fork,.48],[spark,.35]]){
 ctx.beginPath();path.forEach(([a,b],j)=>ctx.lineTo(a+(j%2?1:-1)*Math.sin(part*.057+j)*.77,b));
 for(const [width,col] of [[2.9,glow],[1.15,edge],[.47,core]]){ctx.strokeStyle=col;ctx.lineWidth=width*size;ctx.stroke()}}
 ctx.restore()
}
