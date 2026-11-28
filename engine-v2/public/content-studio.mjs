const el=id=>document.getElementById(id),root='/api/v1/gm/content-studio';
const requirements=['none','story','level','kill','boss','item','upgrade','quest','climb','quest-victory','spirit-point','white-belt'];
el('requirement').replaceChildren(...requirements.map(v=>new Option(v,v)));
let token=null,revision=null,definitions=[],selected=null,working=null,index=0,busy=false,dirty=false,rawDirty=false;
const status=s=>el('status').textContent=s;
async function request(path,payload){
 const response=await fetch(path,{method:payload===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)}),cache:'no-store'});
 const data=await response.json();if(!response.ok)throw Error(data.error??'request_failed');return data;
}
const editable=()=>revision?.status==='draft';
const mutable=()=>editable()&&working&&!busy&&!rawDirty;
const blankStep=mapId=>({mapId,dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards:[]});
const rewardTypes=['none','item','stat-all','stat-defense','exp','gold','premium','technique-damage-pct','missing-exp-pct','max-hp','attack-speed-pct','dragon-coins','stat-ki','technique-unlock'];
function changed(){dirty=true;el('raw').value=JSON.stringify(working.steps[index],null,2);controls();}
function field(parent,label,value,change,{numeric=false,choices=null}={}){
 const wrap=document.createElement('label');wrap.textContent=label;
 const input=document.createElement(choices?'select':'input');
 if(choices)input.replaceChildren(...choices.map(x=>new Option(x,x)));
 else if(numeric){input.type='number';input.step='any';}
 input.value=value??'';input.disabled=!mutable();
 input.oninput=()=>{if(mutable())change(numeric?Number(input.value):input.value);};
 wrap.append(input);parent.append(wrap);
}
function renderSpecial(){
 const s=working.steps[index],e=el('enemyFields'),r=el('rewardFields');e.replaceChildren();r.replaceChildren();
 if(s.requirement==='story'||s.enemy){
  if(!s.enemy){const b=document.createElement('button');b.textContent='Dodaj przeciwnika';b.onclick=()=>{if(mutable()){s.enemy={name:'Nowy przeciwnik',race:'Człowiek',level:1,strength:0,speed:0,endurance:0,intelligence:0,ki:0,attack:0,defense:0,hp:1,maxKi:0};changed();renderSpecial();}};e.append(b);}
  else for(const [k,label] of Object.entries({name:'Nazwa',race:'Rasa',level:'Poziom',strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',attack:'Atak',defense:'Obrona',hp:'HP',maxKi:'Maks. KI'}))field(e,label,s.enemy[k],v=>{s.enemy[k]=v;changed();},{numeric:!['name','race'].includes(k)});
 }
 const rows=Array.isArray(s.rewards)?s.rewards:s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];
 const promote=()=>{if(!Array.isArray(s.rewards)){s.rewards=rows;delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;}};
 rows.forEach((reward,i)=>{
  const line=document.createElement('div');line.className='fields';
  field(line,'Typ',reward.type,v=>{promote();reward.type=v;changed();renderSpecial();},{choices:rewardTypes});
  field(line,'Przedmiot / technika',reward.item,v=>{promote();reward.item=v;changed();});
  field(line,'Ilość / wartość',reward.amount,v=>{promote();reward.amount=v;changed();},{numeric:true});
  if(reward.type==='item')field(line,'Ulepszenie',reward.enhancement??0,v=>{promote();reward.enhancement=v;changed();},{numeric:true});
  const remove=document.createElement('button');remove.textContent='Usuń nagrodę';remove.onclick=()=>{if(mutable()){promote();s.rewards.splice(i,1);changed();renderSpecial();}};line.append(remove);r.append(line);
 });
}
function lockedStructure(){return definitions.some(d=>d.kind==='quest'&&d.data.steps?.some(s=>s.requirement==='quest-victory'&&s.requiredQuestId===selected))||definitions.some(d=>d.kind==='quest'&&d.data.legacyPrerequisite?.kind===selected&&d.data.legacyPrerequisite.stage!==undefined);}

function controls(){
 el('workspace').hidden=!revision;el('logout').hidden=!token;el('login').hidden=!!token;
 for(const n of el('login').elements)n.disabled=busy;
 for(const id of ['draft','resume','resumeId','search','quests','steps','logout'])el(id).disabled=busy;
 el('draft').disabled=busy||editable();el('save').disabled=busy||!editable()||!dirty||rawDirty;
 for(const id of ['name','mapId','dialog','button','stepMap','requirement','target','count','raw','applyRaw'])el(id).disabled=busy||!editable()||!working;
 el('applyRaw').disabled=busy||!editable()||!rawDirty;
 for(const id of ['newId','newName','newMap','createQuest'])el(id).disabled=busy||!editable()||dirty||rawDirty;
 for(const id of ['addStep','removeStep','addReward'])el(id).disabled=!mutable();
 el('addStep').disabled=!mutable()||working.steps.length>=500||lockedStructure();
 el('removeStep').disabled=!mutable()||working.steps.length<=1||lockedStructure();
 for(const id of ['name','mapId','dialog','button','stepMap','requirement','target','count'])el(id).disabled=!mutable();
 for(const n of document.querySelectorAll('#enemyFields input,#enemyFields button,#rewardFields input,#rewardFields select,#rewardFields button'))n.disabled=!mutable();
 el('revision').textContent=revision?'Wersja '+revision.revision+' · '+(editable()?'szkic':'tylko odczyt')+' · '+revision.id+(dirty?' · niezapisane zmiany':''):'';
}
function list(){
 const q=el('search').value.toLowerCase();el('quests').replaceChildren(...definitions.filter(d=>d.kind==='quest'&&(d.id===selected||(d.data.name+' '+d.id).toLowerCase().includes(q))).map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
 el('quests').value=selected??'';
}
function render(){
 if(!working)return;
 el('title').textContent=working.name+' ['+working.id+']';el('name').value=working.name;el('mapId').value=working.mapId;
 el('steps').replaceChildren(...working.steps.map((s,i)=>new Option((i+1)+'. '+s.button,String(i))));el('steps').value=String(index);
 const s=working.steps[index];el('stepTitle').textContent='Etap '+(index+1);
 for(const [id,key] of Object.entries({dialog:'dialog',button:'button',stepMap:'mapId',requirement:'requirement',target:'target',count:'count'}))el(id).value=s[key]??'';
 el('raw').value=JSON.stringify(s,null,2);rawDirty=false;renderSpecial();controls();
}
function select(id){const d=definitions.find(d=>d.kind==='quest'&&d.id===id);selected=d?.id??null;working=d?structuredClone(d.data):null;index=0;dirty=false;rawDirty=false;list();render();controls();}
function load(data,isDraft=false){revision={...data.revision,status:data.revision.status??(isDraft?'draft':'published')};definitions=data.definitions;select(definitions.find(d=>d.kind==='quest')?.id);}
async function run(fn){if(busy)return;busy=true;controls();try{await fn();}catch(e){status('Błąd: '+e.message);}finally{busy=false;controls();}}
const discard=()=>!(dirty||rawDirty)||confirm('Odrzucić niezapisane zmiany?');
el('login').addEventListener('submit',e=>{e.preventDefault();void run(async()=>{try{const password=el('password').value;el('password').value='';token=(await request('/api/v1/auth/login',{login:el('username').value,password})).token;load(await request(root));status('Zalogowano.');}catch(e){if(token)try{await request('/api/v1/auth/logout',{});}catch{}token=null;revision=null;throw e;}});});
el('logout').onclick=()=>{if(discard())void run(async()=>{try{await request('/api/v1/auth/logout',{});}finally{token=null;revision=null;definitions=[];working=null;dirty=false;rawDirty=false;el('raw').value='';}});};
el('draft').onclick=()=>void run(async()=>{load(await request(root+'/draft',{expectedPublishedId:revision.id}),true);status('Utworzono szkic.');});
el('resume').onclick=()=>{if(discard())void run(async()=>{load(await request(root+'/revision/'+encodeURIComponent(el('resumeId').value.trim())));status('Otwarto wersję.');});};
el('search').oninput=list;
el('quests').onchange=()=>{if(discard())select(el('quests').value);else el('quests').value=selected;};
el('steps').onchange=()=>{if(rawDirty&&!confirm('Odrzucić niezastosowany JSON?')){el('steps').value=String(index);return;}index=Number(el('steps').value);render();};
for(const [id,key] of Object.entries({name:'name',mapId:'mapId',dialog:'dialog',button:'button',stepMap:'mapId',requirement:'requirement',target:'target',count:'count'}))el(id).oninput=()=>{
 if(!editable()||!working)return;
 if(rawDirty){status('Najpierw zastosuj lub odrzuć JSON etapu.');return;}
 const target=['name','mapId'].includes(id)?working:working.steps[index];target[key]=id==='count'?Number(el(id).value):el(id).value;changed();if(id==='requirement')renderSpecial();
};
el('raw').oninput=()=>{rawDirty=true;controls();};
el('applyRaw').onclick=()=>{try{const s=JSON.parse(el('raw').value);if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Nieprawidłowy etap');working.steps[index]=s;dirty=true;render();}catch(e){status(e.message);}};
el('save').onclick=()=>void run(async()=>{const d=definitions.find(d=>d.kind==='quest'&&d.id===selected);const result=await request(root+'/edit',{revisionId:revision.id,kind:'quest',id:selected,expectedData:d.data,data:working});d.data=result.definition.data;working=structuredClone(d.data);dirty=false;render();status('Zapisano szkic misji.');});
el('createQuest').onclick=()=>void run(async()=>{
 const id=el('newId').value.trim(),name=el('newName').value.trim(),mapId=el('newMap').value.trim();
 if(!id||!name||!mapId)throw Error('Uzupełnij ID, nazwę i mapę.');
 const data={id,name,mapId,steps:[blankStep(mapId)]};
 const result=await request(root+'/create',{revisionId:revision.id,kind:'quest',id,data});
 definitions.push(result.definition);select(id);for(const k of ['newId','newName','newMap'])el(k).value='';status('Dodano misję do szkicu.');
});
el('addStep').onclick=()=>{if(mutable()&&!lockedStructure()&&working.steps.length<500){working.steps.push(blankStep(working.mapId));index=working.steps.length-1;dirty=true;render();}};
el('removeStep').onclick=()=>{if(mutable()&&!lockedStructure()&&working.steps.length>1&&confirm('Usunąć ten etap?')){working.steps.splice(index,1);index=Math.min(index,working.steps.length-1);dirty=true;render();}};
el('addReward').onclick=()=>{if(!mutable())return;const s=working.steps[index];if(!Array.isArray(s.rewards)){s.rewards=s.rewardType&&s.rewardType!=='none'?[{type:s.rewardType,item:s.rewardItem,amount:s.rewardAmount}]:[];delete s.rewardType;delete s.rewardItem;delete s.rewardAmount;}if(s.rewards.length>=100)return;s.rewards.push({type:'none',amount:0});changed();renderSpecial();};
window.addEventListener('beforeunload',e=>{if(dirty||rawDirty){e.preventDefault();e.returnValue='';}});
controls();
