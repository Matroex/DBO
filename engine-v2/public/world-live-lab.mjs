import {openTowerDialog} from '/world-lab/tower-dialog.mjs';
import {createWorldApi} from '/world-lab/api.mjs';
import {createWorldSession} from '/world-lab/session.mjs';
import {createWorldUiAdapter} from '/world-lab/adapter.mjs';
const el=id=>document.getElementById(id);
let token=null,ui=null,authBusy=false;
const api=createWorldApi({getToken:()=>token});
async function request(path,body){
 const res=await fetch(path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
 const data=await res.json();if(!res.ok)throw Error(data.error??'request_failed');return data;
}
function error(e){el('error').textContent=e.message;}
function render(v){
 el('state').textContent=JSON.stringify(v?.state??null,null,2);
 for(const [id,enabled] of Object.entries({recover:v&&!v.busy,start:v?.canStart,tick:v?.canStop,stop:v?.canStop,claim:v?.canClaim}))el(id).disabled=!enabled;
 el('towerStart').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('connect').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('character').disabled=authBusy||!token||!!v?.busy;
 el('logout').disabled=authBusy||!token||!!v?.busy;
 for(const input of el('login').elements)input.disabled=authBusy||!!token;
}
function disconnect(){ui?.dispose();ui=null;render(null);}
el('login').addEventListener('submit',async e=>{
 e.preventDefault();if(authBusy||token)return;
 const login=el('user').value,password=el('password').value;el('password').value='';
 authBusy=true;render(null);el('error').textContent='';
 try{
 token=(await request('/api/v1/auth/login',{login,password})).token;
 const characters=await request('/api/v1/characters');
 el('character').replaceChildren(...characters.map(c=>new Option(c.name,c.id)));
 }catch(e){token=null;error(e);}finally{authBusy=false;render(null);}
});
el('connect').addEventListener('click',()=>{
 if(authBusy||!token||!el('character').value||ui?.view().busy)return;
 disconnect();ui=createWorldUiAdapter(createWorldSession(api,el('character').value),{render,onError:error});void ui.recover();
});
el('character').addEventListener('change',disconnect);
el('logout').addEventListener('click',async()=>{
 if(authBusy||!token||ui?.view().busy)return;
 authBusy=true;disconnect();
 try{await request('/api/v1/auth/logout',{});}catch(e){error(e);}
 finally{token=null;el('character').replaceChildren();authBusy=false;render(null);}
});
const actions={recover:()=>ui?.recover(),start:()=>ui?.start(el('encounter').value.trim()),tick:()=>ui?.tick(),stop:()=>ui?.stop(),claim:()=>ui?.claim([])};
for(const [id,action] of Object.entries(actions))el(id).addEventListener('click',()=>{el('error').textContent='';void action();});
render(null);

el('towerStart').onclick=async()=>{
 if(!token||authBusy||ui?.view().busy)return;
 const questId=el('towerQuest').value.trim(),expectedStep=el('towerStep').valueAsNumber;
 if(!questId||!Number.isInteger(expectedStep)||expectedStep<0||expectedStep>499){error(Error('Podaj prawidłową misję i etap.'));return;}
 el('error').textContent='';
 try{await openTowerDialog(api,{characterId:el('character').value,questId,expectedStep,onClear:()=>{el('error').textContent='Wspinaczka zaliczona przez serwer.';}});}catch(e){error(e);}
};
