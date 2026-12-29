// Kreator → Baza wiedzy: słowa zamiast szans, opisy działów, ukrywanie i ręczne nadpisanie słowa.
// `items` i `enemies` to pary [id, nazwa], `sources` to źródła przedmiotów z tymi samymi kluczami co serwer.
const sectionLabels={items:'Opis działu Przedmioty',enemies:'Opis działu Potwory',common:'Opis działu Łup wspólny',races:'Opis działu Rasy',techniques:'Opis działu Techniki'};
export function knowledgeForm(host,data,{items=[],enemies=[],sources=[],onChange=()=>{}}={}){
 const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
 const changed=()=>onChange(data);
 const button=(text,onclick)=>{const b=el('button',text);b.type='button';b.onclick=onclick;return b;};
 const select=(label,options,value,write)=>{
  const s=el('select');s.setAttribute('aria-label',label);
  // Wpis o rzeczy usuniętej z treści zostaje widoczny, żeby dało się go skasować.
  const known=value===''||options.some(([v])=>v===value);
  s.append(...(known?options:[...options,[value,value+' (nie ma już w treści)']]).map(([v,name])=>new Option(name,v)));
  s.value=value;s.onchange=()=>{write(s.value);changed();};return s;
 };
 const field=(label,input)=>{const wrap=el('label',label);wrap.append(input);return wrap;};
 function list(title,rows,cells,fresh){
  const box=el('details'),summary=el('summary'),body=el('div');
  const render=()=>{
   summary.textContent=title+' ('+rows.length+')';
   body.replaceChildren(...rows.map((row,i)=>{
    const line=el('div');line.className='bar';
    line.append(...cells(row,i),button('Usuń',()=>{rows.splice(i,1);render();changed();}));return line;
   }),button('+ Dodaj',()=>{const row=fresh();if(row===undefined)return;rows.push(row);render();changed();}));
  };
  render();box.append(summary,body);return box;
 }
 const words=list('Słowa zamiast szans (od najczęstszych; ostatnie ma próg 0)',data.words,word=>{
  const name=el('input');name.value=word.name;name.maxLength=40;name.setAttribute('aria-label','Słowo');
  // Nadpisania wskazują słowo po nazwie, więc zmiana nazwy idzie razem z nimi.
  name.oninput=()=>{for(const o of data.overrides)if(o.word===word.name)o.word=name.value;word.name=name.value;changed();};
  const min=el('input');min.type='number';min.min='0';min.max='100';min.step='any';min.value=word.min;min.setAttribute('aria-label','Od szansy (%)');
  min.oninput=()=>{word.min=min.valueAsNumber;changed();};
  return [field('Słowo',name),field('od szansy (%)',min)];
 },()=>data.words.length<10?{name:'nowe słowo',min:data.words.length?data.words.at(-1).min/10:0}:undefined);
 words.open=true;
 const texts=Object.entries(sectionLabels).map(([key,label])=>{
  const area=el('textarea');area.rows=2;area.maxLength=2000;area.value=data.texts[key]??'';
  area.oninput=()=>{data.texts[key]=area.value;changed();};return field(label,area);
 });
 const idList=(title,key,options)=>list(title,data[key],(id,i)=>[select(title,options,id,v=>data[key][i]=v)],()=>options.find(([v])=>!data[key].includes(v))?.[0]);
 const hiddenSources=list('Ukryte źródła',data.hiddenSources,row=>[
  field('Źródło',select('Źródło',sources,row.source,v=>row.source=v)),
  field('Przedmiot',select('Przedmiot',[['','każdy'],...items],row.item,v=>row.item=v))
 ],()=>sources.length?{source:sources[0][0],item:''}:undefined);
 const overrides=list('Ręczne słowo dla źródła',data.overrides,row=>[
  field('Przedmiot',select('Przedmiot',items,row.item,v=>row.item=v)),
  field('Źródło',select('Źródło',sources,row.source,v=>row.source=v)),
  field('Słowo',select('Słowo',data.words.map(w=>[w.name,w.name]),row.word,v=>row.word=v))
 ],()=>items.length&&sources.length&&data.words.length?{item:items[0][0],source:sources[0][0],word:data.words[0].name}:undefined);
 host.replaceChildren(words,...texts,idList('Ukryte przedmioty','hiddenItems',items),idList('Ukryte potwory','hiddenEnemies',enemies),hiddenSources,overrides);
 return ()=>data;
}
