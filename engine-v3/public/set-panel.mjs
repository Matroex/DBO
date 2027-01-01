// Panel „Sety” w kreatorze: każdy element setu PvP ma bonus, wartość i miejsce działania. Puste pole nic nie daje.
import {itemSets,setWheres,pvmOnlyKeys,setBonusKeys} from './item-sets.mjs';
import {bonusName} from './bonus-labels.mjs';
const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function createSetPanel(ctx){
 const {el}=ctx;let working={},dirty=false;
 const complete=()=>Object.fromEntries(Object.entries(working).filter(([,b])=>b.key&&b.value>0));
 const touch=()=>{dirty=true;ctx.onDirty();buttons();};
 function buttons(){el('setSave').disabled=ctx.locked()||!dirty;el('setDiscard').disabled=ctx.isBusy()||!dirty;}
 function render(){
  const rows=el('setRows');rows.replaceChildren();
  const set=itemSets.find(s=>s.id===el('setSelect').value)??itemSets[0],locked=ctx.locked();
  const keys=setBonusKeys().map(k=>[k,bonusName(k)]).sort((a,b)=>a[1].localeCompare(b[1],'pl'));
  for(const id of set.items){
   const name=ctx.nameOf(id),row=Object.hasOwn(working,id)?working[id]:{key:'',value:0,where:'all'};
   const bonus=make('select'),value=make('input'),where=make('select');
   bonus.replaceChildren(new Option('— brak bonusu —',''),...keys.map(([k,label])=>new Option(label,k)));bonus.value=row.key;
   value.type='number';value.min='0';value.max='1000000';value.step='any';value.value=row.value||'';
   where.replaceChildren(...Object.entries(setWheres).map(([k,label])=>new Option(label,k)));where.value=row.where;
   bonus.disabled=value.disabled=locked;where.disabled=locked||pvmOnlyKeys.has(row.key);
   bonus.setAttribute('aria-label','Bonus: '+name);value.setAttribute('aria-label','Wartość: '+name);where.setAttribute('aria-label','Gdzie działa: '+name);
   const change=()=>{
    const only=pvmOnlyKeys.has(bonus.value);if(only)where.value='pvm';where.disabled=only;
    working[id]={key:bonus.value,value:Math.min(1000000,Math.max(0,Number(value.value)||0)),where:where.value};touch();
   };
   bonus.onchange=where.onchange=change;value.oninput=change;
   const tr=make('tr');tr.append(make('td',name));
   for(const input of [bonus,value,where]){const td=make('td');td.append(input);tr.append(td);}
   rows.append(tr);
  }
  buttons();
 }
 function load(){working=structuredClone(ctx.def()?.data??{});dirty=false;render();}
 el('setSelect').replaceChildren(...itemSets.map(s=>new Option(s.name,s.id)));
 el('setSelect').onchange=render;
 el('setDiscard').onclick=()=>{load();ctx.onDirty();};
 el('setSave').onclick=()=>void ctx.run(async()=>{
  await ctx.save(ctx.def(),complete());load();ctx.status('Zapisano sety w szkicu.');
 });
 return {load,controls:render,isDirty:()=>dirty};
}
