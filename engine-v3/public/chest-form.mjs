import {multiButton,listLimits} from './creator-multi.mjs';
// Kreator → Szkatułki i klucze: szanse ukrytego dropu i pule zawartości. `items` to definicje przedmiotów.
export function chestForm(host,data,{items=[],bosses=[],onChange=()=>{}}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const byId=new Map(items.map(d=>[d.id,d.data]));
 const name=itemId=>byId.get(itemId)?.name??itemId;
 const number=(label,value,write,step)=>{
  const wrap=el('label',label),input=el('input');input.type='number';input.min='0';input.step=step;input.value=value;
  input.oninput=()=>{write(input.valueAsNumber);onChange(data);};wrap.append(input);return wrap;
 };
 const open=new Set();
 // Przypisany boss, którego nie ma już na liście, zostaje widoczny, żeby dało się go odznaczyć.
 function bossPicker(chest,changed){
  const set=el('fieldset'),labels=new Map(bosses);set.append(el('legend','Wypada z bossów'));
  for(const bossId of new Set([...labels.keys(),...chest.bosses])){
   const wrap=el('label',labels.get(bossId)??bossId+' (nie ma takiego bossa)'),input=el('input');input.type='checkbox';input.checked=chest.bosses.includes(bossId);
   input.onchange=()=>{chest.bosses=input.checked?[...chest.bosses,bossId]:chest.bosses.filter(x=>x!==bossId);changed();onChange(data);};
   wrap.prepend(input);set.append(wrap);
  }
  return set;
 }
 function chestBox(chest){
  const box=el('details');box.open=open.has(chest.chestId);box.ontoggle=()=>box.open?open.add(chest.chestId):open.delete(chest.chestId);
  const boss=!chest.keyId;
  const title=()=>boss?name(chest.chestId)+(chest.pool.length?'':' — pusta pula, nie da się otworzyć')+(chest.bosses.length?'':' — bez bossa'):name(chest.chestId)+' (otwiera: '+name(chest.keyId)+')';
  const summary=el('summary',title());box.append(summary);
  const chances=el('div');chances.className='fields';
  if(boss)chances.append(number('Szansa na skrzynię ze zwycięstwa nad bossem (%)',chest.chancePct,v=>chest.chancePct=v,'0.001'),bossPicker(chest,()=>summary.textContent=title()));
  else chances.append(number('Szansa na szkatułkę z jednego zabójstwa (%)',chest.chestChancePct,v=>chest.chestChancePct=v,'0.001'),
   number('Szansa na klucz z jednego zabójstwa (%)',chest.keyChancePct,v=>chest.keyChancePct=v,'0.001'));
  const shares=[],refresh=()=>{
   const total=chest.pool.reduce((n,r)=>n+(r.weight||0),0);
   chest.pool.forEach((r,i)=>shares[i].textContent=total>0?(100*(r.weight||0)/total).toFixed(3)+'%':'—');
  };
  const table=el('table'),head=el('tr');
  for(const label of ['Przedmiot','Ilość','Waga','Szansa w otwarciu',''])head.append(el('th',label));
  table.append(head);
  chest.pool.forEach((row,i)=>{
   const tr=el('tr'),share=el('td');shares.push(share);
   const cell=node=>{const td=el('td');td.append(node);return td;};
   const input=(key,label)=>{const x=el('input');x.type='number';x.min='1';x.step='1';x.value=row[key];x.setAttribute('aria-label',label+': '+name(row.itemId));x.oninput=()=>{row[key]=x.valueAsNumber;refresh();onChange(data);};return cell(x);};
   const remove=el('button','Usuń');remove.type='button';remove.onclick=()=>{chest.pool.splice(i,1);render();onChange(data);};
   tr.append(el('td',name(row.itemId)+(row.qualityId?' ('+row.qualityId+')':'')+' ['+row.itemId+']'),input('quantity','Ilość'),input('weight','Waga'),share,cell(remove));
   table.append(tr);
  });
  const item=el('select'),quality=el('select'),add=el('button','Dodaj do puli');add.type='button';
  item.setAttribute('aria-label','Przedmiot do puli');quality.setAttribute('aria-label','Jakość');
  item.append(new Option('Wybierz przedmiot',''),...items.map(d=>new Option(d.data.name+' ['+d.id+']',d.id)));
  item.onchange=()=>quality.replaceChildren(new Option('Jakość domyślna',''),...(byId.get(item.value)?.qualityIds??[]).map(q=>new Option(q,q)));
  item.onchange();
  add.onclick=()=>{
   if(!item.value||chest.pool.some(r=>r.itemId===item.value&&(r.qualityId??'')===quality.value))return;
   chest.pool.push({itemId:item.value,quantity:1,weight:1,...quality.value&&{qualityId:quality.value}});render();onChange(data);
  };
  const many=multiButton(()=>({options:items.map(d=>[d.id,d.data.name+' ['+d.id+']']),taken:chest.pool.map(r=>r.itemId),limit:listLimits.chestPool-chest.pool.length,
   fields:[{key:'weight',label:'Waga (szansa)',value:1,min:1,step:1},{key:'quantity',label:'Ilość',value:1,min:1,step:1}],
   add:(ids,{weight,quantity})=>{chest.pool.push(...ids.map(itemId=>({itemId,quantity,weight})));render();onChange(data);}}));
  const bar=el('div');bar.className='bar';bar.append(item,quality,add,many);
  box.append(chances,table,bar);refresh();
  return box;
 }
 function render(){host.replaceChildren(...data.chests.map(chestBox),...data.bossChests?.length?[el('h3','Skrzynie bossów'),...data.bossChests.map(chestBox)]:[]);}
 render();
 return ()=>data;
}
