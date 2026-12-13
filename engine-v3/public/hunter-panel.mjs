// Łowca głów: w panelu po prawej lista daily questów, a po kliknięciu jedno zadanie z przyciskiem powrotu.
const errors={hunter_too_far:'Podejdź bliżej łowcy.',hunter_unavailable:'Ten łowca jest teraz niedostępny.',hunter_day_conflict:'Minęła północ — są nowe zadania.',hunter_not_ready:'Zadanie nie jest jeszcze ukończone.',hunter_quest_unavailable:'Tego zadania nie ma dziś dla ciebie.',inventory_full:'Brak miejsca w ekwipunku.',quest_reward_unsupported:'Nagroda jest źle ustawiona. Zgłoś to administratorowi.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
const rewardNames={gold:'złota','dragon-coins':'smoczych monet',premium:'zeni',exp:'doświadczenia'};
const number=n=>Number(n).toLocaleString('pl-PL');
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};

// Kafelki jak w oknie misji: nagłówek, opis, czerwone/zielone „Wymagania” i ramka „Nagroda”.
export function npcBox(title,texts){
 const box=el('div','npc-quest'),dialog=el('div','npc-dialog');
 dialog.append(...texts.filter(Boolean).map(text=>el('p','',text)));
 box.append(el('header','dbi-quest-title npc-title',title),dialog);
 return box;
}
export function npcGoal(lines){
 const goal=el('div','npc-goal world-quest-progress '+(lines.every(line=>line.met)?'done':'pending'));
 if(lines.length>1)goal.append(el('span','npc-goal-row','Wymagania:'));
 for(const line of lines){
  const row=el('span','npc-goal-row'),count=el('strong','',line.count);
  count.style.setProperty('color',line.met?'#71df91':'#ff7979','important');
  row.append(lines.length>1?'':'Wymagania: ',line.icon??'',line.text+' ',count);goal.append(row);
 }
 return goal;
}
export function npcRewards(title,rows){
 const panel=el('div','npc-rewards'),list=el('div','npc-reward-list');
 for(const reward of rows){
  const row=el('div','dbi-quest-reward-item');
  if(reward.icon)row.append(reward.icon);
  row.append(el('span','quest-reward-name',reward.text));
  if(reward.count)row.append(el('strong','',reward.count));
  list.append(row);
 }
 panel.append(el('h3','',title),list);
 return panel;
}
export const questGoal=q=>({
 kills:'Pokonaj: '+q.targetName+' ('+q.mapName+')',
 boss:'Pokonaj bossa: '+q.targetName+' ('+q.mapName+')',
 deliver:'Oddaj: '+q.targetName,
 training:'Ukończ i odbierz trening (godziny)',
 pvp:'Wygraj pojedynek (Pole bitwy lub turniej)'
})[q.type];
export const questReady=q=>!!q.accepted&&!q.claimed&&q.progress>=q.count;
export const rewardText=r=>r.type==='item'?r.name+' × '+number(r.amount):number(r.amount)+' '+rewardNames[r.type];

export function initHunterPanel({api,characterId,side,icon,onChange,onQuest,onClose}){
 let open=null; // {npc,character,data,selected,pending,message,questId}
 let panel=null;
 function close(){
  if(!open)return;
  open=null;panel?.remove();panel=null;onClose();
 }
 async function load(state){
  try{state.data=await api.hunter(state.character,state.npc.hunterId);}catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  if(open===state)render();
 }
 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,selected:null,pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);render();
  await load(state);
 }
 async function act(action,quest){
  const state=open;if(!state?.data||state.pending)return;
  state.pending=true;state.message='';render();
  try{
   state.data=await api.hunterAction(state.character,state.npc.hunterId,action,{questId:quest.id,day:state.data.day});
   if(action==='claim'){state.message='Nagroda odebrana.';onChange();}
  }catch(e){
   state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';
   try{state.data=await api.hunter(state.character,state.npc.hunterId);}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 function render(){
  if(!open)return;
  const {data,npc,questId,message,pending}=open;
  const quest=data?.quests.find(q=>q.id===open.selected);
  const away=quest&&!quest.available?'Dziś nie ma dla ciebie takiego celu. Odwiedź więcej lokacji i wróć.':'';
  const box=npcBox(quest?.button??data?.hunter.name??npc.label,
   [quest?quest.story:data?data.hunter.greeting:message||'Wczytywanie…',away,quest?.claimed?'Zadanie ukończone. Wróć po północy.':'']);
  const action=(text,onclick,disabled=false,className='world-action')=>{
   const b=button(text,onclick,className);
   // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
   b.disabled=disabled;b.dataset.pending=disabled?'1':'0';box.append(b);return b;
  };
  const note=()=>{if(data&&message){const status=el('p','trader-hint',message);status.setAttribute('aria-live','polite');box.append(status);}};
  if(!quest){
   note();
   for(const q of data?.quests??[])action(q.button+(q.claimed?' ✔':questReady(q)?' ★':''),()=>{open.selected=q.id;open.message='';render();});
   if(questId)action('📜 Misja',()=>{close();onQuest(questId);});
   action('Zamknij',close,false,'world-action secondary');
  }else{
   if(quest.available){
    box.append(npcGoal([{text:questGoal(quest),count:number(quest.progress)+'/'+number(quest.count),met:quest.claimed||quest.progress>=quest.count}]));
    box.append(npcRewards('Nagroda:',quest.rewards.length?quest.rewards.map(r=>r.type==='item'?{text:r.name,count:'×'+number(r.amount),icon:icon(r.image)}:{text:rewardText(r)}):[{text:'Brak'}]));
   }
   note();
   if(quest.available&&!quest.claimed){
    if(!quest.accepted)action('Przyjmij zadanie',()=>void act('accept',quest),pending);
    else action(quest.type==='deliver'?'Oddaj i odbierz nagrodę':'Odbierz nagrodę',()=>void act('claim',quest),pending||!questReady(quest));
   }
   action('← Wróć',()=>{open.selected=null;open.message='';render();},false,'world-action secondary');
  }
  panel.replaceChildren(box);
 }
 return {
  start,close,isOpen:()=>!!open,
  // Odejście od łowcy, walka albo zmiana postaci kończą rozmowę.
  sync(world){
   if(!open)return;
   const p=world?.position;
   if(open.character!==characterId()||world?.battle?.status==='running'||!p||world.map?.id!==open.npc.mapId||Math.hypot(p.x-open.npc.x,p.y-open.npc.y)>=80)close();
  }
 };
}
