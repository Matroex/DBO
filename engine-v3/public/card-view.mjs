// Kafelek karty [57a]. Bez ilustracji pokazuje zastępczy znak w ramce w kolorze karty.
import {artSource} from '/legacy-ui.mjs';
import {abilityRows} from '/card-text.mjs';

export const rarityNames={common:'Common',uncommon:'Uncommon',rare:'Rare',very_rare:'Very Rare',super_rare:'Super Rare'};
export const raritySigns={common:'●',uncommon:'◆',rare:'★',very_rare:'✪',super_rare:'❖'};
export const colorNames={yellow:'Żółty',blue:'Niebieski',black:'Czarny',green:'Zielony',red:'Czerwony'};

const el=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text!==undefined)node.textContent=text;return node;};
// Ilustracje spoza gita [57g]: tools/card-art.py składa je w assets/cards/ razem ze spisem.
let art=null,loading=null;
export function onCardArt(card,use){
 const found=()=>{
  // Grafika wgrana w kreatorze wygrywa z plikiem z folderu.
  if(card.image){const src=artSource(card.image);if(src)use({src});return;}
  const entry=art[card.id];if(!entry)return;
  const url=name=>'/engine-art/cards/'+name+'.webp?v='+entry.v;
  use(entry.figure?{src:url(card.id+'-tlo'),figure:url(card.id+'-postac'),box:entry.figure}:{src:url(card.id)});
 };
 if(art){found();return;}
 loading??=fetch('/engine-art/cards/manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({})).then(m=>{art=m;});
 void loading.then(found);
}
function picture(src,className=''){const img=el('img',className);img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;img.src=src;return img;}
// Połysk Holo idzie za myszą albo palcem.
function follow(tile){
 tile.onpointermove=tile.onpointerdown=event=>{
  const box=tile.getBoundingClientRect();
  tile.style.setProperty('--mx',String((event.clientX-box.left)/box.width));
  tile.style.setProperty('--my',String((event.clientY-box.top)/box.height));
  tile.classList.add('is-pointed');
 };
 tile.onpointerleave=tile.onpointercancel=()=>tile.classList.remove('is-pointed');
}
const ability=(tag,{text,hint})=>{
 const row=el(tag,'','■ '+text);
 if(hint)row.append(' ',el('i','','('+hint+')'));
 return row;
};
// Pełna lista zdolności zwykłym rozmiarem, pod powiększoną kartą.
export function abilityList(card){
 const list=el('ul','card-abilities');
 list.append(...abilityRows(card.text).map(row=>ability('li',row)));
 return list;
}
// Długi opis zmniejsza czcionkę, aż zmieści się w polu na ramce.
function fit(node){
 new ResizeObserver(()=>{
  node.style.fontSize='';
  // Nie schodzimy poniżej 7 px; reszta opisu jest w liście pod powiększoną kartą.
  const width=node.parentElement.clientWidth;
  for(let size=3.4;(size-.2)*width>=700&&node.scrollHeight>node.clientHeight;)node.style.fontSize=(size-=.2)+'cqw';
 }).observe(node);
}
// Stół przekazuje samą definicję, więc Holo czytamy też z niej (w albumie `holo` to liczba sztuk).
export function cardTile(card,{holo=card.holo===true,locked=false,onClick}={}){
 // Układ pól według wzoru karty; położenie na ramce ustawia cards.css.
 const rows=abilityRows(card.text),evolves=rows.find(row=>row.text.startsWith('EW: '))?.text.slice(4);
 const tile=el(onClick?'button':'div','dbo-card dbo-card-'+card.color+(evolves?' is-evo':'')+(holo?' is-holo':'')+(locked?' is-locked':''));
 if(onClick){tile.type='button';tile.onclick=onClick;}
 const frame=el('span','dbo-card-art'),placeholder=el('span','dbo-card-placeholder',card.kind==='spell'?'✦':'?');
 frame.append(placeholder);
 onCardArt(card,({src,figure,box})=>{
  const image=picture(src);image.onerror=()=>frame.replaceChildren(placeholder);
  frame.replaceChildren(image);
  if(!figure)return;
  // Super Rare: postać leży na karcie, więc wychodzi poza okno ilustracji.
  const front=picture(figure,'dbo-card-figure');front.onerror=()=>front.remove();
  [front.style.left,front.style.top,front.style.width,front.style.height]=box.map(value=>value+'%');
  tile.append(front);
 });
 const description=el('span','dbo-card-text');
 description.append(...rows.map(row=>ability('span',row)));
 fit(description);
 const foot=el('span','dbo-card-foot');
 foot.append(el('span','dbo-card-power',card.kind==='spell'?'':String(card.power??'')),el('span','dbo-card-rarity',raritySigns[card.rarity]));
 tile.append(
  el('span','dbo-card-cost',card.cost===undefined?'':String(card.cost)),
  el('span','dbo-card-name'+(card.name.length>20?' is-long':''),card.name),frame,
  el('span','dbo-card-type',evolves?'Ewolucja: '+evolves:card.kind==='spell'?'Zaklęcie':'Wojownik'),
  // Liczba many jak w Duel Masters: każda karta daje jedną.
  description,el('span','dbo-card-mana','1'),foot);
 if(holo){tile.append(el('span','dbo-card-glare'));follow(tile);}
 tile.title=card.name+' · '+rarityNames[card.rarity]+(holo?' · Holo':'')+(locked?' · jeszcze niezdobyta':'');
 return tile;
}
