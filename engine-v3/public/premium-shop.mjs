// Sklep Premium za Zeni (okno po kliknięciu w Zeni). Ceny i limity pilnuje serwer.
import {artSource} from '/legacy-ui.mjs';

const errors={not_enough_zeni:'Masz za mało Zeni.',inventory_full:'Brak miejsca w ekwipunku.',price_changed:'Cena się zmieniła. Spróbuj jeszcze raz.',
 premium_unavailable:'Tego teraz nie można kupić.',premium_owned:'To już masz.',premium_limit:'Przekroczysz limit czasu (ulepszenia 90 dni, wzmocnienie gildii 24 h).'};
const payErrors={price_changed:'Cena pakietu się zmieniła. Sprawdź i spróbuj jeszcze raz.',pack_unavailable:'Tego pakietu już nie ma.',payments_unavailable:'Sprzedaż jest teraz wyłączona.',
 consent_required:'Zaznacz zgodę, żeby przejść do płatności.',payment_limit:'Za dużo prób płatności. Spróbuj za kilka minut.',payment_provider_failed:'Nie udało się otworzyć płatności. Spróbuj później.'};
export const payStatus={created:'rozpoczęta',pending:'czeka na potwierdzenie',paid:'opłacona',failed:'nieudana',expired:'wygasła',mismatch:'do sprawdzenia przez obsługę'};
export const zl=grosze=>(grosze/100).toLocaleString('pl-PL',{style:'currency',currency:'PLN'});
export const reversalText=order=>[order.refunded>0&&'zwrot '+zl(order.refunded),order.dispute&&'spór: '+order.dispute].filter(Boolean).join(' · ');
const tabs=[['play','Rozgrywka'],['upgrades','Ulepszenia'],['frames','Ramki']];
const el=(tag,className,...children)=>{const n=document.createElement(tag);if(className)n.className=className;n.append(...children.filter(x=>x!==null&&x!==undefined&&x!==false));return n;};
const button=(text,onclick,disabled=false,className='prem-button')=>{const b=el('button',className,text);b.type='button';b.onclick=onclick;b.disabled=disabled;return b;};
const num=n=>Number(n).toLocaleString('pl-PL');
const zeni=(amount,struck=null)=>el('span','prem-price',struck!==null&&el('s','',num(struck)),Object.assign(new Image(18,18),{src:'/engine-art/ui/zeni.png',alt:'Zeni'}),el('b','',num(amount)));
const art=path=>{const url=artSource(path);return url?Object.assign(new Image(64,64),{src:url,alt:'',className:'prem-art'}):el('span','prem-art');};
const left=until=>{const s=Math.max(0,Math.ceil((new Date(until)-Date.now())/1000)),p=n=>String(n).padStart(2,'0');return Math.floor(s/3600)+':'+p(Math.floor(s/60)%60)+':'+p(s%60);};
const countdown=(until,label)=>{const t=el('time','prem-until',label+left(until));t.dataset.until=until;t.dataset.label=label;return t;};
const optionLabel=(kind,id)=>kind==='days'?id+' dni':kind==='count'?id+' szt.':'1 szt.';

