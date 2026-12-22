// Aktywności → Wieża Mocy (task [38]), układ z makiety docs/design/wieza-mocy.webp. Wszystko liczy serwer.
import {towerScene} from '/tower-scene.mjs';
import {lootTile} from '/legacy-ui.mjs';
import {displayNumber} from '/display-number.mjs';

const errors={activity_busy:'Najpierw zakończ inne zajęcie (trening, lot, rozwój duchowy).',world_battle_busy:'Trwa inna walka.',world_loot_pending:'Najpierw odbierz łup z poprzedniej walki.',
 fishing_active:'Trwa łowienie. Zakończ je, żeby się wspinać.',tower_running:'Najpierw przerwij wspinaczkę.',tower_nothing_to_reset:'Jesteś już na samym dole.',not_enough_zeni:'Masz za mało Zeni.',
 tower_no_rewards:'Nie ma nagród do odebrania.',tower_reward_invalid:'Jedna z nagród jest źle ustawiona. Zgłoś to twórcy gry.',inventory_full:'Brak miejsca w plecaku. Sprzedaj część łupu albo zrób miejsce.',
 item_not_sellable:'Tego przedmiotu nie można sprzedać.',tower_loot_changed:'Lista łupu się zmieniła. Zaznacz jeszcze raz.',battle_conflict:'Nie udało się odebrać łupu. Sprawdź miejsce w plecaku.'};
const stats=[['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość'],['intelligence','Inteligencja'],['ki','KI']];
const el=(tag,className,...children)=>{const n=document.createElement(tag);if(className)n.className=className;n.append(...children.filter(x=>x!==null&&x!==undefined&&x!==false));return n;};
// Globalny render() gry włącza przyciski na nowo; data-pending='1' zostawia je wyłączone.
const lock=(b,off)=>{b.disabled=off;b.dataset.pending=off?'1':'';};
// Przyciski gry: pomarańczowy (główna akcja) i granatowy (pozostałe).
const button=(text,onclick,disabled=false,primary=false)=>{const b=el('button',primary?'world-action':'world-action secondary',text);b.type='button';b.onclick=onclick;lock(b,disabled);return b;};
const image=(path,alt='',size=18)=>Object.assign(new Image(size,size),{src:path,alt});

