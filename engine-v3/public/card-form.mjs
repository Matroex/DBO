// Kreator → Karty DBOIdle [57a]: włącznik, szanse, Pył i karty. Listę kart wczytuje się z pliku JSON (nie ma jej w repozytorium).
const rarityNames={common:'Common',uncommon:'Uncommon',rare:'Rare',very_rare:'Very Rare',super_rare:'Super Rare'};
const colorNames={yellow:'żółty',blue:'niebieski',black:'czarny',green:'zielony',red:'czerwony'};

// Import bez ilustracji nie kasuje tej, którą karta o tym samym id ma już w kreatorze.
export function keepImages(current,imported){
 const images=new Map(current.map(c=>[c.id,c.image]));
 return imported.map(c=>!c.image&&images.get(c.id)?{...c,image:images.get(c.id)}:c);
}

export function cardForm(host,data,{onChange=()=>{},upload}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const changed=()=>onChange(data);
 const number=(label,value,write,step='any')=>{
  const wrap=el('label',label),input=el('input');input.type='number';input.min='0';input.step=step;input.value=value??'';
  input.oninput=()=>{write(input.valueAsNumber);changed();};wrap.append(input);return wrap;
 };
 const fields=(legend,...nodes)=>{const set=el('fieldset');set.className='fields';set.append(el('legend',legend),...nodes);return set;};
 let query='';
 const list=el('div');
 function cardRow(card){
  const tr=el('tr'),cell=node=>{const td=el('td');td.append(node);return td;};
  const input=(key,label,type='number')=>{
   const x=el('input');x.type=type;x.value=card[key]??'';x.setAttribute('aria-label',label+': '+card.name);
   x.oninput=()=>{const value=type==='number'?x.valueAsNumber:x.value.trim();if(value==='')delete card[key];else card[key]=value;changed();};
   return x;
  };
  const rarity=el('select');rarity.setAttribute('aria-label','Rzadkość: '+card.name);
  rarity.append(...Object.entries(rarityNames).map(([v,t])=>new Option(t,v)));rarity.value=card.rarity;
  rarity.onchange=()=>{card.rarity=rarity.value;changed();};
  const art=el('div'),path=input('image','Ilustracja','text'),file=el('input');art.append(path);
  if(upload){
   file.type='file';file.accept='image/png';file.setAttribute('aria-label','Wgraj ilustrację: '+card.name);
   file.onchange=async()=>{if(!file.files[0])return;try{path.value=await upload(file.files[0]);card.image=path.value;changed();}catch(e){file.setCustomValidity(e.message);file.reportValidity();}};
   art.append(file);
  }
  tr.append(el('td',card.name+' ('+colorNames[card.color]+') ['+card.id+']'),cell(input('cost','Koszt')),
   cell(card.kind==='spell'?el('span','—'):input('power','Siła')),cell(rarity),cell(input('character','Postać','text')),cell(input('race','Rasa','text')),cell(art));
  return tr;
 }
 function renderList(){
  const found=data.cards.filter(c=>(c.name+' '+c.id).toLocaleLowerCase('pl').includes(query));
  const table=el('table'),head=el('tr');
  for(const label of ['Karta','Koszt','Siła','Rzadkość','Postać','Rasa','Ilustracja'])head.append(el('th',label));
  table.append(head,...found.slice(0,50).map(cardRow));
  list.replaceChildren(el('p','Kart: '+data.cards.length+(found.length>50?'. Pokazane 50 z '+found.length+', zawęź wyszukiwaniem.':'')),table);
 }
 function render(){
  const toggle=el('label','System kart włączony dla graczy (menu, drop, otwieranie, targ)'),enabled=el('input');
  enabled.type='checkbox';enabled.checked=data.enabled;enabled.onchange=()=>{data.enabled=enabled.checked;changed();};toggle.prepend(enabled);
  const search=el('label','Szukaj karty'),input=el('input');input.type='search';input.value=query;
  input.oninput=event=>{event.stopPropagation();query=input.value.trim().toLocaleLowerCase('pl');renderList();};search.append(input);
  const file=el('input'),note=el('p'),wrap=el('label','Wczytaj listę kart z pliku JSON (zastępuje całą listę)');
  file.type='file';file.accept='.json,application/json';note.setAttribute('role','status');wrap.append(file);
  file.onchange=async()=>{
   try{
    const cards=JSON.parse(await file.files[0].text());
    if(!Array.isArray(cards)||!cards.length||cards.some(c=>!c||typeof c.id!=='string'||typeof c.name!=='string'))throw Error('to nie jest lista kart');
    data.cards=keepImages(data.cards,cards);renderList();changed();note.textContent='Wczytano '+cards.length+' kart. Kliknij „Zapisz parametry”, potem „Opublikuj”.';
   }catch(e){note.textContent='Błąd: '+e.message;}
  };
  // [57f] Tło pola bitwy na stole gry; puste zostawia gradient.
  const table=el('label','Tło pola bitwy'),tablePath=el('input');tablePath.value=data.tableImage??'';
  tablePath.oninput=()=>{const value=tablePath.value.trim();if(value)data.tableImage=value;else delete data.tableImage;changed();};table.append(tablePath);
  if(upload){
   const file=el('input');file.type='file';file.accept='image/png';file.setAttribute('aria-label','Wgraj tło pola bitwy');
   file.onchange=async()=>{if(!file.files[0])return;try{tablePath.value=data.tableImage=await upload(file.files[0]);changed();}catch(e){file.setCustomValidity(e.message);file.reportValidity();}};
   table.append(file);
  }
  host.replaceChildren(toggle,table,
   fields('Drop i Holo',number('Szansa na kartę z jednego zabójstwa (%)',data.dropPct,v=>data.dropPct=v),number('Holo kosztuje tyle razy więcej Pyłu niż daje zniszczenie',data.holoMultiplier,v=>data.holoMultiplier=v,'1')),
   fields('Szanse rzadkości (%)',...Object.entries(rarityNames).map(([key,label])=>number(label,data.rarityWeights[key],v=>data.rarityWeights[key]=v))),
   fields('Gwarantowana karta w Boosterze (%)',...['very_rare','super_rare'].map(key=>number(rarityNames[key],data.boosterTopWeights[key],v=>data.boosterTopWeights[key]=v))),
   fields('Pył za zniszczenie',...Object.entries(rarityNames).map(([key,label])=>number(label,data.dust[key],v=>data.dust[key]=v,'1'))),
   wrap,note,search,list);
  renderList();
 }
 render();
 return ()=>data;
}
