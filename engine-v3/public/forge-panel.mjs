// Kowal: rozmowa w panelu po prawej i okno wymiany smoczego pyłu.
import {itemArtMarkup} from '/legacy-ui.mjs';
import {exchangeCost} from '/forge-rules.mjs';
const errors={not_enough_gold:'Masz za mało złota.',not_enough_dust:'Masz za mało pyłu.',inventory_full:'Brak miejsca w ekwipunku.',smith_too_far:'Podejdź bliżej kowala.',smith_unavailable:'Ten kowal jest teraz niedostępny.',price_changed:'Cena się zmieniła. Spróbuj jeszcze raz.',travel_active:'Postać leci.',shop_busy:'Najpierw zakończ walkę.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.'};
export const maxExchange=1000;
const number=n=>BigInt(n).toLocaleString('pl-PL');
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=text;return n;};
const button=(text,onclick,className='')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};

export function initForgePanel({api,characterId,side,onChange,onQuest,onClose}){
 let open=null; // {npc,character,data,from,to,quantity,listOpen,pending,message,questId}
 let panel=null,dialog=null;
 // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
 const off=(node,value)=>{node.disabled=value;node.dataset.pending=value?'1':'0';};

 function closeWindow(){const d=dialog;dialog=null;d?.close();d?.remove();}
 function close(){
  if(!open)return;
  open=null;closeWindow();panel?.remove();panel=null;onClose();
 }
 async function start(npc,{questId=null}={}){
  close();
  const state=open={npc,character:characterId(),data:null,from:0,to:null,quantity:1,listOpen:false,pending:false,message:'',questId};
  panel=el('div','trader-panel');side.append(panel);renderTalk();
  try{state.data=await api.forge(state.character,npc.smithId);}catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  if(open===state)renderTalk();
 }
 // Te same klasy co okno questa, więc rozmowa wygląda jak reszta gry.
 function renderTalk(){
  const {data,npc,questId,message}=open;
  const box=el('div','dbi-quest-panel'),story=el('section','dbi-quest-story'),buttons=el('div','dbi-quest-buttons');
  story.append(el('p','',data?data.smith.greeting:message||'Wczytywanie…'));
  if(data)buttons.append(button('⚒️ Wymień',openWindow,'world-action'));
  if(questId)buttons.append(button('📜 Misja',()=>{close();onQuest(questId);},'world-action'));
  buttons.append(button('Zamknij',close,'world-action secondary'));
  box.append(el('header','dbi-quest-title',data?.smith.name??npc.label),story,buttons);
  panel.replaceChildren(box);
 }
 function openWindow(){
  if(dialog||!open?.data)return;
  Object.assign(open,{to:null,quantity:1,listOpen:false,message:''});
  const node=dialog=el('dialog','forge-dialog');node.setAttribute('aria-label','Wymiana smoczego pyłu');
  node.addEventListener('close',()=>{node.remove();if(dialog===node)dialog=null;});
  document.body.append(node);render();node.showModal();
 }
 // Kafelek pyłu: obrazek, kolor i (poza pyłem do kupienia) ile go mam.
 function dust(index,onclick,owned=true){
  const tier=open.data.tiers[index],node=button('',onclick,'forge-dust');node.dataset.tier=String(index);
  const art=el('span','forge-art');art.innerHTML=itemArtMarkup({definition_id:tier.itemId,definition:{image:tier.image}});
  node.append(art,el('strong','',tier.label+' pył'));
  if(owned)node.append(el('small','','masz: '+number(tier.owned)));
  return node;
 }
 function render(){
  if(!open||!dialog)return;
  const {data,from,to,listOpen,pending}=open;
  const source=el('div','forge-source'),pick=dust(from,()=>{open.listOpen=!open.listOpen;render();});
  pick.setAttribute('aria-expanded',String(listOpen));pick.setAttribute('aria-label','Płacę pyłem: '+data.tiers[from].label);
  source.append(el('span','forge-caption','Płacę ▾'),pick);
  if(listOpen){
   const list=el('div','forge-list');
   data.tiers.forEach((tier,index)=>list.append(dust(index,()=>{
    open.from=index;open.listOpen=false;open.message='';if(open.to!==null&&open.to<=index)open.to=null;render();
   })));
   source.append(list);
  }
  const targets=el('div','forge-targets');
  for(let index=1;index<data.tiers.length;index++){
   const node=dust(index,()=>{open.to=index;open.message='';render();},false);
   off(node,pending||index<=from);node.setAttribute('aria-pressed',String(index===to));targets.append(node);
  }
  const form=el('div','forge-form'),amount=el('input'),label=el('label','','Ilość pyłu');
  amount.type='number';amount.min='1';amount.max=String(maxExchange);amount.step='1';amount.value=String(open.quantity||'');label.append(amount);
  const cost=el('p','forge-cost'),confirm=button('Zatwierdź',()=>void exchange(),'world-action'),cancel=button('Anuluj',closeWindow,'world-action secondary');
  // Tylko koszt i przycisk, żeby pole ilości nie traciło kursora podczas pisania.
  function update(){
   const n=open.quantity,valid=Number.isInteger(n)&&n>=1&&n<=maxExchange,price=valid?exchangeCost(data,from,to,n):null;
   const lacking=price&&(price.dust>BigInt(data.tiers[from].owned)||price.gold>BigInt(data.gold));
   cost.textContent=!valid?'Wpisz liczbę od 1 do '+maxExchange+'.':to===null?'Wybierz pył, który chcesz dostać.'
    :'Koszt: '+number(price.dust)+' × '+data.tiers[from].label.toLocaleLowerCase('pl')+' pył i '+number(price.gold)+' złota';
   cost.classList.toggle('is-short',Boolean(lacking));
   off(confirm,pending||!price||Boolean(lacking));
  }
  amount.oninput=()=>{open.quantity=amount.valueAsNumber;update();};update();
  form.append(label,cost,confirm,cancel);
  const row=el('div','forge-row');row.append(source,el('span','forge-arrow','➜'),targets,form);
  const status=el('p','forge-status',open.message);status.setAttribute('aria-live','polite');
  dialog.replaceChildren(el('h3','','Wymiana smoczego pyłu'),row,el('p','forge-gold','Twoje złoto: '+number(data.gold)),status);
 }
 async function exchange(){
  const state=open;if(!state?.data||state.pending)return;
  const price=exchangeCost(state.data,state.from,state.to,state.quantity);if(!price)return;
  state.pending=true;state.message='';render();
  try{
   state.data=await api.forgeExchange(state.character,state.npc.smithId,{from:state.from,to:state.to,quantity:state.quantity,dust:price.dust.toString(),gold:price.gold.toString(),operationId:crypto.randomUUID()});
   state.message='Wymieniono.';onChange();
  }catch(e){
   state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';
   try{state.data=await api.forge(state.character,state.npc.smithId);}catch{}
  }finally{state.pending=false;if(open===state)render();}
 }
 return {
  start,close,isOpen:()=>!!open,
  // Odejście od kowala, walka albo zmiana postaci kończą rozmowę.
  sync(world){
   if(!open)return;
   const p=world?.position;
   if(open.character!==characterId()||world?.battle?.status==='running'||!p||world.map?.id!==open.npc.mapId||Math.hypot(p.x-open.npc.x,p.y-open.npc.y)>=80)close();
  }
 };
}
