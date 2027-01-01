// Panel „Cząsteczki” w kreatorze: nazwa, grafika i szansa dropu z mobów każdej cząsteczki. Kto ją widzi i zbiera, wynika z wymagań technik.
const make=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function createParticlePanel(ctx){
 const {el}=ctx;let working=null,index=0,dirty=false,picking=false,chances={};
 const list=()=>working?.particles??[];
 const current=()=>list()[index];
 const touch=()=>{dirty=true;ctx.onDirty();render();};
 function load(){
  const d=ctx.def();working=d?structuredClone(d.data):null;
  index=Math.min(index,Math.max(0,list().length-1));chances={};dirty=false;picking=false;render();
 }
 function render(){
  const host=el('particleList');host.replaceChildren();
  list().forEach((p,i)=>{
   const b=make('button','','medal-item');b.type='button';b.setAttribute('aria-pressed',String(i===index));
   b.append(make('strong',p.name),make('small','drop '+String((Object.hasOwn(chances,p.id)?chances[p.id]:ctx.chance(p.id))).replace('.',',')+'%'));
   b.onclick=()=>{index=i;picking=false;render();};host.append(b);
  });
  const p=current(),box=el('particleEditor');
  box.hidden=!p;el('particleMissing').hidden=!!working;
  if(!p)return;
  const locked=ctx.locked();
  el('particleName').value=p.name;el('particleName').disabled=locked;
  el('particleVisible').checked=p.visible;el('particleVisible').disabled=locked;
  const unlock=el('particleUnlock');unlock.replaceChildren(new Option('— nie wymaga techniki —',''),...ctx.techniques().map(t=>new Option(t.name+' ['+t.id+']',t.id)));unlock.value=p.unlockedBy??'';unlock.disabled=locked;
  const chance=el('particleChance');if(document.activeElement!==chance)chance.value=(Object.hasOwn(chances,p.id)?chances[p.id]:ctx.chance(p.id));chance.disabled=locked;
  el('particleId').textContent='Identyfikator w tabelach łupów: particle:'+p.id;
  const thumb=el('particleThumb');const url=p.image?ctx.artUrl(p.image):null;thumb.hidden=!url;if(url)thumb.src=url;
  el('particlePick').disabled=locked;el('particleClear').disabled=locked||!p.image;
  renderArt();
  el('particleSave').disabled=locked||!dirty;el('particleDiscard').disabled=ctx.isBusy()||!dirty;
 }
 function renderArt(){
  const box=el('particleArt');box.hidden=!picking||!current();
  if(box.hidden)return;
  const grid=el('particleArtGrid'),query=el('particleArtSearch').value.trim().toLowerCase();grid.replaceChildren();
  for(const path of ctx.artList().filter(p=>typeof p==='string'&&p.toLowerCase().includes(query)&&ctx.artUrl(p)).slice(0,120)){
   const b=make('button');b.type='button';b.title=path.split('/').pop();
   const img=make('img');img.src=ctx.artUrl(path);img.alt='';img.loading='lazy';img.width=56;img.height=56;img.style.objectFit='contain';b.append(img);
   b.onclick=()=>{current().image=path;picking=false;touch();};grid.append(b);
  }
 }
 el('particleName').oninput=()=>{const p=current();if(p){p.name=el('particleName').value;dirty=true;ctx.onDirty();el('particleSave').disabled=ctx.locked()||!dirty;}};
 el('particleChance').oninput=()=>{const p=current();if(p){chances[p.id]=el('particleChance').valueAsNumber;dirty=true;ctx.onDirty();el('particleSave').disabled=ctx.locked();el('particleDiscard').disabled=false;}};
 el('particleVisible').onchange=()=>{const p=current();if(p){p.visible=el('particleVisible').checked;touch();}};
 el('particleUnlock').onchange=()=>{const p=current();if(p){if(el('particleUnlock').value)p.unlockedBy=el('particleUnlock').value;else delete p.unlockedBy;touch();}};
 el('particlePick').onclick=()=>{picking=true;renderArt();};
 el('particleClear').onclick=()=>{const p=current();if(p){delete p.image;touch();}};
 el('particleArtSearch').oninput=renderArt;
 el('particleArtClose').onclick=()=>{picking=false;renderArt();};
 el('particleDiscard').onclick=()=>{load();ctx.onDirty();};
 el('particleSave').onclick=()=>void ctx.run(async()=>{
  const d=ctx.def();if(!d||!working)return;
  for(const p of working.particles)if(!p.name.trim())throw Error('Każda cząsteczka musi mieć nazwę.');
  if(Object.values(chances).some(n=>!(n>=0&&n<=100)))throw Error('Szansa dropu to liczba od 0 do 100.');
  ctx.checkChances(chances);
  await ctx.save(d,working);await ctx.saveChances(chances);load();ctx.status('Zapisano cząsteczki w szkicu.');
 });
 return {load,controls:()=>{if(current())render();else el('particleEditor').hidden=true;},isDirty:()=>dirty};
}
