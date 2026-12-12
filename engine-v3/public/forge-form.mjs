// Kreator → Kowale: kowale z powitaniem i jedna wspólna wymiana smoczego pyłu.
import {defaultGreeting} from './forge-rules.mjs';
import {confirmClick} from './confirm-click.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,onclick)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;return b;};

export function forgeForm(host,data,{items=[],artUrl=()=>null,onChange=()=>{}}={}){
 const rules=structuredClone(data),defs=new Map(items.map(i=>[i.id,i.data]));
 let selected=rules.smiths[0]?.id??null;
 const field=(label,control)=>{const wrap=el('label','',label);wrap.append(control);return wrap;};
 const picture=id=>{const url=artUrl(defs.get(id)?.image);if(!url)return el('span','shop-art','📦');const img=el('img','shop-art');img.src=url;img.alt='';return img;};
 const number=(value,min,write)=>{const input=el('input');input.type='number';input.min=String(min);input.step='1';input.value=value;input.oninput=()=>{write(Number.isSafeInteger(input.valueAsNumber)?input.valueAsNumber:-1);onChange();};return input;};
 const text=(value,max,write)=>{const input=el('input');input.value=value;input.maxLength=max;input.oninput=()=>{write(input.value);onChange();};return input;};

 const smiths=el('section'),exchange=el('section');
 function renderSmiths(){
  const smith=rules.smiths.find(s=>s.id===selected),pick=el('select');
  pick.append(...rules.smiths.map(s=>new Option(s.name,s.id)));pick.value=selected??'';
  pick.onchange=()=>{selected=pick.value;renderSmiths();};
  const top=el('div','shop-bar');top.append(field('Kowal',pick),button('+ Nowy kowal',()=>{
   const id='kowal-'+crypto.randomUUID().slice(0,8);
   rules.smiths.push({id,name:'Kowal '+(rules.smiths.length+1),greeting:defaultGreeting});selected=id;onChange();renderSmiths();
  }));
  smiths.replaceChildren(el('h3','','Kowale'),top);
  if(!smith){smiths.append(el('p','','Dodaj pierwszego kowala. Potem w edytorze mapy wskaż NPC i wybierz go w polu „Kowal”.'));return;}
  const hello=el('textarea');hello.value=smith.greeting;hello.maxLength=500;hello.oninput=()=>{smith.greeting=hello.value;onChange();};
  smiths.append(field('Nazwa kowala',text(smith.name,80,v=>{smith.name=v;pick.selectedOptions[0].textContent=v;})),field('Powitanie w rozmowie',hello),
   button('🗑 Usuń kowala',()=>{
    if(!confirmClick('Usunąć kowala „'+smith.name+'”?'))return;
    rules.smiths.splice(rules.smiths.indexOf(smith),1);selected=rules.smiths[0]?.id??null;onChange();renderSmiths();
   }));
 }
 function renderExchange(){
  const list=el('div','shop-list');
  rules.tiers.forEach((tier,index)=>{
   const line=el('div','shop-row'),pick=el('select');
   pick.append(...items.map(i=>new Option((i.data.name??i.id)+' ['+i.id+']',i.id)));pick.value=tier.itemId;
   pick.onchange=()=>{tier.itemId=pick.value;onChange();renderExchange();};
   line.append(picture(tier.itemId),field('Nazwa koloru',text(tier.label,30,v=>tier.label=v)),field('Przedmiot',pick));
   if(index)line.append(field('Ile sztuk niższego = 1 szt.',number(tier.rate,1,v=>tier.rate=v)),field('Złoto za 1 otrzymaną szt.',number(tier.gold,0,v=>tier.gold=v)));
   list.append(line);
  });
  exchange.replaceChildren(el('h3','','Wymiana pyłu'),el('p','','Te same stawki obowiązują u wszystkich kowali. Kolejność od najniższego pyłu do najwyższego.'),list);
 }
 renderSmiths();renderExchange();
 host.replaceChildren(smiths,exchange);
 return ()=>structuredClone(rules);
}
