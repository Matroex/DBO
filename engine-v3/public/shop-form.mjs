// Kreator → Handlarze: handlarze z towarem i cenami oraz lista przedmiotów, które gracz może sprzedać.
import {salePrice} from './shop-rules.mjs';
import {confirmClick} from './confirm-click.mjs';
import {multiButton,listLimits} from './creator-multi.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,onclick)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;return b;};

export function shopForm(host,data,{items=[],artUrl=()=>null,onChange=()=>{}}={}){
 const rules=structuredClone(data),defs=new Map(items.map(i=>[i.id,i.data]));
 // Kilka przedmiotów ma tę samą nazwę, więc wtedy dopisujemy identyfikator.
 const nameOf=id=>{const name=defs.get(id)?.name??id;return items.some(i=>i.id!==id&&i.data.name===name)?name+' ['+id+']':name;};
 let selected=rules.traders[0]?.id??null,addSearch='',saleSearch='';
 const changed=()=>{onChange();};
 const picture=id=>{const url=artUrl(defs.get(id)?.image);if(!url)return el('span','shop-art','📦');const img=el('img','shop-art');img.src=url;img.alt='';img.loading='lazy';return img;};
 const field=(label,control)=>{const wrap=el('label','',label);wrap.append(control);return wrap;};
 const number=(value,min,write)=>{const input=el('input');input.type='number';input.min=String(min);input.step='1';input.value=value;input.oninput=()=>{write(Number.isSafeInteger(input.valueAsNumber)?input.valueAsNumber:-1);changed();};return input;};
 const search=(value,write)=>{const input=el('input');input.type='search';input.placeholder='Szukaj przedmiotu…';input.value=value;input.oninput=()=>write(input.value);return input;};
 const matches=(id,query)=>nameOf(id).toLocaleLowerCase('pl').includes(query.trim().toLocaleLowerCase('pl'));

 const defaultPrice=id=>{const sell=defs.get(id)?.sell;return Number.isSafeInteger(sell)&&sell>0?sell*2:10;};

 const traders=el('section','shop-traders'),sale=el('section','shop-sale');
 function renderTraders(){
  const trader=rules.traders.find(t=>t.id===selected);
  const pick=el('select');
  pick.append(...rules.traders.map(t=>new Option(t.name,t.id)));pick.value=selected??'';
  pick.onchange=()=>{selected=pick.value;renderTraders();};
  const add=button('+ Nowy handlarz',()=>{
   const id='handlarz-'+crypto.randomUUID().slice(0,8);
   rules.traders.push({id,name:'Handlarz '+(rules.traders.length+1),greeting:'Witaj! Czego potrzebujesz?',stock:[]});selected=id;changed();renderTraders();
  });
  const top=el('div','shop-bar');top.append(field('Handlarz',pick),add);
  traders.replaceChildren(el('h3','','Handlarze i ich towar'),top);
  if(!trader){traders.append(el('p','','Dodaj pierwszego handlarza. Potem w edytorze mapy wskaż NPC i wybierz go w polu „Handlarz”.'));return;}
  const title=el('input');title.value=trader.name;title.maxLength=80;title.oninput=()=>{trader.name=title.value;pick.selectedOptions[0].textContent=title.value;changed();};
  const hello=el('textarea');hello.value=trader.greeting;hello.maxLength=500;hello.oninput=()=>{trader.greeting=hello.value;changed();};
  traders.append(field('Nazwa handlarza',title),field('Powitanie w rozmowie',hello),el('h4','','Towar na sprzedaż (cena za 1 sztukę)'));
  const stock=el('div','shop-list');
  for(const row of trader.stock){
   const line=el('div','shop-row');
   line.append(picture(row.itemId),el('strong','',nameOf(row.itemId)),field('Cena w złocie',number(row.price,1,v=>row.price=v)),
    button('Usuń',()=>{trader.stock.splice(trader.stock.indexOf(row),1);changed();renderTraders();}));
   stock.append(line);
  }
  if(!trader.stock.length)stock.append(el('p','','Ten handlarz nic jeszcze nie sprzedaje.'));
  const catalog=el('div','shop-grid');
  const fill=()=>catalog.replaceChildren(...items.filter(i=>!trader.stock.some(r=>r.itemId===i.id)&&matches(i.id,addSearch)).map(i=>{
   const b=button('',()=>{trader.stock.push({itemId:i.id,price:defaultPrice(i.id)});changed();renderTraders();});
   b.className='shop-pick';b.append(picture(i.id),el('span','',nameOf(i.id)));return b;
  }));
  fill();
  const more=el('details');more.open=!trader.stock.length;
  more.append(el('summary','','+ Dodaj przedmiot do towaru'),search(addSearch,v=>{addSearch=v;fill();}),catalog);
  const many=multiButton(()=>({options:items.map(i=>[i.id,nameOf(i.id)]),taken:trader.stock.map(r=>r.itemId),limit:listLimits.shopStock-trader.stock.length,
   fields:[{key:'price',label:'Cena w złocie (puste = domyślna)',min:1,step:1,optional:true}],
   add:(ids,{price})=>{trader.stock.push(...ids.map(itemId=>({itemId,price:price??defaultPrice(itemId)})));changed();renderTraders();}}));
  traders.append(stock,many,more,button('🗑 Usuń handlarza',()=>{
   if(!confirmClick('Usunąć handlarza „'+trader.name+'”?'))return;
   rules.traders.splice(rules.traders.indexOf(trader),1);selected=rules.traders[0]?.id??null;changed();renderTraders();
  }));
 }
 function renderSale(){
  const list=el('div','shop-list');
  const fill=()=>list.replaceChildren(...items.filter(i=>matches(i.id,saleSearch)).map(i=>{
   const effective=()=>salePrice(rules,i.id,i.data);
   const current=Object.hasOwn(rules.sale,i.id)?rules.sale[i.id]:{sellable:effective()!==null,price:effective()??(Number.isSafeInteger(i.data.sell)&&i.data.sell>0?i.data.sell:1)};
   const allowed=el('input');allowed.type='checkbox';allowed.checked=current.sellable&&current.price>0;
   const price=number(current.price,1,v=>{rules.sale[i.id]={sellable:allowed.checked,price:v};warn();});price.disabled=!allowed.checked;
   const warning=el('small','shop-warning');
   const warn=()=>{
    const gain=effective(),cheap=rules.traders.flatMap(t=>t.stock).find(r=>r.itemId===i.id&&gain!==null&&gain>r.price);
    warning.textContent=cheap?'Uwaga: sprzedaż droższa niż zakup u handlarza — darmowe złoto.':'';
   };
   allowed.onchange=()=>{rules.sale[i.id]={sellable:allowed.checked,price:allowed.checked?Math.max(1,price.valueAsNumber||1):0};if(allowed.checked)price.value=rules.sale[i.id].price;price.disabled=!allowed.checked;warn();changed();};
   warn();
   const line=el('div','shop-row'),check=el('label','shop-check');check.append(allowed,' można sprzedać');
   line.append(picture(i.id),el('strong','',nameOf(i.id)),check,field('Cena skupu',price),warning);
   return line;
  }));
  fill();
  sale.replaceChildren(el('h3','','Skup od graczy'),el('p','','Jedna lista dla wszystkich handlarzy. Nowe przedmioty pojawiają się tu same.'),search(saleSearch,v=>{saleSearch=v;fill();}),list);
 }
 renderTraders();renderSale();
 host.replaceChildren(traders,sale);
 return ()=>structuredClone(rules);
}
