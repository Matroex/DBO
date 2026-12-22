// Kreator → Mistrz Znaków: NPC, procenty poziomów, szanse Sakwy znaków i ceny.
import {defaultMarkGreeting} from './mark-rules.mjs';
import {markTypes,markLevels} from './marks.mjs';
import {confirmClick} from './confirm-click.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,onclick)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;return b;};

export function markForm(host,data,{onChange=()=>{}}={}){
 const rules=structuredClone(data);
 let selected=rules.keepers[0]?.id??null;
 const field=(label,control)=>{const wrap=el('label','',label);wrap.append(control);return wrap;};
 const number=(value,write,step='1')=>{const input=el('input');input.type='number';input.min='0';input.step=step;input.value=value;input.oninput=()=>{write(Number.isFinite(input.valueAsNumber)?input.valueAsNumber:-1);onChange();};return input;};
 const section=(title,...nodes)=>{const node=el('section');node.append(el('h3','',title),...nodes);return node;};

 const keepers=el('section');
 function renderKeepers(){
  const keeper=rules.keepers.find(k=>k.id===selected),pick=el('select');
  pick.append(...rules.keepers.map(k=>new Option(k.name,k.id)));pick.value=selected??'';
  pick.onchange=()=>{selected=pick.value;renderKeepers();};
  const top=el('div','shop-bar');top.append(field('NPC',pick),button('+ Nowy NPC',()=>{
   const id='znaki-'+crypto.randomUUID().slice(0,8);
   rules.keepers.push({id,name:'Mistrz Znaków '+(rules.keepers.length+1),greeting:defaultMarkGreeting});selected=id;onChange();renderKeepers();
  }));
  keepers.replaceChildren(el('h3','','Mistrz Znaków'),top);
  if(!keeper){keepers.append(el('p','','Dodaj NPC. Potem w edytorze mapy wskaż postać i wybierz go w polu „Mistrz Znaków”.'));return;}
  const name=el('input');name.value=keeper.name;name.maxLength=80;name.oninput=()=>{keeper.name=name.value;pick.selectedOptions[0].textContent=name.value;onChange();};
  const greeting=el('textarea');greeting.value=keeper.greeting;greeting.maxLength=500;greeting.oninput=()=>{keeper.greeting=greeting.value;onChange();};
  keepers.append(field('Nazwa',name),field('Powitanie w rozmowie',greeting),button('🗑 Usuń NPC',()=>{
   if(!confirmClick('Usunąć „'+keeper.name+'”?'))return;
   rules.keepers.splice(rules.keepers.indexOf(keeper),1);selected=rules.keepers[0]?.id??null;onChange();renderKeepers();
  }));
 }
 const levels=Array.from({length:markLevels},(_,i)=>i);
 renderKeepers();
 host.replaceChildren(keepers,
  section('Ceny',
   field('Szczątki znaków za jedną Sakwę znaków',number(rules.bagRemnants,v=>rules.bagRemnants=v)),
   field('Oczyszczacz ekwipunku (złoto)',number(rules.cleanerPrice,v=>rules.cleanerPrice=v)),
   field('Zaciągnięcie energii (złoto)',number(rules.siphonPrice,v=>rules.siphonPrice=v))),
  section('Siła znaku na każdym poziomie (%)',...levels.map(i=>field('Poziom +'+i,number(rules.percents[i],v=>rules.percents[i]=v,'any')))),
  section('Sakwa znaków: szanse poziomów',el('p','','Waga względna: większa = częściej. Przy sumie 100 to procenty.'),...levels.map(i=>field('Waga +'+i,number(rules.levelWeights[i],v=>rules.levelWeights[i]=v)))),
  section('Sakwa znaków: szanse rodzajów (0 = nie wypada)',...Object.entries(markTypes).map(([key,type])=>field(type.name,number(rules.typeWeights[key]??0,v=>rules.typeWeights[key]=v)))));
 return ()=>structuredClone(rules);
}
