// Panel „Medale” w kreatorze: 20 medali, każdy z licznikiem, bonusem i 5 stopniami (wymaganie, wartość bonusu, grafika).
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function missingForActive(m,info){
 const missing=[];
 if(!m.metric)missing.push('co jest liczone');
 if(!m.bonus)missing.push('rodzaj bonusu');
 let last=0,ok=true;for(const t of m.tiers){if(!(t.required>last))ok=false;last=Math.max(last,t.required);}
 if(!ok)missing.push('wymagania stopni (rosnące, większe od zera)');
 return missing;
}
export function createMedalPanel(ctx){
 const {el}=ctx;let info={metrics:{},bonuses:{},tiers:[]},working=null,index=0,dirty=false,artTier=null;
 const medals=()=>working?.medals??[];
 const current=()=>medals()[index];
 const touch=()=>{dirty=true;ctx.onDirty();render();};
 function load(newInfo){
  if(newInfo)info=newInfo;
  const d=ctx.def();working=d?structuredClone(d.data):null;
  index=Math.min(index,Math.max(0,medals().length-1));dirty=false;artTier=null;render();
 }
 function renderList(){
  const host=el('medalList');host.replaceChildren();
  medals().forEach((m,i)=>{
   const b=make('button','','medal-item');b.type='button';b.setAttribute('aria-pressed',String(i===index));
   const done=!missingForActive(m,info).length;
   b.append(make('strong',m.name),make('small',done?'✓ gotowy':'do ustawienia'));b.classList.toggle('todo',!done);
   b.onclick=()=>{index=i;artTier=null;render();};host.append(b);
  });
 }
 function renderEditor(){
  const m=current(),box=el('medalEditor');
  box.hidden=!m;el('medalMissing').hidden=!!working;
  if(!m)return;
  const locked=ctx.locked();
  el('medalName').value=m.name;el('medalName').disabled=locked;
  const metric=el('medalMetric'),bonus=el('medalBonus');
  metric.replaceChildren(new Option('— jeszcze nie ustawiono —',''),...Object.entries(info.metrics).map(([id,x])=>new Option(x.label,id)));metric.value=m.metric??'';metric.disabled=locked;
  bonus.replaceChildren(new Option('— jeszcze nie ustawiono —',''),...Object.entries(info.bonuses).map(([id,x])=>new Option(x.label.replace(/^% /,'% '),id)));bonus.value=m.bonus??'';bonus.disabled=locked;
  const unit=info.bonuses[m.bonus]?.unit==='%'?'%':'zł';
  const rows=el('medalTiers');rows.replaceChildren();
  m.tiers.forEach((t,i)=>{
   const tr=make('tr'),name=make('td',info.tiers[i]??'Stopień '+(i+1));
   const req=make('input');req.type='number';req.min='0';req.step='1';req.value=String(t.required||'');req.disabled=locked;req.setAttribute('aria-label','Wymagana liczba, '+name.textContent);
   req.oninput=()=>{t.required=Math.max(0,Math.trunc(Number(req.value)||0));dirty=true;ctx.onDirty();el('medalSave').disabled=ctx.locked();renderState();renderList();};
   const val=make('input');val.type='number';val.min='0';val.step='any';val.value=String(t.value||'');val.disabled=locked;val.setAttribute('aria-label','Bonus, '+name.textContent);
   val.oninput=()=>{t.value=Math.max(0,Number(val.value)||0);dirty=true;ctx.onDirty();el('medalSave').disabled=ctx.locked();renderState();};
   const art=make('td'),img=make('img');img.alt='';img.width=44;img.height=44;img.style.objectFit='contain';
   const url=t.image?ctx.artUrl(t.image):null;if(url){img.src=url;art.append(img);}
   const pick=make('button','Wybierz grafikę');pick.type='button';pick.disabled=locked;pick.onclick=()=>{artTier=i;renderArt();};
   const clear=make('button','Usuń');clear.type='button';clear.disabled=locked||!t.image;clear.onclick=()=>{delete t.image;touch();};
   art.append(pick,clear);
   const reqTd=make('td'),valTd=make('td');reqTd.append(req);valTd.append(val,make('span',' '+unit));
   tr.append(name,reqTd,valTd,art);rows.append(tr);
  });
  const hint=info.metrics[m.metric]?.divisor===60?'Wymaganie podajesz w godzinach.':'';
  el('medalRequireHint').textContent=hint;
  renderState();renderArt();
  el('medalSave').disabled=locked||!dirty;el('medalDiscard').disabled=ctx.isBusy()||!dirty;
 }
 function renderState(){
  const m=current();if(!m)return;
  const missing=missingForActive(m,info);
  el('medalState').textContent=missing.length?'Medal jeszcze nie działa. Brakuje: '+missing.join(', ')+'.':'Medal działa: gracze zdobywają go automatycznie, a stopień rośnie wraz z licznikiem. Zmiany obowiązują po publikacji.';
 }
 function renderArt(){
  const box=el('medalArt');box.hidden=artTier===null||!current();
  if(box.hidden)return;
  el('medalArtTitle').textContent='Grafika stopnia: '+(info.tiers[artTier]??artTier+1);
  const grid=el('medalArtGrid'),query=el('medalArtSearch').value.trim().toLowerCase();grid.replaceChildren();
  for(const path of ctx.artList().filter(p=>typeof p==='string'&&p.toLowerCase().includes(query)&&ctx.artUrl(p)).slice(0,120)){
   const b=make('button');b.type='button';b.title=path.split('/').pop();
   const img=make('img');img.src=ctx.artUrl(path);img.alt='';img.loading='lazy';img.width=56;img.height=56;img.style.objectFit='contain';b.append(img);
   b.onclick=()=>{current().tiers[artTier].image=path;artTier=null;touch();};grid.append(b);
  }
 }
 function render(){renderList();renderEditor();}
 el('medalName').oninput=()=>{const m=current();if(m){m.name=el('medalName').value;dirty=true;ctx.onDirty();renderList();el('medalSave').disabled=ctx.locked()||!dirty;}};
 el('medalMetric').onchange=()=>{const m=current();if(m){m.metric=el('medalMetric').value||null;touch();}};
 el('medalBonus').onchange=()=>{const m=current();if(m){m.bonus=el('medalBonus').value||null;touch();}};
 el('medalArtSearch').oninput=renderArt;
 el('medalArtClose').onclick=()=>{artTier=null;renderArt();};
 el('medalArtUpload').onclick=()=>void ctx.run(async()=>{
  const file=el('medalArtFile').files[0];if(!file||artTier===null||!current())return;
  const path=await ctx.upload(file);current().tiers[artTier].image=path;artTier=null;touch();
 });
 el('medalDiscard').onclick=()=>{load();ctx.onDirty();};
 el('medalSave').onclick=()=>void ctx.run(async()=>{
  const d=ctx.def();if(!d||!working)return;
  for(const m of working.medals)if(!m.name.trim())throw Error('Każdy medal musi mieć nazwę.');
  await ctx.save(d,working);load();ctx.status('Zapisano medale w szkicu.');
 });
 return {load,controls:()=>{if(current())renderEditor();else el('medalEditor').hidden=true;el('medalSave').disabled=ctx.locked()||!dirty;el('medalDiscard').disabled=ctx.isBusy()||!dirty;},isDirty:()=>dirty};
}