export function initPowerTower({host,api,characterId,race,openBattle,prepare,onChange}){
 const title=el('h2','ptower-title','Wieża Mocy');
 const scene=el('canvas','ptower-scene');scene.setAttribute('role','img');
 const visuals=towerScene(scene,race);
 const controls=el('div','ptower-controls'),left=el('div','ptower-box ptower-left',scene,controls);
 const info=el('div','ptower-box ptower-info'),loot=el('div','ptower-box ptower-loot');
 const status=el('p','ptower-status');status.setAttribute('role','status');
 const dialog=el('dialog','ptower-dialog');dialog.setAttribute('aria-label','Bonusy za piętra');
 host.append(title,status,el('div','ptower-grid',left,info,loot),dialog);

 let data=null,character=null,pending=false,selected=new Set(),lootKey='',lootSignature='',request=0;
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
 function accept(next){data=next;visuals.update(next);}
 function renderControls(){
  const b=data.battle,unclaimed=b&&b.status==='finished'&&b.pendingLoot.length;
  const reset=button('Resetuj poziom wieży do 0',()=>void act(id=>api.powerTowerAction(id,'reset')),pending||running()||data.floor===0);
  const start=running()?button('Przerwij wspinanie',()=>void act(async id=>{await api.stopBattle(id,b.id);}),pending,true)
   :button('Rozpocznij wspinanie',()=>void prepare(async()=>{const mine=character,next=await api.powerTowerAction(mine,'start');if(mine!==characterId()||mine!==character||host.hidden)return;accept(next.tower);status.textContent='';render();openBattle(next.tower.battle);onChange();},fail),pending||!!unclaimed,true);
  controls.replaceChildren(el('div','ptower-buttons',reset,start),...running()?[button('Otwórz okno walki',()=>openBattle(data.battle))]:[],el('p','ptower-cost','Koszt resetu: ',image('/engine-art/ui/zeni.png','Zeni'),' '+data.resetZeni));
  if(unclaimed)start.title='Odbierz łup z listy, zanim zaczniesz od nowa.';
 }
 function renderInfo(){
  const bonus=button('Bonusy za piętra ['+data.earnedCount+']',openRewards);
  if(data.rewards.some(r=>r.earned&&!r.claimed))bonus.classList.add('due');
  info.replaceChildren(el('h3','','Wieża'),el('p','ptower-floor','Twoje aktualne piętro w wieży: ',el('b','',String(data.floor))),el('p','ptower-best','Najwyższe: '+data.bestFloor),
   el('h3','','Zdobyte statystyki Zenkai Power:'),el('dl','',...stats.flatMap(([key,label])=>[el('dt','',label),el('dd','',displayNumber(Number(data.zenkai[key])))])),bonus);
 }
 function renderLoot(){
  const b=data.battle,finished=b?.status==='finished',items=finished?b.pendingLoot:b?.droppedLoot??[];
  const key=(b?.id??'')+':'+(finished?b.version:'run');
  if(key!==lootKey){lootKey=key;selected=new Set();}
  // Przebudowa tylko przy zmianie, żeby co odpytanie serwera nie ginął dymek ani fokus klawiatury.
  const signature=JSON.stringify([key,items,pending,running()]);
  if(signature===lootSignature)return;
  lootSignature=signature;
  const sell=button('Sprzedaj zaznaczone',()=>void act(id=>api.powerTowerAction(id,'sell',{battleId:b.id,version:b.version,sell:[...selected]})),pending||!finished||!selected.size);
  const take=button('Weź wszystko',()=>void act(async id=>{await api.claimBattle(id,b.id,[]);}),pending||!finished||!items.length,true);
  const tiles=items.map((item,index)=>{
   const tile=lootTile(item,{selected:selected.has(index)});
   lock(tile,!finished||!item.sellable);
   // Zaznaczenie zmienia kafelek w miejscu, więc fokus klawiatury na nim zostaje.
   tile.onclick=()=>{const on=!selected.has(index);if(on)selected.add(index);else selected.delete(index);
    tile.classList.toggle('sell-selected',on);tile.setAttribute('aria-pressed',String(on));lock(sell,pending||!selected.size);};
   return tile;
  });
  loot.replaceChildren(el('div','ptower-loot-head',el('h3','','Lista dropu w tej sesji'),el('div','',sell,take)),
   tiles.length?el('div','world-loot-grid',...tiles):el('p','ptower-hint','Na razie nic nie wypadło.'),
   ...(running()&&tiles.length?[el('p','ptower-hint','Łup odbierzesz po przerwaniu albo zakończeniu wspinaczki.')]:[]));
 }
 function openRewards(){renderRewards();if(!dialog.open)dialog.showModal();}
 function renderRewards(){
  const due=data.rewards.filter(r=>r.earned&&!r.claimed).length;
  dialog.replaceChildren(el('h3','','Bonusy za piętra'),
   data.rewards.length?el('ul','',...data.rewards.map(r=>el('li',r.claimed?'claimed':r.earned?'due':'',el('b','','Piętro '+r.floor),
    el('span','',[...r.items.map(i=>i.name+' ×'+i.quantity),r.gold&&displayNumber(r.gold)+' złota',r.zeni&&r.zeni+' Zeni'].filter(Boolean).join(', ')||'—'),
    el('small','',r.claimed?'odebrane':r.earned?'do odebrania':'jeszcze nie')))):el('p','','Nagrody za piętra nie są jeszcze ustawione.'),
   el('div','ptower-buttons',button('Odbierz',()=>void act(id=>api.powerTowerAction(id,'rewards')).then(renderRewards),pending||!due,true),button('Zamknij',()=>dialog.close())));
 }
 function render(){if(!data)return;renderControls();renderInfo();renderLoot();}
 // Tylko wspólny zegar walk rozlicza ataki. Dane nagród pobieramy po zmianie piętra.
 function sync(b){
  if(host.hidden||!data||character!==characterId()||!b?.tower||data.battle?.id!==b.id)return;
  const old=data.battle;
  if(BigInt(b.version)<=BigInt(old.version))return;
  if(b.lootClaimed){accept({...data,battle:null});render();return;}
  const floor=Math.max(0,b.tower.floor-1);
  accept({...data,floor,battle:b});render();
  if(old.tower.floor===b.tower.floor&&b.status==='running')return;
  const token=++request;
  api.powerTower(character).then(({tower})=>{
   if(token!==request||character!==characterId()||data?.battle?.id!==b.id)return;
   data={...tower,battle:data.battle.lootClaimed?null:data.battle};render();
  }).catch(fail);
 }
 async function show(){
  ++request;
  character=characterId();data=null;visuals.reset();lootKey='';lootSignature='';status.textContent='';info.replaceChildren();loot.replaceChildren();controls.replaceChildren();if(dialog.open)dialog.close();
  if(!character)return;

  const mine=character;
  try{const next=(await api.powerTower(mine)).tower;if(mine===character){accept(next);render();}}catch(e){fail(e);}
 }
 return {show,sync};
}
