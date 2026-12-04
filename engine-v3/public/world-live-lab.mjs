import {displayNumber} from './display-number.mjs';
import {confirmClick} from '/confirm-click.mjs';
import {MapPickupSession} from '/world-lab/map-pickup-session.mjs';
import {openTowerDialog} from '/world-lab/tower-dialog.mjs';
import {createWorldApi} from '/world-lab/api.mjs';
import {createWorldSession} from '/world-lab/session.mjs';
import {createWorldUiAdapter} from '/world-lab/adapter.mjs';
const el=id=>document.getElementById(id);
let token=null,ui=null,authBusy=false,pickupSession=null;
const api=createWorldApi({getToken:()=>token});
async function request(path,body){
 const res=await fetch(path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store'});
 const data=await res.json();if(!res.ok)throw Error(data.error??'request_failed');return data;
}
function error(e){el('error').textContent=e.message;}
function render(v){
 el('state').textContent=JSON.stringify(v?.state??null,null,2);
 for(const [id,enabled] of Object.entries({recover:v&&!v.busy,start:v?.canStart,tick:v?.canStop,stop:v?.canStop,claim:v?.canClaim}))el(id).disabled=!enabled;
 renderPickups();
 el('layoutOpen').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('upgradeLoad').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('towerStart').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('connect').disabled=authBusy||!token||!el('character').value||!!v?.busy;
 el('character').disabled=authBusy||!token||!!v?.busy;
 el('logout').disabled=authBusy||!token||!!v?.busy;
 for(const input of el('login').elements)input.disabled=authBusy||!!token;
}
function disconnect(){pickupSession?.dispose();pickupSession=null;ui?.dispose();ui=null;render(null);}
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
 disconnect();ui=createWorldUiAdapter(createWorldSession(api,el('character').value),{render,onError:error});void ui.recover();void refreshPickups();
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

function renderPickups(){
 const p=pickupSession?.position,items=pickupSession?.pickups??[],nearest=pickupSession?.nearest(),busy=authBusy||!!pickupSession?.busy||!!ui?.view().busy;
 el('pickupRefresh').disabled=busy||!token||!el('character').value;
 el('pickupCollect').disabled=busy||!nearest;
 el('pickupHint').textContent=nearest?'Naciśnij E, aby podnieść: '+nearest.name+' ×'+nearest.amount:p?'Mapa: '+p.mapId+' — brak przedmiotów w zasięgu.':'Odśwież pozycję postaci.';
 el('pickupList').replaceChildren(...items.map(item=>{const li=document.createElement('li');li.textContent=item.name+' ×'+item.amount+' ('+displayNumber(item.x)+' / '+displayNumber(item.y)+')';return li;}));
 const canvas=el('pickupWorld'),ctx=canvas.getContext('2d'),cx=canvas.width/2,cy=canvas.height/2;
 ctx.fillStyle='#203746';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(!p)return;
 ctx.strokeStyle='#557584';ctx.beginPath();ctx.arc(cx,cy,42,0,Math.PI*2);ctx.stroke();
 for(const item of items){const x=cx+item.x-p.x,y=cy+item.y-p.y;ctx.fillStyle=item.id===nearest?.id?'#ffc45c':'#b9c8d2';ctx.fillRect(x-4,y-4,8,8);}
 ctx.fillStyle='#70dbba';ctx.beginPath();ctx.arc(cx,cy,6,0,Math.PI*2);ctx.fill();
}
async function refreshPickups(){
 if(!token||authBusy||ui?.view().busy)return;
 const id=el('character').value;if(!id)return;
 if(!pickupSession||pickupSession.characterId!==id){pickupSession?.dispose();pickupSession=new MapPickupSession(api,id);}
 const s=pickupSession;
 try{const pending=s.refresh();renderPickups();await pending;}catch(e){if(pickupSession===s)error(e);}finally{renderPickups();}
}
async function collectPickup(){
 const s=pickupSession;if(!s||authBusy||ui?.view().busy||s.busy)return;
 try{await s.refresh();if(pickupSession!==s)return;const pending=s.collect();renderPickups();const result=await pending;if(result&&pickupSession===s)el('error').textContent='Podniesiono: '+result.itemId+' ×'+result.amount;}catch(e){if(pickupSession===s)error(e);}finally{renderPickups();}
}
el('pickupRefresh').onclick=()=>void refreshPickups();
el('pickupCollect').onclick=()=>void collectPickup();
document.addEventListener('keydown',e=>{
 if(e.key.toLowerCase()!=='e'||e.repeat||e.shiftKey||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,select,[contenteditable]')||el('pickupCollect').disabled)return;
 e.preventDefault();void collectPickup();
});

el('upgradeLoad').onclick=async()=>{
 if(!token||authBusy||ui?.view().busy)return;
 const characterId=el('character').value,questId=el('upgradeQuest').value.trim(),step=el('upgradeStep').valueAsNumber;
 if(!questId||!Number.isInteger(step)||step<0||step>499){error(Error('Podaj misję i etap.'));return;}
 const dialog=document.createElement('dialog');
 dialog.innerHTML='<h2>Wybierz przedmiot do ulepszenia</h2><p>Nagroda fabularna — bez dodatkowych kosztów.</p><select aria-label="Wyposażenie"></select><p data-preview></p><p role="status"></p><button data-claim disabled>Ulepsz</button><button data-close>Zamknij</button>';
 document.body.append(dialog);
 const select=dialog.querySelector('select'),preview=dialog.querySelector('[data-preview]'),status=dialog.querySelector('[role=status]'),claim=dialog.querySelector('[data-claim]'),close=dialog.querySelector('[data-close]');
 let items=[],busy=false,done=false;
 const render=()=>{const item=items.find(i=>i.id===select.value);preview.textContent=item?item.name+' +'+item.from+' → +'+item.to:'Brak dostępnego wyposażenia.';claim.disabled=busy||done||!item;select.disabled=busy||done;close.disabled=busy;};
 const dismiss=()=>{if(!busy)dialog.remove();};
 close.onclick=dismiss;dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});select.onchange=render;
 dialog.showModal();busy=true;render();
 try{({items}=await api.upgradeCandidates(characterId,questId,step));select.replaceChildren(...items.map(i=>new Option(i.name+' +'+i.from+' → +'+i.to+' · '+i.qualityId+' · slot '+(i.bagSlot+1),i.id)));}
 catch(e){status.textContent=e.message;}finally{busy=false;render();}
 claim.onclick=async()=>{
  const item=items.find(i=>i.id===select.value);if(!item||busy||done)return;
  busy=true;render();status.textContent='';
  try{await api.questClaim(characterId,questId,step,item.id);done=true;status.textContent='Ulepszenie i zakończenie etapu potwierdzone przez serwer.';}
  catch(e){done=true;status.textContent='Nie potwierdzono odbioru: '+e.message+'. Zamknij i odśwież stan misji.';}
  finally{busy=false;render();}
 };
};

