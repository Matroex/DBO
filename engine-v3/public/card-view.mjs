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
  const entry=Object.hasOwn(art,card.id)?art[card.id]:null;if(!entry)return;
  const url=name=>'/engine-art/cards/'+name+'.webp?v='+entry.v;
  use(entry.figure?{src:url(card.id+'-tlo'),figure:url(card.id+'-postac'),box:entry.figure}:{src:url(card.id)});
 };
 if(art){found();return;}
 loading??=fetch('/engine-art/cards/manifest.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({})).then(m=>{art=m;});
 void loading.then(found);
}
function picture(src,className=''){const img=el('img',className);img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;img.src=src;return img;}
// Cyfry kosztu, many i siły to własne kształty (wąskie, ciężkie, z szeryfami): tak samo wyśrodkowane na każdym
// urządzeniu i bez obcej czcionki. [szerokość, kontur] w polu o wysokości 100; dziury wycina reguła evenodd.
const six='M31 0C49 0 59 9 59 27V30H37V27C37 22 35 20 31 20S25 23 25 32V42C28 38 33 36 39 36C53 36 61 46 61 66C61 88 50 100 31 100S2 88 2 66V34C2 12 13 0 31 0ZM31 54C27 54 25 58 25 67S27 80 31 80 37 76 37 67 35 54 31 54Z';
const glyphs={
 0:[66,'M24 0H42C58 0 66 10 66 28V72C66 90 58 100 42 100H24C8 100 0 90 0 72V28C0 10 8 0 24 0ZM29 17Q26 17 26 22V78Q26 83 29 83H37Q40 83 40 78V22Q40 17 37 17Z'],
 1:[50,'M18 0H40V82H50V100H0V82H12V30L0 34V17Z'],
 2:[64,'M2 30C2 10 15 0 33 0S62 10 62 29C62 43 55 53 42 68L32 80H49V72H64V100H0V83L31 48C35 43 36 39 36 30C36 22 35 18 31 18S26 22 26 29V36H2Z'],
 3:[62,'M3 30C3 10 15 0 31 0S59 9 59 26C59 37 54 44 47 48C55 52 61 60 61 72C61 90 49 100 31 100S2 90 2 70V65H25V72C25 78 27 80 31 80S37 77 37 70 34 59 27 59H21V41H27C33 41 36 36 36 29S34 20 31 20 25 23 25 30V34H3Z'],
 4:[64,'M34 0H55V62H63V80H55V100H32V80H1V63ZM32 31L19 62H32Z'],
 5:[64,'M4 0H60V20H28V37C31 35 35 34 40 34C55 34 64 45 64 65C64 88 51 100 32 100C13 100 1 90 1 72V65H27V74C27 80 28 82 32 82S38 77 38 66 36 52 32 52C29 52 28 53 27 56H4Z'],
 6:[62,six],
 7:[62,'M2 0H61V18L39 100H14L36 21H23V30H2Z'],
 8:[62,'M31 0C49 0 59 10 59 26C59 36 54 44 47 48C55 52 61 61 61 72C61 90 49 100 31 100S1 90 1 72C1 61 7 52 15 48C8 44 3 36 3 26C3 10 13 0 31 0ZM31 18C27 18 25 22 25 29S27 39 31 39 37 36 37 29 35 18 31 18ZM31 58C27 58 25 62 25 70S27 81 31 81 37 78 37 70 35 58 31 58Z'],
 9:[62,six,'rotate(180 31.5 50)'],
};
const svgNode=(tag,attributes)=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
 return node;
};
function digits(text){
 const list=[...text].map(char=>glyphs[char]),width=list.reduce((sum,[w])=>sum+w+4,-4);
 const svg=svgNode('svg',{class:'dbo-digits',viewBox:'-5 -5 '+(width+12)+' 112',role:'img','aria-label':text});
 let x=0;
 for(const [w,d,turn] of list){
  // Najpierw cień przesunięty w prawo i w dół, na nim cyfra z cienkim ciemnym obrysem.
  const glyph=svgNode('g',{transform:'translate('+x+' 0)'});
  for(const [className,shift] of [['shade','translate(5 5)'],['face','']]){
   const layer=svgNode('g',{class:className,transform:shift});
   layer.append(svgNode('path',{d,'fill-rule':'evenodd',...turn&&{transform:turn}}));
   glyph.append(layer);
  }
  svg.append(glyph);x+=w+4;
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
// Własne ikony [57k]: błyskawica w pomarańczowym kółku (Shield Trigger) i niebieska świecąca kula (Blocker).
// Kształt: [znacznik, atrybuty]; fill 'g0', 'g1' to kolejne gradienty ikony: [cx, cy, r, [[offset, kolor, krycie]]].
const icons={
 ST:{
  gradients:[['38%','30%','75%',[[0,'#ffe27a'],[.45,'#ff9d1c'],[1,'#c23c00']]],['50%','20%','80%',[[0,'#ffffff'],[.55,'#fff6a8'],[1,'#ffd21f']]]],
  shapes:[['circle',{cx:10,cy:10,r:9.5,fill:'g0',stroke:'#5e1d00','stroke-width':.9}],
   ['circle',{cx:10,cy:10,r:8.1,fill:'none',stroke:'#ffd98a','stroke-width':.6,opacity:.75}],
   ['path',{d:'M12.7 1.7 4.6 11.2h4.3L6.9 18.4l8.7-10.2h-4.5z',fill:'g1',stroke:'#6e2300','stroke-width':.85,'stroke-linejoin':'round'}]]},
 B:{
  gradients:[['50%','50%','50%',[[.68,'#8fe6ff',1],[1,'#2aa8ff',0]]],['36%','30%','74%',[[0,'#e9fdff'],[.22,'#72d8ff'],[.6,'#1668e0'],[1,'#051b56']]]],
  shapes:[['circle',{cx:10,cy:10,r:10,fill:'g0'}],
   ['circle',{cx:10,cy:10,r:7.9,fill:'g1',stroke:'#04153f','stroke-width':.7}],
   ['path',{d:'M4.3 12.6a6.3 6.3 0 0 0 11.4 0 7.4 7.4 0 0 1-11.4 0z',fill:'#9ff0ff',opacity:.8}],
   ['ellipse',{cx:7.5,cy:6.3,rx:2.7,ry:1.7,fill:'#fff',opacity:.9,transform:'rotate(-35 7.5 6.3)'}]]},
};
let signs=0;
function sign(name){
 const marker=el('b','');
 if(!name){marker.textContent='■';return marker;}
 // Ozdoba: obok stoi ta sama nazwa tekstem.
 const {gradients,shapes}=icons[name],svg=svgNode('svg',{class:'dbo-sign',viewBox:'0 0 20 20','aria-hidden':'true'});
 // Własne id w każdej ikonie: wspólne <defs> znikałoby, gdy pierwsza karta na stronie jest ukryta.
 const prefix='dbo-sign-'+(++signs)+'-';
 gradients.forEach(([cx,cy,r,stops],i)=>{
  const gradient=svgNode('radialGradient',{id:prefix+i,cx,cy,r});
  gradient.append(...stops.map(([offset,color,opacity=1])=>svgNode('stop',{offset,'stop-color':color,'stop-opacity':opacity})));
  svg.append(gradient);
 });
 svg.append(...shapes.map(([tag,attributes])=>svgNode(tag,{...attributes,...attributes.fill?.startsWith('g')&&{fill:'url(#'+prefix+attributes.fill.slice(1)+')'}})));
 marker.append(svg);
 return marker;
}
const ability=(tag,{text,hint,icon})=>{
 const row=el(tag,'');
 row.append(sign(icon),text);
 if(hint)row.append(' ',el('i','','('+hint+')'));
 return row;
};
// Pełna lista zdolności zwykłym rozmiarem, pod powiększoną kartą.
export function abilityList(card){
 const rows=abilityRows(card.text);
 if(!rows.length)return el('p','card-abilities','Bez zdolności.');
 const list=el('ul','card-abilities');
 list.append(...rows.map(row=>ability('li',row)));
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
// Animowana nakładka Holo spoza gita; bez pliku zostaje połysk z cards.css.
function dust(tile){
 const layer=el('picture'),still=el('source'),image=el('img','dbo-card-dust');
 still.media='(prefers-reduced-motion: reduce)';still.srcset='/engine-art/cards/holo-klatka.webp';
 image.alt='';image.loading='lazy';image.draggable=false;
 image.onload=()=>tile.classList.add('has-dust');image.onerror=()=>layer.remove();
 layer.append(still,image);image.src='/engine-art/cards/holo.webp';
 return layer;
}
// Stół przekazuje samą definicję, więc Holo czytamy też z niej (w albumie `holo` to liczba sztuk).
export function cardTile(card,{holo=card.holo===true,locked=false,onClick}={}){
 // Układ pól według wzoru karty; położenie na ramce ustawia cards.css.
 const rows=abilityRows(card.text),evolves=rows.find(row=>row.evolves)?.evolves;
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
 // Dwie postacie („X albo Y”) nie mieszczą się na pasku z przedrostkiem; ewolucję pokazuje sama ramka.
 const type=el('span','dbo-card-type',evolves?(evolves.includes(' albo ')?'':'Ewolucja: ')+evolves:card.kind==='spell'?'Zaklęcie':'Wojownik');
 fit(type,5);
 const name=el('span','dbo-card-name'+(card.name.length>20?' is-long':''),card.name);
 fit(name,4);
 tile.append(
  numeral('dbo-card-cost',card.cost===undefined?'':String(card.cost)),
  name,frame,type,
  // Liczba many jak w Duel Masters: każda karta daje jedną.
  description,numeral('dbo-card-mana','1'),numeral('dbo-card-power',card.kind==='spell'?'':String(card.power??'')),
  el('span','dbo-card-rarity',raritySigns[card.rarity]));
 if(holo)tile.append(dust(tile));
 tile.title=card.name+' · '+rarityNames[card.rarity]+(holo?' · Holo':'')+(locked?' · jeszcze niezdobyta':'');
 return tile;
}
