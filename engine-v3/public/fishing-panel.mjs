// Łowiectwo: strona w Aktywnościach, okno łowienia z mapy i rozmowa z Rybakiem. Wszystko liczy serwer.
import {itemArtMarkup,bindTooltip,hideItemPopups} from '/legacy-ui.mjs';
import {confirmClick} from '/confirm-click.mjs';
const errors={not_enough_gold:'Masz za mało złota.',inventory_full:'Zrób miejsce w ekwipunku.',price_changed:'Ceny się zmieniły. Spróbuj jeszcze raz.',item_unavailable:'Tego przedmiotu już nie ma.',
 fishing_locked:'Najpierw porozmawiaj z Rybakiem na Górze Grzmotów.',fisher_too_far:'Podejdź bliżej Rybaka.',fishing_too_far:'Stań na łowisku.',fishing_busy:'Najpierw zakończ walkę albo trening.',
 fishing_active:'Trwa łowienie. Najpierw je przerwij.',fishing_target:'Ta postać łowi ryby i nie można jej zaatakować.',fishing_unclaimed:'Najpierw odbierz poprzedni połów.',fishing_no_rod:'Nie masz wędki w ekwipunku.',
 fishing_no_bait:'Nie masz przynęty. Kup ją w Aktywności → Łowiectwo.',fishing_no_item:'Nie masz czego użyć.',fishing_points:'Wędka ma za mało punktów.',fishing_rod_maxed:'To już Doskonała wędka.',
 travel_active:'Trwa podróż.',world_publication_busy:'Świat jest właśnie aktualizowany. Spróbuj za chwilę.'};
export const fishingError=error=>errors[error.message]??'Nie udało się połączyć z serwerem.';
const statNames={xp:'doświadczenia z potworów',gold:'złota z potworów',training:'wyniku treningu',drop:'szansy na zwykły łup',mini:'szansy na Miniaturowe Smocze Kule'};
const number=n=>Number(n).toLocaleString('pl-PL',{maximumFractionDigits:1});
const clock=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0');};
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};
const box=(title,className,...actions)=>{const n=el('section','fishing-box '+className),head=el('header');head.append(el('h3','',title),...actions);n.append(head);return n;};
const bar=(label,value,share,hint)=>{const n=el('div','fishing-meter'),head=el('div'),track=el('progress');head.append(el('span','',label),el('strong','',value));track.max=1;track.value=Math.max(0,Math.min(1,share));track.setAttribute('aria-label',label);n.append(head,track,el('small','',hint));return n;};

const itemOf=(data,id)=>Object.hasOwn(data.items,id)?data.items[id]:undefined;

