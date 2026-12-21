// Skrzynia Postaci: wybór pakowanej postaci, otwarcie i podgląd założonych przedmiotów.
import {bindTooltip,itemArtMarkup,boxLines} from '/legacy-ui.mjs';

const errors={box_full:'Ta skrzynia jest już zapakowana.',box_empty:'Ta skrzynia jest pusta.',box_character:'Tej postaci nie można spakować.',
 box_name_mismatch:'Wpisany nick się nie zgadza.',box_blocked:'Najpierw zakończ sprawy tej postaci.',
 box_slot_limit:'Osiągnięto limit postaci na tym koncie! Zwiększ limit',box_name_taken:'Masz już postać o takim nicku. Zmień go, zanim otworzysz skrzynię.',
 item_unavailable:'Tego przedmiotu nie ma już w plecaku.',inventory_full:'Brak miejsca w ekwipunku.'};
const el=(tag,className,...children)=>{const n=document.createElement(tag);if(className)n.className=className;n.append(...children.filter(x=>x!==null&&x!==undefined&&x!==false));return n;};
const button=(text,onclick,className='prem-button')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;return b;};

export function initCharacterBox({api,characterId,onDone}){
 const dialog=el('dialog','prem-shop char-box');document.body.append(dialog);
 let pending=false;
 const close=()=>dialog.close();
 function show(title,...body){
  dialog.setAttribute('aria-label',title);
  const x=button('✕',close,'prem-close');x.setAttribute('aria-label','Zamknij');
  dialog.replaceChildren(x,el('h2','',title),...body);
  if(!dialog.open)dialog.showModal();
 }
 // Jedno id operacji na okno: powtórne kliknięcie po zerwanym połączeniu nie wykona akcji drugi raz.
 async function act(status,input,done){
  if(pending)return;
  pending=true;status.textContent='';
  try{const result=await api.characterBox(characterId(),input);close();await onDone(result,done(result.receipt));}
  catch(e){status.textContent=errors[e.message]??'Nie udało się połączyć z serwerem.';}
  finally{pending=false;}
 }
 const statusLine=()=>{const p=el('p','prem-status');p.setAttribute('aria-live','polite');return p;};
 async function pack(item){
  const operationId=crypto.randomUUID(),status=statusLine();
  show('Zapakuj postać',el('p','prem-text','Wczytywanie…'));
  let candidates;
  try{candidates=(await api.characterBox(characterId(),{action:'boxCandidates'})).receipt.candidates;}
  catch(e){return show('Zapakuj postać',el('p','prem-blocked',errors[e.message]??'Nie udało się połączyć z serwerem.'));}
  if(!candidates.length)return show('Zapakuj postać',el('p','prem-text','Na tym koncie nie ma innej postaci do spakowania.'));
  const confirm=el('form','box-confirm');confirm.hidden=true;
  const list=candidates.map(candidate=>{
   const choose=button('Wybierz',()=>{
    const name=el('input');name.required=true;name.autocomplete='off';name.setAttribute('aria-label','Nick pakowanej postaci');
    confirm.onsubmit=e=>{e.preventDefault();void act(status,{action:'boxPack',itemId:item.id,targetId:candidate.id,name:name.value,operationId},r=>'Zapakowano postać „'+r.packed+'”.');};
    const submit=el('button','prem-button','Zapakuj');submit.type='submit';
    confirm.replaceChildren(el('p','prem-text','Postać „'+candidate.name+'” zniknie z konta i trafi do skrzyni razem z ekwipunkiem i walutami. Czas bonusów płynie dalej. Poczta i lista znajomych tej postaci zostaną usunięte na zawsze. Aby potwierdzić, przepisz jej nick:'),name,submit);
    confirm.hidden=false;status.textContent='';name.focus();
   });
   choose.disabled=candidate.blockers.length>0;
   return el('article','prem-card',el('header','',el('h4','',candidate.name+' · poziom '+candidate.level)),
    ...candidate.blockers.map(text=>el('p','prem-blocked',text)),el('footer','',choose));
  });
  show('Zapakuj postać',el('div','prem-grid',...list),confirm,status);
 }
 function open(item){
  const operationId=crypto.randomUUID(),status=statusLine();
  show('Otwórz Skrzynię Postaci',el('p','prem-text','Postać „'+item.box.name+'” dołączy do tego konta, a skrzynia zniknie. Magazyn trzeba będzie wykupić od nowa.'),
   el('p','',button('Otwórz',()=>void act(status,{action:'boxOpen',itemId:item.id,operationId},r=>'Postać „'+r.opened+'” dołączyła do konta.'))),status);
 }
 function preview(item){
  const worn=item.box.worn.map(row=>{
   const cell=el('button','inv-cell has-item');cell.type='button';cell.setAttribute('aria-label',row.definition?.name??row.definition_id);
   cell.innerHTML=itemArtMarkup(row);bindTooltip(cell,row,()=>({level:item.box.level}));return cell;
  });
  const lines=el('div','prem-text');lines.innerHTML=boxLines(item.box);
  show(item.box.name,lines,el('h3','','Założone przedmioty'),worn.length?el('div','box-worn',...worn):el('p','prem-text','Postać nie ma nic założonego.'));
 }
 return {pack,open,preview};
}
