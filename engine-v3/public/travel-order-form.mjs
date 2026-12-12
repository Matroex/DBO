// Kreator → Szybka podróż: kolejność map przeciąganiem. Na liście najnowsza jest na górze
// (jak w grze); w regułach zapisujemy od najstarszej do najnowszej.
export function travelOrderForm(host,data,{maps=[],categories=[],onChange=()=>{}}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const names=new Map(maps.map(m=>[m.id,m.name??m.id]));
 const listed=new Set(data.maps.map(r=>r.mapId));
 // Mapy dodane w grze po zapisaniu reguł są najnowsze, więc można je od razu przesuwać.
 const rows=[...data.maps,...maps.filter(m=>!listed.has(m.id)).map(m=>({mapId:m.id,category:'expowiska'}))].reverse();
 let baseSeconds=data.baseSeconds,stepSeconds=data.stepSeconds,dragged=null;
 const list=el('ol');list.className='travel-order';
 const move=(from,to)=>{
  if(from===null||to<0||to>=rows.length||from===to)return;
  rows.splice(to,0,...rows.splice(from,1));render();onChange();
 };
 function render(){
  const top=list.scrollTop;
  list.replaceChildren(...rows.map((row,i)=>{
   const item=el('li');item.draggable=true;item.dataset.mapId=row.mapId;
   const category=el('select');category.append(...categories.map(c=>new Option(c,c)));category.value=row.category;
   category.onchange=()=>{row.category=category.value;onChange();};
   const button=(text,title,to)=>{const b=el('button',text);b.type='button';b.title=title;b.onclick=()=>move(i,to);return b;};
   item.append(el('span','☰'),el('strong',names.get(row.mapId)??row.mapId),category,button('↑','Wyżej (nowsza)',i-1),button('↓','Niżej (starsza)',i+1));
   item.ondragstart=e=>{if(category.disabled)return e.preventDefault();dragged=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',row.mapId);};
   item.ondragover=e=>{if(dragged!==null){e.preventDefault();item.classList.add('over');}};
   item.ondragleave=()=>item.classList.remove('over');
   item.ondrop=e=>{e.preventDefault();const from=dragged;dragged=null;move(from,i);};
   item.ondragend=()=>{dragged=null;};
   return item;
  }));
  list.scrollTop=top;
 }
 const number=(label,value,write)=>{
  const wrap=el('label',label),input=el('input');input.type='number';input.min='0';input.step='1';input.value=value;
  input.oninput=()=>{write(input.valueAsNumber);onChange();};wrap.append(input);return wrap;
 };
 const times=el('div');times.className='fields';
 times.append(number('Czas do sąsiedniej lokacji (s)',baseSeconds,v=>baseSeconds=v),number('Za każdą dalszą lokację (s)',stepSeconds,v=>stepSeconds=v));
 render();
 host.replaceChildren(times,el('p','Chwyć lokację i przeciągnij. Na górze najnowsza, na dole najstarsza.'),list);
 return ()=>({baseSeconds,stepSeconds,maps:rows.map(r=>({mapId:r.mapId,category:r.category})).reverse()});
}