export function initFishingPanel({api,characterId,page,onChange,isVisible,status}){
 let data=null,owner=null,loadedAt=0,pending=false,message='',dialog=null,timer=0,near=false,fryId=null,fried=null,worldHost=null,worldKey='';

 const rodName=level=>level>=10?'Doskonała wędka':'Wędka'+(level?' +'+level:'');
 function art(itemId,count,extra={}){
  const d=itemOf(data,itemId)??{name:itemId},row={definition_id:itemId,quality_id:'common',quantity:String(count??1),upgrade_level:extra.level??0,definition:{...d,stackable:true,requiredLevel:1}};
  const n=el('span','fishing-item inv-cell has-item quality-1'),image=el('span');image.innerHTML=itemArtMarkup(row);n.append(image);
  if(count!==null&&count!==undefined)n.append(el('b','',number(count)));
  bindTooltip(n,row);return n;
 }
 const slot=(itemId,count,label,onclick,{pressed,level}={})=>{const b=button('',onclick,'fishing-slot');b.append(art(itemId,count,{level}),el('span','',label));b.setAttribute('aria-label',label);if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));return b;};

 async function load(){
  const id=characterId();if(!id)return;
  if(owner!==id){owner=id;data=null;message='';fryId=fried=null;closeWindow();}
  try{const next=await api.fishing(id);if(characterId()!==id)return;data=next;loadedAt=Date.now();message='';}
  catch(error){if(characterId()===id)message=fishingError(error);}
  render();
 }
 async function act(action,input={},{inventory=true}={}){
  const id=characterId();if(!id||pending)return null;
  pending=true;message='';render();let done=null;
  try{const next=await api.fishingAction(id,action,input);if(characterId()===id){data=next;loadedAt=Date.now();done=next;if(inventory)onChange();}}
  catch(error){
   message=fishingError(error);status(message);
   try{const next=await api.fishing(id);if(characterId()===id){data=next;loadedAt=Date.now();}}catch{}
  }finally{pending=false;render();}
  return done;
 }
 const operation=(action,input={})=>act(action,{...input,operationId:crypto.randomUUID()});

 function renderPage(){
  const focused=page.contains(document.activeElement)?document.activeElement.getAttribute('aria-label')??document.activeElement.textContent:null;
  page.replaceChildren(el('h2','fishing-title','Łowiectwo'));
  const note=el('p','fishing-message',message);note.setAttribute('role','status');page.append(note);
  if(!data){page.append(el('p','','Wczytywanie…'));return;}
  if(!data.unlocked){page.append(el('p','fishing-locked','Łowiectwo jest jeszcze zablokowane. Znajdź Rybaka na Górze Grzmotów i porozmawiaj z nim — dostaniesz pierwszą wędkę.'));return;}
  const grid=el('div','fishing-grid'),left=el('div'),middle=el('div'),right=el('div');grid.append(left,middle,right);page.append(grid);
  if(data.session){const bannerText=data.session.finished?'Połów czeka na odbiór':'Trwa łowienie';page.append(button(bannerText+' — otwórz okno łowienia',openWindow,'fishing-action'));}

  const raw=data.fish.reduce((sum,f)=>sum+f.raw,0);
  const kill=button('Zabij wszystkie ryby ('+number(raw)+')',async()=>{const next=await operation('kill',{itemId:null});if(next)report('Zabite ryby: '+number(next.result.killed),next.result.got);},'fishing-action');
  const open=button('Otwórz małże ('+number(data.shells)+')',async()=>{const next=await operation('open');if(next)report('Otwarte małże: '+number(next.result.opened)+(next.result.empty?' (puste: '+number(next.result.empty)+')':''),next.result.got);},'fishing-action');
  kill.disabled=pending||!raw;open.disabled=pending||!data.shells;
  const owned=box('Posiadane ryby','fishing-owned',kill,open),list=el('div','fishing-items');
  for(const f of data.fish){
   if(f.raw)list.append(slot(f.rawId,f.raw,'Zabij',()=>operation('kill',{itemId:f.rawId})));
   if(f.dead)list.append(slot(f.deadId,f.dead,'Na patelnię',()=>{fryId=f.deadId;fried=null;render();}));
   if(f.fried){const s=slot(f.friedId,f.fried,'+'+f.value+'% '+statNames[f.stat]+', '+f.minutes+' min',()=>status('Smażoną rybę zjesz z ekwipunku (Użytkowe).'));list.append(s);}
  }
  if(data.bones)list.append(slot('osci',data.bones,'Ości',()=>{}));
  if(data.shells)list.append(slot('malz',data.shells,'Małże',()=>{}));
  if(!list.childElementCount)list.append(el('p','fishing-empty','Nie masz jeszcze ryb.'));
  owned.append(list);left.append(owned);

  const gear=box('Posiadany sprzęt łowiecki','fishing-gear'),rods=el('div','fishing-items'),baits=el('div','fishing-items');
  for(const rod of data.rods)rods.append(slot('wedka',null,rodName(rod.level),()=>act('settings',{rodId:rod.id,bait:data.bait},{inventory:false}),{pressed:rod.id===data.rodId,level:rod.level}));
  for(const b of data.baits)baits.append(slot(b.itemId,b.count,itemOf(data,b.itemId)?.name??b.itemId,()=>data.rodId&&act('settings',{rodId:data.rodId,bait:b.itemId},{inventory:false}),{pressed:b.itemId===data.bait}));
  gear.append(el('p','fishing-hint','Zaczynasz od zaznaczonej przynęty, potem gorsze. Lepszych łowienie nie rusza.'),rods,baits);left.append(gear);

  const rod=data.rods.find(r=>r.id===data.rodId),capsule=box('Kapsuła wędki','fishing-capsule');
  if(rod){
   const view=el('div','fishing-tube');view.append(art('wedka',null,{level:rod.level}));capsule.append(view,el('h4','',rodName(rod.level)));
   capsule.append(el('p','','Branie: '+number(rod.catchPct)+'% · rzadki połów: '+number(rod.rarePct)+'%'));
   if(rod.needed!==null){
    capsule.append(bar('Punkty',number(rod.points)+' / '+number(rod.needed),rod.points/rod.needed,'Punkt za każdą złowioną rybę lub małża.'));
    const up=button('Ulepsz ('+number(rod.upgradePct)+'%)',async()=>{const next=await operation('upgrade',{rodId:rod.id,level:rod.level});if(next){message=next.result.upgrade.success?'Udało się! '+rodName(next.result.upgrade.level)+'.':'Nie udało się. '+rodName(next.result.upgrade.level)+', punkty od zera.';render();}},'fishing-action primary');
    up.disabled=pending||rod.points<rod.needed||Boolean(data.session&&!data.session.finished&&data.session.rodId===rod.id);
    capsule.append(up,el('small','','Nieudane ulepszenie: poziom spada o 1 i punkty od zera.'));
   }else capsule.append(el('p','','Osiągnięto najwyższy poziom.'));
  }else capsule.append(el('p','fishing-empty','Włóż wędkę do ekwipunku albo kup nową w sklepie.'));
  middle.append(capsule);

  const shop=box('Sklep rybacki','fishing-shop');shop.append(el('p','fishing-hint','Złoto: '+BigInt(data.gold).toLocaleString('pl-PL')));
  const offer=(itemId,price,max)=>{
   const row=el('div','fishing-offer'),amount=el('input');amount.type='number';amount.min='1';amount.max=String(max);amount.value='1';amount.setAttribute('aria-label','Ilość: '+(itemOf(data,itemId)?.name??itemId));amount.hidden=max===1;
   const buy=button('Kup',()=>{const quantity=Number(amount.value);if(!Number.isInteger(quantity)||quantity<1||quantity>max){status('Wpisz liczbę od 1 do '+max+'.');return;}if(price*quantity>=100000&&!confirmClick('Kupić za '+number(price*quantity)+' złota?'))return;void operation('buy',{itemId,quantity,price});},'fishing-action');
   buy.disabled=pending;row.append(art(itemId,null),el('span','',(itemOf(data,itemId)?.name??itemId)+' — '+number(price)+' zł'),amount,buy);return row;
  };
  shop.append(offer('wedka',data.rodPrice,1),...data.baits.map(b=>offer(b.itemId,b.price,1000)));right.append(shop);

  const fryer=box('Smażalnia','fishing-fryer'),pan=el('div','fishing-pan');
  const dead=data.fish.find(f=>f.deadId===fryId&&f.dead);if(!dead)fryId=null;
  if(fried)pan.append(slot(fried,null,'Wyjmij',()=>{fried=null;render();}));
  else if(dead)pan.append(slot(dead.deadId,null,'Wyjmij',()=>{fryId=null;render();}));
  else pan.append(el('p','fishing-empty','Kliknij zabitą rybę w „Posiadane ryby”.'));
  const cook=button('Usmaż',async()=>{const next=await operation('fry',{itemId:fryId});if(next){fried=next.result.fried;fryId=null;render();}},'fishing-action primary');
  cook.disabled=pending||!dead||Boolean(fried);fryer.append(pan,cook);right.append(fryer);
  if(focused)[...page.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')??b.textContent)===focused&&!b.disabled)?.focus({preventScroll:true});
 }
 function lootGrid(loot){
  const list=el('div','fishing-items');
  for(const [itemId,count] of Object.entries(loot)){const cell=el('figure','fishing-slot');cell.append(art(itemId,count),el('figcaption','',itemOf(data,itemId)?.name??itemId));list.append(cell);}
  if(!list.childElementCount)list.append(el('p','fishing-empty','Jeszcze nic.'));
  return list;
 }
 function report(title,loot){
  const d=el('dialog','fishing-window fishing-report'),ok=button('OK',()=>d.close(),'fishing-action primary');
  d.append(el('h2','',title),lootGrid(loot),ok);d.addEventListener('close',()=>{hideItemPopups();d.remove();});document.body.append(d);d.showModal();
 }

 function renderWindow(){
  if(!dialog)return;
  const s=data?.session;
  if(!s){closeWindow();return;}
  const passed=Date.now()-loadedAt;
  dialog.replaceChildren(el('h2','',s.finished?'Podsumowanie łowienia':'Łowienie ryb'));
  if(message)dialog.append(el('p','fishing-message',message));
  if(!s.finished){
   const top=el('div','fishing-top'),gear=el('div','fishing-gear-column'),rod=el('div','fishing-rod'),baits=el('div','fishing-baits');
   rod.append(art('wedka',null,{level:s.rodLevel}),el('span','',rodName(s.rodLevel)));
   for(const b of data.baits){const left=s.baits.find(x=>x.itemId===b.itemId)?.count??0,cell=el('div','fishing-bait'+(s.activeBait===b.itemId?' active':''));cell.append(art(b.itemId,left));baits.append(cell);}
   gear.append(rod,baits,el('small','','Świeci aktualnie używana.'));
   const stats=el('dl','fishing-stats');
   for(const [label,value] of [['Czas trwania połowu',clock(s.elapsedMs+passed)],['Szansa na branie',s.catchPct===null?'—':number(s.catchPct)+'%'],['Szansa na rzadkie branie',s.rarePct===null?'—':number(s.rarePct)+'%'],['Średni czas do złowienia ryby',s.averageMinutes===null?'—':number(s.averageMinutes)+' min']])stats.append(el('dt','',label),el('dd','',value));
   const meters=el('div'),next=Math.max(0,s.nextCheckMs-passed);
   meters.append(bar('Następne sprawdzanie',clock(next),1-next/60000,'Serwer sprawdza wędkę co 60 sekund.'),bar('Szczęście',number(s.luck)+'%',s.luck/100,'Rośnie przy każdym sprawdzeniu bez ryby. Połów zeruje pasek.'));
   top.append(gear,stats,meters);dialog.append(top);
  }
  dialog.append(el('h3','','Złowione'+(s.finished?' i niezużyte przynęty':'')),lootGrid(s.loot));
  const actions=el('div','fishing-actions');
  if(s.finished){const claim=button('Odbierz',async()=>{const next=await act('claim');if(next?.session){message='Zrób miejsce w ekwipunku — reszta czeka tutaj.';renderWindow();}},'fishing-action primary');claim.disabled=pending;actions.append(claim);}
  else{const stop=button('Przerwij łowienie',()=>{if(confirmClick('Przerwać łowienie?'))void act('stop');},'fishing-action');stop.disabled=pending;actions.append(stop);}
  actions.append(button('Zamknij',closeWindow,'fishing-action'));dialog.append(actions);
 }
 function closeWindow(){
  clearInterval(timer);timer=0;
  if(!dialog)return;
  const d=dialog;dialog=null;hideItemPopups();d.close();d.remove();
 }
 function openWindow(){
  if(dialog||!data?.session)return;
  dialog=el('dialog','fishing-window');dialog.addEventListener('close',closeWindow);document.body.append(dialog);dialog.showModal();
  let ticks=0;
  // Co sekundę odliczamy lokalnie; po minięciu minuty pytamy serwer o wynik próby.
  timer=setInterval(()=>{
   const s=data?.session;if(!s||s.finished||pending)return;
   if(Date.now()-loadedAt>=s.nextCheckMs+500){ticks=0;void load();}
   else if(++ticks&&!document.querySelector('#itemTooltip:not([hidden]),#confirmNotice'))renderWindow();
  },1000);
  renderWindow();
 }
 function render(){
  if(isVisible())renderPage();
  renderWindow();renderWorldButton(true);
 }
 function renderWorldButton(force=false){
  if(!worldHost)return;
  const s=data&&owner===characterId()?data.session:null,key=[near,pending,s?s.finished?'done':'active':'none'].join();
  if(!force&&key===worldKey)return;
  worldKey=key;worldHost.replaceChildren();
  if(!near&&!s){worldHost.hidden=true;return;}
  worldHost.hidden=false;
  const cast=button(s?s.finished?'🎣 Odbierz połów':'🎣 Łowienie trwa — pokaż':'🎣 Zarzuć wędkę',async()=>{
   if(data?.session){openWindow();return;}
   if(await act('start'))openWindow();
  },'fishing-action primary');
  cast.disabled=pending;worldHost.append(cast);
 }
 return {
  show(){void load();render();},
  // Wołane przy każdym przerysowaniu panelu mapy.
  world(host,onSpot){
   worldHost=host;near=onSpot;
   if(owner!==characterId()){owner=characterId();data=null;closeWindow();void load();}
   renderWorldButton();
  },
  async talk(){
   const next=await act('gift');if(!next)return;
   const d=el('dialog','fishing-window fishing-report');
   d.append(el('h2','','Rybak'),el('p','',next.greeting));
   if(next.given)d.append(el('p','fishing-message','Otrzymujesz wędkę. Odblokowano Aktywności → Łowiectwo.'));
   d.append(button('OK',()=>d.close(),'fishing-action primary'));d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
  }
 };
}
