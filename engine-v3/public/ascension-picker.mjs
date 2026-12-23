// Etap z nagrodą „Wyniesienie techniki”: puste okienko otwiera mniejsze okno z grafikami posiadanych technik.
// Zatwierdza zwykły przycisk etapu; do wyboru techniki pozostaje szary.
import {techniqueImage} from '/technique-art.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(className,onclick)=>{const b=el('button',className);b.type='button';b.onclick=onclick;return b;};
export function initAscensionPicker({api,characterId,host,onChange}){
 let key=null,data=null,loading=false,chosen=null,active=false;
 const dialog=el('dialog','ascension-dialog');dialog.setAttribute('aria-label','Wybierz technikę do wyniesienia');document.body.append(dialog);
 const picked=()=>data?.techniques?.find(t=>t.id===chosen)??null;
 const tile=t=>{const name=el('span','',t.name),art=techniqueImage(t);art.classList.add('ascension-art');return [art,name];};
 function open(){
  const grid=el('div','ascension-grid');
  grid.append(...data.techniques.map(t=>{const b=button('ascension-tile',()=>{chosen=t.id;dialog.close();draw();onChange();});b.append(...tile(t));b.setAttribute('aria-pressed',String(t.id===chosen));return b;}));
  const close=button('ascension-close',()=>dialog.close());close.textContent='Anuluj';
  dialog.replaceChildren(el('h2','','Wybierz technikę'),grid,close);dialog.showModal();
 }
 function draw(){
  const note=text=>el('p','ascension-note',text);
  if(!data){host.replaceChildren(note('Wczytywanie technik…'));return;}
  if(data.error){host.replaceChildren(note('Nie udało się wczytać technik. Otwórz rozmowę ponownie.'));return;}
  if(data.taken){host.replaceChildren(note('Masz już wyniesioną technikę. Ten etap zaliczysz bez kolejnego wyniesienia.'));return;}
  if(!data.kinds.includes('divine')){host.replaceChildren(note('Brakuje Ci co najmniej 1 punktu Boskiej KI.'));return;}
  if(!data.techniques.length){host.replaceChildren(note('Nie masz jeszcze żadnej techniki bojowej.'));return;}
  const t=picked(),slot=button('ascension-slot',open);
  if(t)slot.append(...tile(t));else slot.append(el('span','ascension-empty','+'),el('span','','Wybierz technikę'));
  host.replaceChildren(el('h3','','Wyniesienie na Boską'),slot,note(t?'Po zatwierdzeniu wybór jest wiążący.':'Kliknij okienko i wybierz technikę.'));
 }
 return {
  // Po odświeżeniu postaci czytamy stan od nowa; wybór zostaje.
  reset(){key=null;},
  render(q,blocked){
   active=!!q?.started&&!!q.rewards?.some(r=>r.type==='technique-ascension');host.hidden=!active;
   if(!active){chosen=null;data=null;key=null;if(dialog.open)dialog.close();return;}
   const next=characterId()+':'+q.id+':'+q.stepIndex;
   if(next!==key&&!loading){
    if(key!==null){chosen=null;data=null;}
    key=next;loading=true;
    api.ascension(characterId()).then(x=>x.ascension,()=>({error:true})).then(x=>{loading=false;data=x;if(!x.techniques?.some(t=>t.id===chosen))chosen=null;draw();onChange();});
   }
   draw();
   for(const b of host.querySelectorAll('button'))b.disabled=blocked;
  },
  // Etap bez nagrody do przyznania (postać już wyniesiona) można zatwierdzić bez wyboru.
  blocked(){return active&&!(data?.taken||data?.kinds?.includes('divine')&&picked());},
  value(){return active&&!data?.taken?chosen??undefined:undefined;}
 };
}
