// Mistrz Znaków: w panelu po prawej Sakwa za Szczątki znaków i narzędzia za złoto.
import {npcBox,npcRewards} from '/hunter-panel.mjs';
const errors={keeper_too_far:'Podejdź bliżej.',keeper_unavailable:'Mistrz Znaków jest teraz niedostępny.',not_enough_remnants:'Masz za mało Szczątków znaków.',not_enough_gold:'Masz za mało złota.',inventory_full:'Brak miejsca w ekwipunku.',price_changed:'Cena się zmieniła. Spróbuj jeszcze raz.',shop_busy:'Najpierw dokończ walkę.',travel_active:'Jesteś w podróży.'};
const number=n=>BigInt(n).toLocaleString('pl-PL');
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};

export function initMarkPanel({api,characterId,icon,side,onChange,onQuest,onClose}){
 let open=null,panel=null;
 // Ten sam klik po zerwanym połączeniu idzie z tym samym numerem operacji, więc nie płaci dwa razy.
 const operations=new Map();
 function close(){if(!open)return;open=null;panel?.remove();panel=null;onClose();}
 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);render();
  try{state.data=await api.markTrader(state.character,npc.markTraderId);}catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  if(open===state)render();
 }
 async function act(action,input,done){
  const state=open;if(!state?.data||state.pending)return;
  state.pending=true;state.message='';render();
  const key=state.character+':'+action+':'+(input.itemId??'');
  const operationId=operations.get(key)??crypto.randomUUID();operations.set(key,operationId);
  try{
   state.data=await api.markTraderAction(state.character,state.npc.markTraderId,action,{...input,quantity:1,operationId});
   operations.delete(key);state.message=done;onChange();
  }catch(e){
   if(e.status&&e.status<500)operations.delete(key);
   state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';
   try{state.data=await api.markTrader(state.character,state.npc.markTraderId);}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 function render(){
  if(!open)return;
  const {data,npc,questId,message,pending}=open;
  const box=npcBox(data?.keeper.name??npc.label,[data?data.keeper.greeting:message||'Wczytywanie…']);
  box.classList.add('mark-npc');
  const action=(text,onclick,disabled=false,className='world-action')=>{
   const b=el('button',className,text);b.type='button';b.onclick=onclick;
   // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
   b.disabled=disabled;b.dataset.pending=disabled?'1':'0';box.append(b);
  };
  if(data){
   box.append(npcRewards('Twoje zasoby:',[{text:'Szczątki znaków',count:number(data.remnants),icon:icon('assets/items/szczatki-znakow.png')},{text:'Złoto',count:number(data.gold)}]));
   box.append(npcRewards('Oferta:',[{text:data.bag.name,count:number(data.bag.cost)+' szczątków',icon:icon(data.bag.image)},...data.offers.map(o=>({text:o.name,count:number(o.price)+' złota',icon:icon(o.image)}))]));
   if(message){const status=el('p','trader-hint',message);status.setAttribute('aria-live','polite');box.append(status);}
   action('Zrób: '+data.bag.name,()=>void act('exchange',{cost:data.bag.cost},'Dodano: '+data.bag.name+'.'),pending||BigInt(data.remnants)<BigInt(data.bag.cost));
   for(const offer of data.offers)action('Kup: '+offer.name,()=>void act('buy',{itemId:offer.id,price:offer.price},'Kupiono: '+offer.name+'.'),pending||BigInt(data.gold)<BigInt(offer.price));
  }
  if(questId)action('Misja',()=>{close();onQuest(questId);});
  action('Zamknij',close,false,'world-action secondary');
  panel.replaceChildren(box);
 }
 return {start,close};
}