export function initPremiumShop({api,characterId,onChange,go=url=>location.assign(url)}){
 const dialog=el('dialog','prem-shop');dialog.setAttribute('aria-label','Sklep Premium');document.body.append(dialog);
 let data=null,payments=null,buying=false,consent=false,tab='play',history=false,message='',pending=false,character=null,timer=null;
 const chosen=new Map();
 const close=()=>dialog.close();
 dialog.addEventListener('close',()=>clearInterval(timer));
 // Zamyka kliknięcie w tło: start i koniec poza ramką, żeby przeciągnięcie ze środka nie zamykało.
 const outside=e=>{const r=dialog.getBoundingClientRect();return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
 let pressedOutside=false;
 dialog.addEventListener('pointerdown',e=>{pressedOutside=outside(e);});
 dialog.addEventListener('click',e=>{if(pressedOutside&&outside(e))close();});

 async function buy(key,option,price){
  if(pending)return;
  pending=true;message='';render();
  const mine=character;
  try{const next=await api.premiumBuy(mine,{operationId:crypto.randomUUID(),key,option,expectedPrice:price});if(mine===character){data=next;message='Kupione.';}onChange();}
  catch(e){message=errors[e.message]??'Nie udało się połączyć z serwerem.';try{data=await api.premium(mine);}catch{}}
  finally{pending=false;if(dialog.open)render();}
 }
 async function pay(pack){
  if(pending)return;
  if(!consent){message=payErrors.consent_required;render();return;}
  pending=true;message='Otwieranie płatności…';render();
  const mine=character;
  try{go((await api.checkout(mine,{packId:pack.id,expectedPrice:pack.price,consent})).url);}
  catch(e){message=payErrors[e.message]??'Nie udało się połączyć z serwerem.';try{payments=await api.payments(mine);}catch{/* zostaje poprzednia lista */}}
  finally{pending=false;if(dialog.open)render();}
 }
 function packs(){
  const box=el('input');box.type='checkbox';box.checked=consent;box.onchange=()=>{consent=box.checked;message='';render();};
  const link=el('a','','regulamin');link.href='/regulamin';link.target='_blank';link.rel='noopener';
  return el('div','prem-panel',el('h3','','Zakup Zeni'),el('p','prem-text','Zeni trafią na postać: ',el('b','',payments.character),'. Płatność obsługuje Stripe (BLIK, Przelewy24, karta); gra nie widzi danych karty.'),
   el('label','prem-consent',box,el('span','','Akceptuję ',link,' i chcę dostać Zeni natychmiast po opłaceniu. Wiem, że po ich dostarczeniu tracę prawo odstąpienia od umowy.')),
   el('div','prem-grid',...payments.packs.map(pack=>el('article','prem-card',el('header','',el('h4','',num(pack.zeni)+' Zeni')),
    el('footer','',el('b','',zl(pack.price)),button('Zapłać',()=>void pay(pack),pending||!consent))))));
 }
 function card(offer){
  const picked=offer.options.find(o=>o.id===chosen.get(offer.key))??offer.options[0];
  const choices=el('div','prem-options',...offer.options.map(o=>{
   const b=button('',()=>{chosen.set(offer.key,o.id);render();},false,'prem-option');
   b.setAttribute('aria-pressed',String(o.id===picked.id));
   b.append(el('span','',optionLabel(offer.kind,o.id),o.discount?el('em','',' −'+o.discount+'%'):null),zeni(o.price,o.original>o.price?o.original:null));
   return b;
  }));
  return el('article','prem-card',el('header','',art(offer.image),el('h4','',offer.name)),el('p','prem-text',offer.description),
   offer.until?countdown(offer.until,'Wygaśnie za: '):null,choices,offer.blocked?el('p','prem-blocked',offer.blocked):null,
   el('footer','',el('span','','Razem: ',zeni(picked.price)),button('Kup',()=>void buy(offer.key,picked.id,picked.price),pending||!!offer.blocked||Number(data.zeni)<picked.price)));
 }
 function upgradeRow(row,all=false){
  const picked=row.options.find(o=>o.id===chosen.get(row.key))??row.options[0];
  const select=el('select','',...row.options.map(o=>new Option(o.id+(o.id===1?' dzień':' dni'),o.id)));
  select.value=picked.id;select.setAttribute('aria-label','Czas: '+row.name);
  select.onchange=()=>{chosen.set(row.key,Number(select.value));render();};
  return el('div','prem-upgrade'+(all?' all':''),art(row.image),el('h4','',row.name),el('span','',row.until?countdown(row.until,'Bonus wygaśnie za: '):''),
   zeni(picked.price,picked.original>picked.price?picked.original:null),el('label','','Aktywuj na ',select),
   button('Aktywuj',()=>void buy(row.key,picked.id,picked.price),pending||Number(data.zeni)<picked.price));
 }
 function body(){
  const when=at=>el('small','',new Date(at).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'}));
  if(history){
   const spent=el('div','prem-panel prem-history',el('h3','','Historia zakupów'),data.history.length?el('ul','',...data.history.map(h=>
    el('li','',when(h.at),el('span','',h.name),zeni(h.price)))):el('p','','Nie kupiono jeszcze niczego.'));
   if(!payments?.orders.length)return spent;
   return el('div','',el('div','prem-panel prem-history',el('h3','','Płatności'),el('ul','',...payments.orders.map(o=>
    el('li','',when(o.created_at),el('span','',num(o.zeni)+' Zeni · '+o.character+' · '+payStatus[o.status]+(reversalText(o)?' · '+reversalText(o):'')),el('b','',zl(o.amount)))))),spent);
  }
  if(buying&&payments?.available)return packs();
  if(tab==='upgrades')return el('div','prem-upgrades',upgradeRow({...data.all,name:'Aktywuj wszystkie (−20%)'},true),...data.upgrades.map(row=>upgradeRow(row)));
  return el('div','prem-grid',...data.offers.map(card));
 }
 function render(){
  if(!data){dialog.replaceChildren(el('p','prem-text',message||'Wczytywanie…'),button('Zamknij',close));return;}
  const scroll=dialog.scrollTop,soon=text=>{const b=button(text,null,true);b.append(el('small','','wkrótce'));return b;};
  const s=data.starter;
  const head=el('div','prem-head',
   el('div','prem-zeni',Object.assign(new Image(96,96),{src:'/engine-art/ui/zeni.png',alt:''}),
    el('div','',el('h3','','Zeni'),el('p','','Aktualnie posiadasz: ',zeni(data.zeni)),
     el('div','prem-actions',payments?.available?button(buying&&!history?'← Oferta':'Zakup Zeni',()=>{buying=history||!buying;history=false;message='';render();}):null,button(history?'← Oferta':'Historia',()=>{history=!history;message='';render();},false,'prem-button ghost'),soon('Kupony Zeni'),soon('Użyj Kodu')))),
   el('article','prem-card prem-starter',el('header','',art(s.image),el('h4','','Pakiet Startowy')),el('p','prem-text','Jednorazowa oferta dla każdej postaci:'),
    el('ul','',...s.contents.map(c=>el('li','',c.name+(c.quantity>1?' ×'+c.quantity:'')))),
    el('footer','',zeni(s.price,s.original),el('span','prem-promo','Promocja'),button(s.bought?'Kupiony':'Kup',()=>void buy(s.key,1,s.price),pending||s.bought||Number(data.zeni)<s.price))));
  const nav=el('nav','prem-tabs',...tabs.map(([id,name])=>{
   const frames=id==='frames',b=button(frames?name+' · wkrótce':name,()=>{tab=id;history=false;buying=false;render();},frames,'prem-tab');
   b.setAttribute('aria-pressed',String(tab===id&&!history&&!buying));return b;
  }));
  const status=el('p','prem-status',message);status.setAttribute('aria-live','polite');
  const x=button('✕',close,false,'prem-close');x.setAttribute('aria-label','Zamknij sklep');
  dialog.replaceChildren(x,el('h2','',Object.assign(new Image(40,40),{src:'/engine-art/ui/zeni.png',alt:''}),'Sklep Premium'),head,nav,status,body());
  dialog.scrollTop=scroll;
 }
 return {
  // note: komunikat po powrocie ze strony płatności; sam powrót niczego nie dopisuje.
  async open(note=''){
   const id=characterId();if(!id)return;
   if(id!==character){data=null;payments=null;chosen.clear();}
   character=id;message=note;history=false;buying=false;consent=false;render();
   if(!dialog.open)dialog.showModal();
   clearInterval(timer);timer=setInterval(()=>{for(const t of dialog.querySelectorAll('time[data-until]'))t.textContent=t.dataset.label+left(t.dataset.until);},1000);
   // Płatności osobno: ich brak albo błąd nie może blokować sklepu za Zeni.
   const paid=api.payments(id).catch(()=>null);
   try{data=await api.premium(id);payments=await paid;}catch(e){message=errors[e.message]??'Nie udało się połączyć z serwerem.';}
   if(dialog.open&&id===character)render();
  },
  close
 };
}
