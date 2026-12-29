// Kreator → Pakiety Zeni za pieniądze oraz historia płatności dla admina. Cena w formularzu w zł, w danych w groszach.
import {payStatus,zl,reversalText} from './premium-shop.mjs';
export function zeniPackForm(host,data,{onChange=()=>{},loadPayments}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const button=(text,onclick)=>{const b=el('button',text);b.type='button';b.onclick=onclick;return b;};
 const number=(label,value,write,step)=>{
  const wrap=el('label',label),input=el('input');input.type='number';input.min='1';input.step=step;input.value=value;
  input.oninput=()=>{write(input.valueAsNumber);onChange(data);};wrap.append(input);return wrap;
 };
 const list=el('div'),history=el('div');
 function render(){
  list.replaceChildren(...data.packs.map((pack,i)=>{
   const row=el('div');row.className='fields';
   row.append(number('Liczba Zeni',pack.zeni,v=>pack.zeni=v,'1'),number('Cena (zł)',pack.price/100,v=>pack.price=Math.round(v*100),'0.01'),
    button('Usuń pakiet',()=>{data.packs.splice(i,1);render();onChange(data);}));
   return row;
  }));
 }
 const enabled=el('label','Sprzedaż włączona'),box=el('input');box.type='checkbox';box.checked=data.enabled;box.onchange=()=>{data.enabled=box.checked;onChange(data);};enabled.prepend(box);
 const show=button('Pokaż płatności graczy',async()=>{
  history.replaceChildren(el('p','Wczytywanie…'));
  try{
   const {orders,unmatched}=await loadPayments();
   const table=(heads,rows)=>{const t=el('table'),tr=cells=>{const r=el('tr');r.append(...cells);return r;};t.append(tr(heads.map(h=>el('th',h))),...rows.map(cells=>tr(cells.map(c=>el('td',String(c))))));return t;};
   const date=at=>new Date(at).toLocaleString('pl-PL');
   history.replaceChildren(el('h3','Płatności (200 ostatnich)'),
    orders.length?table(['Data','Konto','Postać','Zeni','Kwota','Stan','Zwroty i spory'],orders.map(o=>[date(o.created_at),o.login,o.character,o.zeni,zl(o.amount),payStatus[o.status],reversalText(o)])):el('p','Nie ma jeszcze płatności.'),
    ...(unmatched.length?[el('h3','Zwroty i spory bez zamówienia w grze'),table(['Data','Rodzaj','Płatność Stripe','Kwota','Stan'],unmatched.map(r=>[date(r.updated_at),r.kind==='refund'?'zwrot':'spór',r.payment_intent??r.stripe_id,zl(r.amount),r.status]))]:[]));
  }catch{history.replaceChildren(el('p','Nie udało się pobrać płatności.'));}
 });
 show.dataset.preview='';
 host.replaceChildren(enabled,list,button('+ Dodaj pakiet',()=>{data.packs.push({id:'zeni-'+crypto.randomUUID().slice(0,8),zeni:100,price:1000});render();onChange(data);}),show,history);
 render();
 return ()=>data;
}
