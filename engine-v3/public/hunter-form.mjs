// Kreator → Łowcy głów: łowcy (NPC) i jedna wspólna pula daily questów z nagrodami.
import {defaultGreeting,questTypes,rewardTypes} from './hunter-rules.mjs';
import {confirmClick} from './confirm-click.mjs';
import {picture} from './creator-gallery.mjs';
import {multiButton,listLimits} from './creator-multi.mjs';
const el=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
const button=(text,onclick)=>{const b=el('button','',text);b.type='button';b.onclick=onclick;return b;};
const typeNames={kills:'Pokonaj potwory (losowane)',boss:'Pokonaj bossa (losowany)',deliver:'Oddaj rzeczy (losowane)',training:'Trenuj godziny',pvp:'Wygraj pojedynki PvP'};
const rewardNames={gold:'Złoto','dragon-coins':'Smocze monety',premium:'Zeni',exp:'Doświadczenie',item:'Przedmiot'};
const countNames={kills:'Ile potworów',boss:'Ile razy pokonać bossa',training:'Ile godzin',pvp:'Ile wygranych'};

export function hunterForm(host,data,{items=[],artUrl=()=>null,onChange=()=>{}}={}){
 const rules=structuredClone(data),defs=new Map(items.map(i=>[i.id,i.data]));
 const art=id=>artUrl(defs.get(id)?.image);
 const itemName=i=>(i.data.name??i.id)+' ['+i.id+']';
 let hunterId=rules.hunters[0]?.id??null,questId=rules.quests[0]?.id??null;
 const field=(label,control)=>{const wrap=el('label','',label);wrap.append(control);return wrap;};
 const options=(values,value,write)=>{const select=el('select');select.append(...values.map(([v,t])=>new Option(t,v)));select.value=value;select.onchange=()=>{write(select.value);onChange();};return select;};
 const number=(value,write)=>{const input=el('input');input.type='number';input.min='1';input.step='1';input.value=value;input.oninput=()=>{write(Number.isSafeInteger(input.valueAsNumber)?input.valueAsNumber:-1);onChange();};return input;};
 const text=(value,max,write,tag='input')=>{const input=el(tag);input.value=value;input.maxLength=max;input.oninput=()=>{write(input.value);onChange();};return input;};
 const newId=prefix=>prefix+'-'+crypto.randomUUID().slice(0,8);

 const hunters=el('section'),quests=el('section');
 function renderHunters(){
  const hunter=rules.hunters.find(h=>h.id===hunterId),top=el('div','shop-bar');
  const pick=options(rules.hunters.map(h=>[h.id,h.name]),hunterId??'',v=>{hunterId=v;renderHunters();});
  top.append(field('Łowca',pick),button('+ Nowy łowca',()=>{
   hunterId=newId('lowca');rules.hunters.push({id:hunterId,name:'Łowca głów',greeting:defaultGreeting});onChange();renderHunters();
  }));
  hunters.replaceChildren(el('h3','','Łowcy (NPC)'),top);
  if(!hunter){hunters.append(el('p','','Dodaj łowcę. Potem w edytorze mapy wskaż NPC i wybierz go w polu „Łowca głów”.'));return;}
  hunters.append(field('Nazwa łowcy',text(hunter.name,80,v=>{hunter.name=v;pick.selectedOptions[0].textContent=v;})),
   field('Powitanie w rozmowie',text(hunter.greeting,500,v=>hunter.greeting=v,'textarea')),
   button('🗑 Usuń łowcę',()=>{
    if(!confirmClick('Usunąć łowcę „'+hunter.name+'”?'))return;
    rules.hunters.splice(rules.hunters.indexOf(hunter),1);hunterId=rules.hunters[0]?.id??null;onChange();renderHunters();
   }));
 }
 function rewards(quest){
  const box=el('div','shop-list');
  quest.rewards.forEach((reward,index)=>{
   const line=el('div','shop-row');
   line.append(field('Nagroda',options(rewardTypes.map(t=>[t,rewardNames[t]]),reward.type,v=>{reward.type=v;reward.item=v==='item'?items[0]?.id??null:null;renderQuests();})));
   if(reward.type==='item')line.append(field('Przedmiot',options(items.map(i=>[i.id,itemName(i)]),reward.item,v=>reward.item=v)));
   line.append(field('Ilość',number(reward.amount,v=>reward.amount=v)),button('Usuń',()=>{quest.rewards.splice(index,1);onChange();renderQuests();}));
   box.append(line);
  });
  box.append(button('+ Dodaj nagrodę',()=>{quest.rewards.push({type:'gold',item:null,amount:100});onChange();renderQuests();}));
  box.append(multiButton(()=>({options:items.map(i=>[i.id,itemName(i)]),taken:quest.rewards.filter(r=>r.type==='item').map(r=>r.item),limit:listLimits.hunterRewards-quest.rewards.length,
   fields:[{key:'amount',label:'Ilość',value:1,min:1,step:1}],
   add:(ids,{amount})=>{quest.rewards.push(...ids.map(item=>({type:'item',item,amount})));onChange();renderQuests();}}),'+ Dodaj wiele nagród-przedmiotów'));
  return box;
 }
 // Te przedmioty mogą zostać wylosowane; każdy ma własną ilość.
 function pool(quest){
  const box=el('div','shop-list');
  for(const entry of quest.pool){
   const line=el('div','shop-row'),image=picture(art(entry.itemId),'📦'),item=items.find(i=>i.id===entry.itemId);
   image.classList.add('shop-art');
   line.append(image,el('strong','',item?itemName(item):entry.itemId),field('Ile sztuk',number(entry.quantity,v=>entry.quantity=v)),
    button('Usuń',()=>{quest.pool.splice(quest.pool.indexOf(entry),1);onChange();renderQuests();}));
   box.append(line);
  }
  if(!quest.pool.length)box.append(el('p','','Nic jeszcze nie wybrano.'));
  box.append(multiButton(()=>({options:items.map(i=>[i.id,itemName(i)]),taken:quest.pool.map(p=>p.itemId),limit:listLimits.hunterPool-quest.pool.length,
   fields:[{key:'quantity',label:'Ile sztuk',value:1,min:1,max:10000,step:1}],
   add:(ids,{quantity})=>{quest.pool.push(...ids.map(itemId=>({itemId,quantity})));onChange();renderQuests();}}),'+ Wybierz przedmioty'));
  return box;
 }
 function renderQuests(){
  const quest=rules.quests.find(q=>q.id===questId),top=el('div','shop-bar');
  const pick=options(rules.quests.map(q=>[q.id,q.button]),questId??'',v=>{questId=v;renderQuests();});
  top.append(field('Daily quest',pick),button('+ Nowy daily quest',()=>{
   questId=newId('quest');rules.quests.push({id:questId,button:'Nowe zlecenie',type:'kills',count:10,story:'',pool:[],rewards:[]});onChange();renderQuests();
  }));
  quests.replaceChildren(el('h3','','Daily questy ('+rules.quests.length+')'),el('p','','Wspólne dla wszystkich łowców. Resetują się o 00:00. Zmiany nie ruszają zadań, które gracz już dziś przyjął.'),top);
  if(!quest)return;
  quests.append(
   field('Napis na guziku ({x} = wymagana liczba)',text(quest.button,80,v=>{quest.button=v;pick.selectedOptions[0].textContent=v;})),
   field('Rodzaj zadania',options(questTypes.map(t=>[t,typeNames[t]]),quest.type,v=>{quest.type=v;renderQuests();})),
   field('Opis w oknie zadania',text(quest.story,1000,v=>quest.story=v,'textarea')));
  if(quest.type!=='deliver')quests.append(field(countNames[quest.type],number(quest.count,v=>quest.count=v)));
  quests.append(el('h4','','Nagrody'),rewards(quest));
  if(quest.type==='deliver')quests.append(el('h4','','Co może zostać wylosowane do oddania'),pool(quest));
  quests.append(button('🗑 Usuń to zadanie',()=>{
   if(!confirmClick('Usunąć zadanie „'+quest.button+'”?'))return;
   rules.quests.splice(rules.quests.indexOf(quest),1);questId=rules.quests[0]?.id??null;onChange();renderQuests();
  }));
 }
 renderHunters();renderQuests();
 host.replaceChildren(hunters,quests);
 return ()=>structuredClone(rules);
}
