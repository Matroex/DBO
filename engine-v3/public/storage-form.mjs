// Kreator → Bulma: NPC z powitaniem oraz wspólne ceny magazynu i kapsuły.
import {defaultGreeting,capsuleSlots,capsuleCellsMax} from './storage-rules.mjs';
import {confirmClick} from './confirm-click.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,onclick)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;return b;};

export function storageForm(host,data,{items=[],onChange=()=>{}}={}){
 const rules=structuredClone(data);
 let selected=rules.keepers[0]?.id??null;
 const field=(label,control)=>{const wrap=el('label','',label);wrap.append(control);return wrap;};
 const number=(value,min,write)=>{const input=el('input');input.type='number';input.min=String(min);input.step='1';input.value=value;input.oninput=()=>{write(Number.isSafeInteger(input.valueAsNumber)?input.valueAsNumber:-1);onChange();};return input;};
 const text=(value,max,write)=>{const input=el('input');input.value=value;input.maxLength=max;input.oninput=()=>{write(input.value);onChange();};return input;};
 const area=(value,write)=>{const input=el('textarea');input.value=value;input.maxLength=500;input.oninput=()=>{write(input.value);onChange();};return input;};

 const keepers=el('section'),warehouse=el('section'),capsule=el('section');
 function renderKeepers(){
  const keeper=rules.keepers.find(k=>k.id===selected),pick=el('select');
  pick.append(...rules.keepers.map(k=>new Option(k.name,k.id)));pick.value=selected??'';
  pick.onchange=()=>{selected=pick.value;renderKeepers();};
  const top=el('div','shop-bar');top.append(field('NPC',pick),button('+ Nowy NPC',()=>{
   const id='bulma-'+crypto.randomUUID().slice(0,8);
   rules.keepers.push({id,name:rules.keepers.length?'Bulma '+(rules.keepers.length+1):'Bulma',greeting:defaultGreeting});selected=id;onChange();renderKeepers();
  }));
  keepers.replaceChildren(el('h3','','Bulma'),top);
  if(!keeper){keepers.append(el('p','','Dodaj Bulmę. Potem w edytorze mapy wskaż NPC i wybierz ją w polu „Bulma (magazyn)”.'));return;}
  keepers.append(field('Nazwa',text(keeper.name,80,v=>{keeper.name=v;pick.selectedOptions[0].textContent=v;})),field('Powitanie w rozmowie',area(keeper.greeting,v=>keeper.greeting=v)),
   button('🗑 Usuń NPC',()=>{
    if(!confirmClick('Usunąć „'+keeper.name+'”?'))return;
    rules.keepers.splice(rules.keepers.indexOf(keeper),1);selected=rules.keepers[0]?.id??null;onChange();renderKeepers();
   }));
 }
 warehouse.append(el('h3','','Magazyn (wspólny dla postaci konta, 4 strony)'),
  field('Opłata za pierwsze otwarcie (złoto, każda postać)',number(rules.warehousePrice,0,v=>rules.warehousePrice=v)),
  field('Co mówi Bulma przed opłatą',area(rules.warehouseText,v=>rules.warehouseText=v)));
 function renderCapsule(){
  const ingredient=el('select');
  ingredient.append(...items.map(i=>new Option((i.data.name??i.id)+' ['+i.id+']',i.id)));ingredient.value=rules.ingredientId;
  ingredient.onchange=()=>{rules.ingredientId=ingredient.value;onChange();};
  const total=el('p');
  const sum=()=>{total.textContent='Po wszystkich ulepszeniach: '+capsuleSlots(rules,rules.upgradePrices.length)+' slotów (najwięcej '+capsuleCellsMax+').';};
  const list=el('div','shop-list');
  rules.upgradePrices.forEach((price,index)=>{
   const line=el('div','shop-row');
   line.append(field('Ulepszenie '+(index+1)+' (złoto)',number(price,0,v=>rules.upgradePrices[index]=v)),button('🗑',()=>{rules.upgradePrices.splice(index,1);onChange();renderCapsule();}));
   list.append(line);
  });
  sum();
  capsule.replaceChildren(el('h3','','Przenośne kapsuły'),
   field('Przedmiot, który trzeba oddać',ingredient),
   field('Cena kapsuły (złoto)',number(rules.capsulePrice,0,v=>rules.capsulePrice=v)),
   field('Co mówi Bulma przy kupnie',area(rules.capsuleText,v=>rules.capsuleText=v)),
   field('Slotów na start',number(rules.baseSlots,6,v=>{rules.baseSlots=v;sum();})),
   field('Slotów za każde ulepszenie',number(rules.upgradeSlots,1,v=>{rules.upgradeSlots=v;sum();})),
   list,button('+ Kolejne ulepszenie',()=>{if(rules.upgradePrices.length>=10)return;rules.upgradePrices.push(rules.upgradePrices.at(-1)??0);onChange();renderCapsule();}),total);
 }
 renderKeepers();renderCapsule();
 host.replaceChildren(keepers,warehouse,capsule);
 return ()=>structuredClone(rules);
}
