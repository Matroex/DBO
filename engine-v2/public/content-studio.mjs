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
function controls(){
 el('workspace').hidden=!revision;el('logout').hidden=!token;el('login').hidden=!!token;
 for(const n of el('login').elements)n.disabled=busy;
 for(const id of ['draft','resume','resumeId','search','quests','steps','logout'])el(id).disabled=busy;
 el('draft').disabled=busy||editable();el('save').disabled=busy||!editable()||!dirty||rawDirty;
 for(const id of ['name','mapId','dialog','button','stepMap','requirement','target','count','raw','applyRaw'])el(id).disabled=busy||!editable()||!working;
 el('applyRaw').disabled=busy||!editable()||!rawDirty;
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
 el('raw').value=JSON.stringify(s,null,2);rawDirty=false;controls();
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
 const target=['name','mapId'].includes(id)?working:working.steps[index];target[key]=id==='count'?Number(el(id).value):el(id).value;dirty=true;el('raw').value=JSON.stringify(working.steps[index],null,2);controls();
};
el('raw').oninput=()=>{rawDirty=true;controls();};
el('applyRaw').onclick=()=>{try{const s=JSON.parse(el('raw').value);if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Nieprawidłowy etap');working.steps[index]=s;dirty=true;render();}catch(e){status(e.message);}};
el('save').onclick=()=>void run(async()=>{const d=definitions.find(d=>d.kind==='quest'&&d.id===selected);const result=await request(root+'/edit',{revisionId:revision.id,kind:'quest',id:selected,expectedData:d.data,data:working});d.data=result.definition.data;working=structuredClone(d.data);dirty=false;render();status('Zapisano szkic misji.');});
window.addEventListener('beforeunload',e=>{if(dirty||rawDirty){e.preventDefault();e.returnValue='';}});
controls();
