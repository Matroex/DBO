// Aktywności → Wieża Mocy (task [38]), układ z makiety docs/design/wieza-mocy.webp. Wszystko liczy serwer.
// Góra i wieża to zaślepka; docelową grafikę dostarczy osobne zadanie.
import {artSource} from '/legacy-ui.mjs';
import {displayNumber} from '/display-number.mjs';

const errors={activity_busy:'Najpierw zakończ inne zajęcie (trening, lot, rozwój duchowy).',world_battle_busy:'Trwa inna walka.',world_loot_pending:'Najpierw odbierz łup z poprzedniej walki.',
 fishing_active:'Trwa łowienie. Zakończ je, żeby się wspinać.',tower_running:'Najpierw przerwij wspinaczkę.',tower_nothing_to_reset:'Jesteś już na samym dole.',not_enough_zeni:'Masz za mało Zeni.',
 tower_no_rewards:'Nie ma nagród do odebrania.',tower_reward_invalid:'Jedna z nagród jest źle ustawiona. Zgłoś to twórcy gry.',inventory_full:'Brak miejsca w plecaku. Sprzedaj część łupu albo zrób miejsce.',
 item_not_sellable:'Tego przedmiotu nie można sprzedać.',tower_loot_changed:'Lista łupu się zmieniła. Zaznacz jeszcze raz.',battle_conflict:'Nie udało się odebrać łupu. Sprawdź miejsce w plecaku.'};
const stats=[['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość'],['intelligence','Inteligencja'],['ki','KI']];
const el=(tag,className,...children)=>{const n=document.createElement(tag);if(className)n.className=className;n.append(...children.filter(x=>x!==null&&x!==undefined&&x!==false));return n;};
// Globalny render() gry włącza przyciski na nowo; data-pending='1' zostawia je wyłączone.
const lock=(b,off)=>{b.disabled=off;b.dataset.pending=off?'1':'';};
const button=(text,onclick,disabled=false)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;lock(b,disabled);return b;};
const image=(path,alt='',size=18)=>Object.assign(new Image(size,size),{src:path,alt});
const meter=(label,value,max,kind)=>{const bar=el('progress',kind);bar.max=Math.max(1,max);bar.value=Math.max(0,value);bar.setAttribute('aria-label',label);
 return el('div','ptower-meter',el('span','',label+': '+displayNumber(value)+' / '+displayNumber(max)),bar);};

