// Starszy Kai: rozmowa w panelu po prawej; technikę wybiera się w tym samym oknie co przy wyniesieniu w misji.
import {npcBox} from '/hunter-panel.mjs';
import {initAscensionPicker} from '/ascension-picker.mjs';
const errors={kai_too_far:'Podejdź bliżej.',shop_busy:'Najpierw dokończ walkę.',travel_active:'Jesteś w podróży.',world_publication_busy:'Mapy są właśnie publikowane. Spróbuj za chwilę.',ascension_resource_missing:'Brakuje Ci co najmniej 1 punktu Boskiej KI.',ascension_locked:'Najpierw przejdź pierwsze wyniesienie w misji.',quest_choice_unavailable:'Masz już wyniesioną technikę.',quest_choice_required:'Tej techniki nie można wynieść.'};
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};

export function initElderKaiPanel({api,characterId,side,onChange,onQuest,onClose}){
 let open=null,panel=null;
 const host=el('div','quest-ascension');
 const picker=initAscensionPicker({api,characterId,host,onChange:()=>render()});
 function close(){if(!open)return;open=null;picker.render(null);panel?.remove();panel=null;onClose();}
 async function start(npc,{questId=null}={}){
  close();picker.reset();
  const state=open={npc,character:characterId(),data:null,pending:false,message:'',questId};
  panel=el('div','trader-panel kai-panel');side.append(panel);render();
  try{state.data=(await api.elderKai(state.character)).ascension;}catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  if(open===state)render();
 }
 async function ascend(){
  const state=open,techniqueId=picker.value();if(!techniqueId||state.pending)return;
  state.pending=true;state.message='';render();
  try{state.data=(await api.elderKaiAscend(state.character,techniqueId)).ascension;state.message='Technika wyniesiona.';onChange();}
  catch(e){state.message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  finally{state.pending=false;if(open===state)render();}
 }
 function greeting(data){
  if(!data)return 'Wczytywanie…';
  if(!data.ascended)return 'Jeszcze nie jesteś gotów. Wróć, gdy pierwsze wyniesienie będzie za tobą.';
  return data.taken?'Nosisz już wyniesienie. Jedna postać, jedna wyniesiona technika.':'Znów mogę wynieść jedną z twoich technik.';
 }
 function render(){
  if(!open)return;
  const {data,npc,questId,message,pending}=open;
  const box=npcBox(npc.label,[greeting(data)]);
  const action=(text,onclick,disabled=false,className='world-action')=>{
   const b=el('button',className,text);b.type='button';b.onclick=onclick;
   // Ogólne odświeżanie gry włącza każdy przycisk bez data-pending="1".
   b.disabled=disabled;b.dataset.pending=disabled?'1':'0';box.append(b);
  };
  const choosing=!!data?.ascended&&!data.taken;
  picker.render(choosing?{started:true,id:'elder-kai',stepIndex:0,rewards:[{type:'technique-ascension'}]}:null,pending);
  if(choosing)box.append(host);
  if(message){const status=el('p','trader-hint',message);status.setAttribute('aria-live','polite');box.append(status);}
  if(choosing)action('Wynieś technikę',()=>void ascend(),pending||!picker.value()||picker.blocked());
  if(questId)action('Misja',()=>{close();onQuest(questId);});
  action('Zamknij',close,false,'world-action secondary');
  panel.replaceChildren(box);
 }
 return {
  start,close,isOpen:()=>!!open,
  // Odejście od NPC, zmiana mapy, walka albo zmiana postaci kończą rozmowę.
  sync(world){
   if(!open)return;
   const p=world?.position;
   if(open.character!==characterId()||world?.battle?.status==='running'||!p||world.map?.id!==open.npc.mapId||Math.hypot(p.x-open.npc.x,p.y-open.npc.y)>=80)close();
  }
 };
}