el('layoutOpen').onclick=async()=>{
 if(!token||authBusy||ui?.view().busy)return;
 const characterId=el('character').value,mode=el('layoutMode').value;
 const dialog=document.createElement('dialog');
 dialog.style.cssText='max-width:min(780px,92vw);max-height:85vh;overflow:auto;background:#242c38;color:#e6edf5';
 dialog.innerHTML='<h2>Konfiguracja 21 rund</h2><h3>Odblokowane techniki</h3><ul data-techniques></ul><div data-rounds style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:6px"></div><p role="status"></p><button data-reset disabled>Ataki zwykłe</button><button data-save disabled>Zapisz</button><button data-close>Zamknij</button>';
 document.body.append(dialog);
 const rounds=dialog.querySelector('[data-rounds]'),status=dialog.querySelector('[role=status]'),save=dialog.querySelector('[data-save]'),reset=dialog.querySelector('[data-reset]'),close=dialog.querySelector('[data-close]');
 let busy=true,dirty=false,loaded=false,selects=[];
 const render=()=>{save.disabled=busy||!loaded||!dirty;reset.disabled=busy||!loaded;close.disabled=busy;for(const s of selects)s.disabled=busy;};
 const dismiss=()=>{if(!busy&&(!dirty||confirmClick('Odrzucić niezapisane zmiany?')))dialog.remove();};
 close.onclick=dismiss;dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
 dialog.showModal();render();
 try{
  const data=await api.combatLayout(characterId,mode);
  if(data.moves.length!==21)throw Error('invalid_combat_layout');
  const names={ogluszenie:'Ogłuszenie',bron:'Broń się',uderzenie:'Uderzenie KI',krwawe:'Krwawe uderzenie'};
  const choices=[['','Atak zwykły'],...data.techniques.map(t=>['tech:'+t.id,t.name]),...data.skills.map(s=>['skill:'+s.id,(names[s.id]??s.id)+' (poz. '+s.rank+')'])];
  for(const t of data.techniques){const li=document.createElement('li');li.textContent=t.name+' · KI: '+displayNumber(t.cost)+' · obrażenia bazowe: '+displayNumber(t.baseDamage)+' · odnowienie: '+displayNumber(t.cooldownMs/1000)+' s';dialog.querySelector('[data-techniques]').append(li);}
  for(let i=0;i<21;i++){const label=document.createElement('label'),select=document.createElement('select');label.textContent='Runda '+(i+1);select.replaceChildren(...choices.map(([v,n])=>new Option(n,v)));
   if(data.moves[i]&&!choices.some(([v])=>v===data.moves[i]))select.add(new Option('Niedostępna akcja: '+data.moves[i],data.moves[i]));
   select.value=data.moves[i]??'';select.onchange=()=>{dirty=true;render();};label.append(select);rounds.append(label);selects.push(select);
  }
  loaded=true;
 }catch(e){status.textContent=e.message;}finally{busy=false;render();}
 reset.onclick=()=>{for(const s of selects)s.value='';dirty=true;render();};
 save.onclick=async()=>{
  if(busy||!dirty||!loaded)return;busy=true;render();
  try{const data=await api.saveCombatLayout(characterId,mode,selects.map(s=>s.value||null));for(let i=0;i<21;i++)selects[i].value=data.moves[i]??'';dirty=false;status.textContent='Zapisano układ walki.';}
  catch(e){status.textContent=e.message;}finally{busy=false;render();}
 };
};
