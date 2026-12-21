/* Visual transformations share the original walk cycle and foot position. */
// Przemiany czekają na odblokowanie w fabule: dopóki to false, nie ma ich pod mapą ani w Technikach,
// a zapisana wcześniej przemiana nie działa. Cały kod i grafiki zostają; po włączeniu wracają bez zmian.
export const FORMS_UNLOCKED=false;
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
export function createWorldForms(getRace=()=>'saiyan'){
 const frostBase={sheet:'body-frost0'};
 const frostForms=['Forma Demona 1','Forma Demona 2','Forma Demona 3','Golden Form','Black Form'].map((name,i)=>({
  id:'frost'+(i+1),name,sheet:'body-frost'+(i+1),ascension:true,frost:true,
  color:['#ff486b','#ed6cff','#a3eaff','#ffbb21','#a94bff'][i],outer:i===4?'#6731c9':undefined
 }));
 const forms = [
  {id:'kaioken', name:'Kaioken', sheet:'body-kaioken', color:'#ff3c39'},
  {id:'ssj', name:'SSJ', color:'#ffd65a', sheet:'body-ssj1'},
  {id:'ssj2', name:'SSJ2', color:'#ffe37a', sheet:'body-ssj2', lightning:3100},
  {id:'ssj3', name:'SSJ3', color:'#ffbf35', sheet:'body-ssj3', lightning:2400},
  {id:'ssj4',name:'SSJ4',sheet:'body-ssj4',color:'#ff973e',ascension:true},
  {id:'ssjb',name:'SSJB',sheet:'body-ssjb',color:'#24deff',ascension:true},
  {id:'ssjb-kaioken',name:'SSJB z Kaiokenem',sheet:'body-bluekai',color:'#38e5ff',outer:'#ff253d',ascension:true},
  {id:'ultra-instinct',name:'Ultra Instynkt',sheet:'body-instinct',color:'#bacffd',ascension:true},
  {id:'ultra-ego',name:'Ultra Ego',sheet:'body-ego',color:'#b74dff',sparkPeriod:2300,ascension:true}
 ];
 const demonForms=[{...forms.find(f=>f.id==='kaioken'),sheet:frostBase.sheet},...frostForms];
 const available=()=>getRace()==='demon-mrozu'?demonForms:forms;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const key = id => 'dboidle_map_form_v1_'+(id||'test');
 const chargeBody=new Image();
 chargeBody.src='/engine-art/forms/body-kaioken.png';
 let owner, active, previous, entered, pending;
 function useCharacter(id) {
  const next=key(id);
  if(owner===next)return;
  owner=next;previous=undefined;
  let saved;try{saved=localStorage.getItem(owner)}catch{}
  active=FORMS_UNLOCKED?available().find(f=>f.id===saved):undefined;
  entered=-Infinity;pending=false;
 }
 function select(id){
  const next=available().find(f=>f.id===id);
  if(next===active)return;
  previous=active;
  if(next?.frost&&!previous?.frost){previous=frostBase;sheet(previous);}
  active=next;pending=!!active;
  try{if(active)localStorage.setItem(owner,active.id);else localStorage.removeItem(owner);}catch{}
 }
 function sheet(form){
  if(form?.sheet&&!form.image){
   form.image=new Image();
   form.image.src='/engine-art/forms/'+form.sheet+'.png';
  }
  return form?.image;
 }
 function selector(id,canvas,onChange){
  useCharacter(id);
  if(!FORMS_UNLOCKED){const none=document.createElement('div');none.hidden=true;return none;}
  const bar=document.createElement('div');
  bar.className='dbi-map-form';
  bar.setAttribute('role','group');
  bar.setAttribute('aria-label','Przemiana postaci');
  const buttons=[];
  for(const form of [{id:'',name:'Forma podstawowa',color:'#9fb5c8'},...available()]){
   const button=document.createElement('button');
   button.type='button';
   button.textContent=form.name;
   button.dataset.form=form.id;
   button.style.setProperty('--energy',form.color);
   button.setAttribute('aria-pressed',String((active?.id||'')===form.id));
   button.onclick=()=>{
    select(form.id);
    for(const item of buttons)item.setAttribute('aria-pressed',String(item===button));
    onChange();
    canvas.focus({preventScroll:true});
   };
   buttons.push(button);
   bar.append(button);
  }
  return bar;
 }
 // Panel „Przemiany” pod Technikami, jak w głównej wersji gry.
 const descriptions={kaioken:'Pulsująca czerwona aura.',ssj:'Złote włosy i świetlista aura.',ssj2:'Najeżone złote włosy i błękitne wyładowania.',ssj3:'Długie złote włosy i rozgałęzione błyskawice.',ssj4:'Czerwone futro, czarna grzywa i ognista aura.',ssjb:'Błękitne włosy i turkusowa fala energii.','ssjb-kaioken':'Błękitną energię otacza druga, czerwona aura.','ultra-instinct':'Srebrne włosy i unoszące się drobiny światła.','ultra-ego':'Ametystowe włosy i wyładowania fioletowej energii.'};
 function panel(host,id){
  useCharacter(id);
  if(!FORMS_UNLOCKED)return null;
  const section=document.createElement('section');section.className='dbi-forms';
  const heading=document.createElement('h3');heading.textContent='Przemiany';
  const list=document.createElement('div');list.className='dbi-form-list';
  section.append(heading,list);
  for(const f of available()){
   const button=document.createElement('button');button.type='button';
   button.style.setProperty('--energy',f.color);
   const portrait=document.createElement('img'),text=document.createElement('span'),name=document.createElement('b'),small=document.createElement('small'),state=document.createElement('em');
   portrait.className='dbi-form-portrait';
   portrait.src='/engine-art/techniques/form-'+f.id+'.jpg';portrait.alt='';
   name.textContent=f.name;small.textContent=descriptions[f.id]??'';text.append(name,small);
   button.append(portrait,text,state);button.dataset.form=f.id;
   button.onclick=()=>{select(active===f?'':f.id);refresh();};
   list.append(button);
  }
  function refresh(){for(const b of list.querySelectorAll('button')){
   const on=active?.id===b.dataset.form;b.setAttribute('aria-pressed',String(on));
   b.lastElementChild.textContent=on?'Cofnij przemianę':'Przemień się';
  }}
  refresh();host.append(section);
  return section;
 }
 // A short gather, enclosing energy shell, reveal, then a smaller walking aura.
 function flame(ctx, color, width, height, time, strength){
  if(height<1)return;
  ctx.save();
  ctx.globalAlpha=strength;
  const glow=ctx.createRadialGradient(0,-12,4,0,-12,height);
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
  ctx.save();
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
   const period=active.sparkPeriod;
   if(period&&t%period<200)bolt(ctx,t);
   if(active.id==='ultra-instinct'){
    for(let i=0;i<6;i++){
     const f=(t/1600+i/6)%1;ctx.globalAlpha=Math.sin(f*Math.PI)*.8;
     ctx.fillStyle='#edfbff';ctx.fillRect(Math.sin(i*2.1+f*3)*20,13-f*57,1.3,2);
    }
   }
  }
  ctx.restore();
 }
 function draw(ctx,base,frame,row,time){
  if(!active||!available().includes(active))return false;
  const auraOnly=active.id==='kaioken'&&getRace()!=='saiyan'&&getRace()!=='demon-mrozu';
  const image=auraOnly?undefined:sheet(active);
  if(pending&&active.frost&&(!image?.naturalWidth||!sheet(previous)?.naturalWidth))return false;
  if(pending&&image?.naturalWidth){entered=time;pending=false}
  const age=time-entered;
  if(active.ascension){
   drawAscension(ctx,base,frame,row,time,image);return true;
  }
  const duration=1600;
  const charge=!reduced.matches&&age<duration;
  const t=reduced.matches?0:time;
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
  const phase=Number.isFinite(entered)?age:time;
  if(active.lightning&&!reduced.matches&&phase%active.lightning<300)bolt(ctx,time);
  return true;
 }
 function bolt(ctx,time){
  ctx.save();
  const side=Math.floor(time/160)%2?1:-1;
  ctx.beginPath();ctx.moveTo(-14*side,-34);ctx.lineTo(-21*side,-22);ctx.lineTo(-16*side,-24);ctx.lineTo(-23*side,-9);
  ctx.moveTo(15*side,-13);ctx.lineTo(22*side,-4);ctx.lineTo(17*side,-5);ctx.lineTo(21*side,8);
  if(active.id==='ssj3'){ctx.moveTo(-20*side,-19);ctx.lineTo(-27*side,-16);ctx.lineTo(-24*side,-12)}
  ctx.strokeStyle=active.ascension?active.color:'#69adff';ctx.lineWidth=2.8;ctx.stroke();ctx.strokeStyle='#efffff';ctx.lineWidth=1;ctx.stroke();ctx.restore();
 }
 // Przemiany odblokowuje się technikami pasywnymi; gra podaje tu listę formId, które postać ma.
 let unlocked=new Set();
 function setUnlocked(id,ids){
  useCharacter(id);unlocked=new Set(ids);
  let saved;try{saved=localStorage.getItem(owner)}catch{}
  if(active&&(!unlocked.has(active.id)||!available().includes(active))){previous=active;active=undefined;}
  else if(!active&&unlocked.has(saved)){active=available().find(f=>f.id===saved);entered=-Infinity;pending=false;}
 }
 function toggle(id){
  if(!unlocked.has(id))return '';
  select(active?.id===id?'':id);return active?.id??'';
 }
 // set: serwer jest źródłem prawdy o włączonej przemianie (Kaioken); '' wyłącza.
 function set(id){if(!id||unlocked.has(id))select(id||'');}
 return {selector,panel,draw,active:()=>Boolean(active),activeId:()=>active?.id??'',setUnlocked,toggle,set};
}
