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
// Cyfry kosztu, many i siły rysujemy sami: ciężkie i wąskie, tak samo wyśrodkowane na każdym urządzeniu.
// [szerokość, ścieżka] w siatce o wysokości 18.
const six='M7.5 2.5C4 3 2 6 2 11V12.5C2 15 3 16 5 16S8 15 8 12.5 7 9 5 9 2.5 10 2 11.5';
const glyphs={
 0:[10,'M5 2C3 2 2 3 2 5V13C2 15 3 16 5 16S8 15 8 13V5C8 3 7 2 5 2Z'],
 1:[7.5,'M1 6L5.5 2.5V17.8'],
 2:[10,'M2 6C2 3 3 2 5 2S8 3 8 5.5C8 8 6 10 2 16H10'],
 3:[10,'M2 4C2.5 2.5 3.5 2 5 2S8 3 8 5.5 6.5 9 4 9C6.5 9 8 10 8 12.5S7 16 5 16 2.5 15.5 2 14'],
 4:[10,'M7 17.8V2L2 12.5H10'],
 5:[10,'M9 2H3L2.5 9C3.5 8 4.5 8 5 8C7 8 8 9.5 8 12S7 16 5 16 3 15.5 2 14'],
 6:[10,six],
 7:[10,'M0 2H8L4 17.8'],
 8:[10,'M5 2C3 2 2.3 3.5 2.3 5.5S3 9 5 9 7.7 7.5 7.7 5.5 7 2 5 2ZM5 9C3 9 2 10.5 2 12.5S3 16 5 16 8 14.5 8 12.5 7 9 5 9Z'],
 9:[10,six,'rotate(180 5 9)'],
};
const svgNode=(tag,attributes)=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
 return node;
};
function digits(text){
 const list=[...text].map(char=>glyphs[char]),width=list.reduce((sum,[w])=>sum+w+.8,-.8);
 const svg=svgNode('svg',{class:'dbo-digits',viewBox:'-1 -1 '+(width+2)+' 20',role:'img','aria-label':text,fill:'none'});
 // Najpierw ciemny obrys wszystkich cyfr, na nim białe wnętrze.
 for(const [color,stroke] of [['#14101c',6],['#fff',3.6]]){
  let x=0;
  for(const [w,d,turn] of list){
   const group=svgNode('g',{transform:'translate('+x+' 0)'});
   group.append(svgNode('path',{d,stroke:color,'stroke-width':stroke,...turn&&{transform:turn}}));
   svg.append(group);x+=w+.8;
  }
 }
 return svg;
}
// Liczba wpisana tekstem (także później, np. obniżony koszt na stole) zamienia się w narysowane cyfry.
function numeral(className,text){
 const node=el('span',className,text);
 const draw=()=>{if(/^\d+$/.test(node.textContent)&&node.firstChild?.nodeType===3)node.replaceChildren(digits(node.textContent));};
 new MutationObserver(draw).observe(node,{childList:true});
 draw();
 return node;
}
const ability=(tag,{text,hint})=>{
 const row=el(tag,'');
 row.append(el('b','','■'),text.charAt(0).toUpperCase()+text.slice(1));
 if(hint)row.append(' ',el('i','','('+hint+')'));
 return row;
};
// Pełna lista zdolności zwykłym rozmiarem, pod powiększoną kartą.
export function abilityList(card){
 const list=el('ul','card-abilities');
 list.append(...abilityRows(card.text).map(row=>ability('li',row)));
 return list;
}
// Długi napis zmniejsza czcionkę, aż zmieści się w polu na ramce, ale nie poniżej `floor` px.
function fit(node,floor){
 new ResizeObserver(()=>{
  node.style.fontSize='';
  const spills=()=>node.scrollHeight>node.clientHeight||node.scrollWidth>node.clientWidth;
  for(let size=parseFloat(getComputedStyle(node).fontSize);size-.25>=floor&&spills();)node.style.fontSize=(size-=.25)+'px';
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
 // Opis, którego nie mieści pole, czeka w liście pod powiększoną kartą.
 fit(description,7);
 const type=el('span','dbo-card-type',evolves?'Ewolucja: '+evolves:card.kind==='spell'?'Zaklęcie':'Wojownik');
 fit(type,5);
 const name=el('span','dbo-card-name'+(card.name.length>20?' is-long':''),card.name);
 fit(name,4);
 tile.append(
  numeral('dbo-card-cost',card.cost===undefined?'':String(card.cost)),
  name,frame,type,
  // Liczba many jak w Duel Masters: każda karta daje jedną.
  description,numeral('dbo-card-mana','1'),numeral('dbo-card-power',card.kind==='spell'?'':String(card.power??'')),
  el('span','dbo-card-rarity',raritySigns[card.rarity]));
 if(holo){tile.append(el('span','dbo-card-prism'),el('span','dbo-card-foil'),el('span','dbo-card-glare'));follow(tile);}
 tile.title=card.name+' · '+rarityNames[card.rarity]+(holo?' · Holo':'')+(locked?' · jeszcze niezdobyta':'');
 return tile;
}