export function initPowerTower({host,api,characterId,drawHero,prepare,onChange}){
 const title=el('h2','ptower-title','Wieża Mocy');
 const hero=el('canvas','ptower-hero');hero.width=56;hero.height=64;hero.setAttribute('aria-hidden','true');
 const tower=el('div','ptower-tower'),mountain=el('div','ptower-mountain'),flag=el('span','ptower-flag');
 const scene=el('div','ptower-scene',mountain,tower,flag,hero);scene.setAttribute('role','img');
 const controls=el('div','ptower-controls'),fight=el('div','ptower-fight'),left=el('div','ptower-left',scene,controls,fight);
 const info=el('div','ptower-info'),loot=el('div','ptower-loot');
 const status=el('p','ptower-status');status.setAttribute('role','status');
 const dialog=el('dialog','ptower-dialog');dialog.setAttribute('aria-label','Bonusy za piętra');
 host.append(title,status,el('div','ptower-grid',left,info,loot),dialog);

 let data=null,character=null,pending=false,timer=null,selected=new Set(),lootKey='',enemyIds=new Set(),lastPoll=0;
 const running=()=>data?.battle?.status==='running';
 const fail=e=>{status.textContent=errors[e.message]??'Nie udało się połączyć z serwerem.';};

 async function act(work){
  if(pending)return;
  pending=true;status.textContent='';render();
  const mine=character;
  try{const next=await work(mine);if(mine===character){if(next?.tower)accept(next.tower);else accept((await api.powerTower(mine)).tower);}onChange();}
  catch(e){fail(e);try{accept((await api.powerTower(mine)).tower);}catch{}}
  finally{pending=false;render();}
 }
 function accept(next){
  // Strażnik, który zniknął z pola walki, spada z wieży.
  const now=new Set((next.battle?.status==='running'?next.battle.enemies:[]).filter(e=>e.hp>0).map(e=>e.id));
  if(data&&next.floor>=data.floor)for(const id of [...enemyIds].filter(id=>!now.has(id)).slice(0,3))drop(id.endsWith(':0'));
  if(data&&next.floor<data.floor){hero.classList.add('falling');setTimeout(()=>hero.classList.remove('falling'),1400);}
  enemyIds=now;data=next;
 }
 function drop(first){
  const guard=el('span','ptower-guard');guard.style.bottom=hero.style.bottom;guard.style.left=first?'62%':'38%';
  scene.append(guard);setTimeout(()=>guard.remove(),1200);
 }
 // Piętra nie mają końca: wysokość zbliża się do szczytu, połowa sceny to setne piętro.
 function place(){
  const t=data.battle?.status==='running'?data.battle.tower:null;
  const height=data.floor+(t?t.group/(t.groups+1):0),share=height/(height+100);
  hero.style.bottom=(2+share*84)+'%';hero.style.left=share<.5?(30+share*40)+'%':'50%';
  scene.setAttribute('aria-label','Twoja postać na wysokości '+data.floor+' piętra');
 }
 function paintHero(time){
  const ctx=hero.getContext('2d');ctx.clearRect(0,0,56,64);ctx.imageSmoothingEnabled=false;
  ctx.save();ctx.translate(28,46);drawHero(ctx,running()?Math.floor(time/180)%3:0,time);ctx.restore();
 }
 function renderControls(){
  const b=data.battle,unclaimed=b&&b.status==='finished'&&b.pendingLoot.length;
  const reset=button('Resetuj poziom wieży do 0',()=>void act(id=>api.powerTowerAction(id,'reset')),pending||running()||data.floor===0);
  const start=running()?button('Przerwij wspinanie',()=>void act(async id=>{await api.stopBattle(id,b.id);}),pending)
   :button('Rozpocznij wspinanie',()=>void prepare(async()=>{const next=await api.powerTowerAction(character,'start');accept(next.tower);status.textContent='';render();onChange();},fail),pending||!!unclaimed);
  controls.replaceChildren(el('div','ptower-buttons',reset,start),el('p','ptower-cost','Koszt resetu: ',image('/engine-art/ui/zeni.png','Zeni'),' '+data.resetZeni));
  if(unclaimed)controls.append(el('p','ptower-hint','Odbierz łup z listy, zanim zaczniesz od nowa.'));
  if(!running()){
   const why={loss:'Strażnicy Cię pokonali.',stopped:'Wspinaczka przerwana.',expired:'Minęło 12 godzin wspinaczki.'}[b?.outcome];
   fight.replaceChildren(el('p','ptower-hint',why?why+' Zostajesz na piętrze '+data.floor+'.':'Wspinaczka trwa także po wylogowaniu (najwyżej 12 godzin). Fasolki i technikę wybierasz przed startem.'));
   return;
  }
  const t=b.tower;
  fight.replaceChildren(
   el('h3','','Piętro '+t.floor+' · '+(t.group>=t.groups?'Strażnik Piętra':'grupa '+(t.group+1)+' / '+t.groups)),
   meter('Twoje HP',b.hero.hp,b.hero.maxHp,'hp'),meter('Twoje KI',b.hero.ki,b.hero.maxKi,'ki'),
   ...b.enemies.filter(e=>e.hp>0).map(e=>meter(e.name+' (poz. '+e.level+')',e.hp,e.maxHp,'enemy')),
   ...(b.behindMs?[el('p','ptower-hint','Serwer nadrabia zaległą wspinaczkę…')]:[]));
 }
 function renderInfo(){
  const bonus=button('Bonusy za piętra ['+data.earnedCount+']',openRewards);
  if(data.rewards.some(r=>r.earned&&!r.claimed))bonus.classList.add('due');
  info.replaceChildren(el('p','ptower-floor','Twoje aktualne piętro w wieży: ',el('b','',String(data.floor))),el('p','','Najwyższe: '+data.bestFloor),
   el('h3','','Zdobyte statystyki Zenkai Power:'),el('ul','',...stats.map(([key,label])=>el('li','',label+': ',el('b','',displayNumber(Number(data.zenkai[key])))))),bonus);
 }
 function renderLoot(){
  const b=data.battle,finished=b?.status==='finished',items=finished?b.pendingLoot:b?.droppedLoot??[];
  const key=(b?.id??'')+':'+(finished?b.version:'run');
  if(key!==lootKey){lootKey=key;selected=new Set();}
  const sell=button('Sprzedaj zaznaczone',()=>void act(id=>api.powerTowerAction(id,'sell',{battleId:b.id,version:b.version,sell:[...selected]})),pending||!finished||!selected.size);
  const take=button('Weź wszystko',()=>void act(async id=>{await api.claimBattle(id,b.id,[]);}),pending||!finished||!items.length);
  const rows=items.map((item,index)=>{
   const url=artSource(item.image),pick=el('input');pick.type='checkbox';pick.checked=selected.has(index);pick.disabled=!finished||!item.sellable;
   pick.onchange=()=>{if(pick.checked)selected.add(index);else selected.delete(index);lock(sell,pending||!selected.size);};
   return el('li','',el('label','',pick,url?image(url,'',32):el('span','ptower-noart','?'),el('span','',(item.name??item.definitionId)+' ×'+item.quantity),
    item.sellable?el('small','',displayNumber(Number(item.saleGold))+' złota'):null));
  });
  loot.replaceChildren(el('div','ptower-loot-head',el('h3','','Lista dropu w tej sesji'),el('div','',sell,take)),
   rows.length?el('ul','',...rows):el('p','ptower-hint','Na razie nic nie wypadło.'),
   ...(running()&&rows.length?[el('p','ptower-hint','Łup odbierzesz po przerwaniu albo zakończeniu wspinaczki.')]:[]));
 }
 function openRewards(){renderRewards();if(!dialog.open)dialog.showModal();}
 function renderRewards(){
  const due=data.rewards.filter(r=>r.earned&&!r.claimed).length;
  dialog.replaceChildren(el('h3','','Bonusy za piętra'),
   data.rewards.length?el('ul','',...data.rewards.map(r=>el('li',r.claimed?'claimed':r.earned?'due':'',el('b','','Piętro '+r.floor),
    el('span','',[...r.items.map(i=>i.name+' ×'+i.quantity),r.gold&&displayNumber(r.gold)+' złota',r.zeni&&r.zeni+' Zeni'].filter(Boolean).join(', ')||'—'),
    el('small','',r.claimed?'odebrane':r.earned?'do odebrania':'jeszcze nie')))):el('p','','Nagrody za piętra nie są jeszcze ustawione.'),
   el('div','ptower-buttons',button('Odbierz',()=>void act(id=>api.powerTowerAction(id,'rewards')).then(renderRewards),pending||!due),button('Zamknij',()=>dialog.close())));
 }
 function render(){if(!data)return;place();renderControls();renderInfo();renderLoot();}
 async function poll(){
  if(host.hidden||!api.authenticated()){clearInterval(timer);timer=null;return;}
  if(characterId()!==character){void show();return;}
  paintHero(performance.now());
  if(pending||!running()||document.hidden||performance.now()-lastPoll<1500)return;
  pending=true;lastPoll=performance.now();
  const mine=character,battle=data.battle.id;
  try{await api.settleBattle(mine,battle);const next=(await api.powerTower(mine)).tower;if(mine===character){const ended=next.battle?.status!=='running';accept(next);if(ended)onChange();}}
  catch(e){fail(e);}
  finally{pending=false;render();}
 }
 async function show(){
  character=characterId();data=null;enemyIds=new Set();lootKey='';status.textContent='';info.replaceChildren();loot.replaceChildren();controls.replaceChildren();fight.replaceChildren();if(dialog.open)dialog.close();
  if(!character)return;
  timer??=setInterval(()=>void poll(),180);
  const mine=character;
  try{const next=(await api.powerTower(mine)).tower;if(mine===character){accept(next);render();}}catch(e){fail(e);}
 }
 return {show};
}
