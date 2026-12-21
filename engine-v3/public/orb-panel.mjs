// Okno „Kula Energii KI” (układ: docs/design/kula-energii-ki.webp). Liczy serwer, tu tylko widok z item.orb.
import {itemArtMarkup,qualityIndex} from '/legacy-ui.mjs';

const attributes={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
const bars={mob:'Pokonane potwory',guild:'Zdobyty EXP gildii',pvp:'Wygrane pojedynki PvP',train:'Spędzony czas na treningu',damage:'Zadane obrażenia'};
const requirements={level:'Poziom Kuli',players:'Pokonani gracze',fame:'Sława',frags:'Zdobyte Fragi',power:'Moc Kuli'};
// Koło i energie włącza [20c]; do tego czasu są tylko narysowane.
const qualities=['Pospolita','Zwyczajna','Rzadka','Epicka','Legendarna','Mityczna'];
// Osiem energii: nazwa, kolor gniazda z makiety i znak widoczny w pustym gnieździe (atak, siła, duch, mistrzostwo, bóg, zniszczenie, demon, zaświaty).
const wheel=[['Ataku','#4a5cff','攻'],['Mocy','#ff8fc8','力'],['Ducha','#22b8ff','霊'],['Mistrzostwa','#8d8d99','極'],['Boga','#ff3b45','神'],['Zniszczenia','#f2f4ff','破'],['Demonów','#9a55d8','魔'],['Zaświatów','#5fd6b4','冥']];
const attributeColors={strength:'#ff4b55',speed:'#f2f4ff',endurance:'#57e06a',intelligence:'#b36bff',ki:'#38a8ff'};
// Projekt okna w pikselach; na komputerze skaluje się w całości, żeby nie było przewijania.
const designWidth=1200,narrow=900;
const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const meter=(pct,label)=>{
 const bar=el('div','orb-meter');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',label);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(pct));
 const fill=el('i');fill.style.width=pct+'%';bar.append(fill,el('span','',pct+'%'));return bar;
};
const button=(text,onClick,disabled)=>{const b=el('button','',text);b.type='button';b.disabled=disabled;if(onClick)b.onclick=onClick;return b;};
const soon=(className,...children)=>{const box=el('div','orb-soon '+className);box.setAttribute('aria-disabled','true');box.append(...children,el('b','orb-soon-label','wkrótce'));return box;};

function lockedForge(){
 const items=el('div','orb-resources');
 for(const name of ['Pozostałości KI','Nasycenie KI','Cząstka czystej KI','Wyssanie KI']){const cell=el('div');cell.append(el('span','orb-slot'),el('small','',name));items.append(cell);}
 const merge=el('div','orb-line');
 for(const part of ['','+','','=',''])merge.append(el('span',part?'orb-sign':'orb-slot',part||undefined));
 const work=el('div','orb-line');work.append(el('span','orb-slot'),el('span','orb-slot'));
 const actions=el('div','orb-line');actions.append(button('Ulepsz / wydłuż',null,true),button('Przepal',null,true));
 const block=(...children)=>{const box=el('div','orb-block');box.append(...children);return box;};
 return soon('orb-panel orb-workshop',el('h3','','Warsztat energii'),block(items),block(button('Włóż Energię',null,true),merge,button('Połącz',null,true)),block(work,actions));
}
function lockedWheel(item){
 const orb=item.orb,quality=qualityIndex(item.quality_id);
 const ring=el('div','orb-ring');
 wheel.forEach(([name,color,sign],i)=>{
  const socket=el('div','orb-socket');socket.style.setProperty('--angle',(i*45)+'deg');socket.style.setProperty('--rim',color);socket.title='KI '+name;
  const glyph=el('span','orb-glyph',sign);glyph.lang='ja';glyph.setAttribute('aria-hidden','true');
  socket.append(el('span','orb-glass'),glyph,el('small','','KI '+name));ring.append(socket);
 });
 const art=el('div','orb-art'+(item.quality_id==='mythic'?' orb-mythic':''));art.style.setProperty('--glow',attributeColors[orb.attribute]??'#fff');art.innerHTML=itemArtMarkup(item);
 const badge=el('p','orb-badge quality-text-'+quality,qualities[quality]);
 ring.append(art,badge);
 return soon('orb-wheel',ring);
}
function lockedBag(){
 const tabs=(className,names)=>{const line=el('div','orb-tabs '+className);for(const name of names)line.append(button(name,null,true));return line;};
 const grid=el('div','orb-grid');for(let i=0;i<60;i++)grid.append(el('span'));
 return soon('orb-panel orb-bag',tabs('orb-tabs-quality',['Uśpione','Pospolite','Zwyczajne','Rzadkie','Epickie','Legendarne','Mityczne']),tabs('',wheel.map(([name])=>'KI '+name)),grid);
}

export function initOrbPanel({transfer,upgrade}){
 const dialog=el('dialog','orb-dialog');document.body.append(dialog);
 let itemId=null,current=null;
 const fit=()=>{dialog.style.zoom=innerWidth<narrow?'':String(Math.min(1,(innerWidth-24)/designWidth,(innerHeight-24)/dialog.offsetHeight));};
 const refit=()=>{dialog.style.zoom='';fit();};
 addEventListener('resize',()=>{if(dialog.open)refit();});
 function draw(){
  const item=current,orb=item.orb,quality=qualityIndex(item.quality_id);
  const scroll=dialog.scrollTop,rulesOpen=dialog.querySelector('.orb-rules')?.open??false;
  const header=el('header','orb-header');
  const title=el('h2','quality-text-'+quality,orb.name);title.id='orbTitle';dialog.setAttribute('aria-labelledby','orbTitle');
  const rules=el('details','orb-rules');rules.append(el('summary','','Zasady działania'));
  const list=el('ul');
  for(const line of ['Kula daje +'+orb.bonusPct+'% do atrybutu przewodniego i do jego treningu.','Jedno miejsce na kulę dla PvM i PvP. Postęp zbiera tylko założona kula i zostaje on przy niej.','Pełny pasek przekazujesz przyciskiem. Nadmiar przechodzi dalej, a kolejne progi rosną.','Pasek obrażeń liczy jedną walkę, a na mapie każdy pokonany mob to osobna walka — nic się nie sumuje.','Ten sam przeciwnik liczy się najwyżej 10 razy dziennie. Fragi zdobywasz tylko w wojnie gildii.','Na poziomach 10, 20, 30, 40 i 49 kula czeka na „Podnieś Jakość”.'])list.append(el('li','',line));
  rules.append(list);rules.open=rulesOpen;
  const close=button('✕',()=>dialog.close(),false);close.className='orb-close';close.setAttribute('aria-label','Zamknij');
  header.append(title,rules,close);

  const main=el('div','orb-panel orb-main');
  const level=el('div','orb-level');level.append(el('strong','',String(orb.level)),el('small','','poziom'));
  const exp=el('div','orb-exp');exp.append(el('span','',orb.level>=orb.maxLevel?'Poziom maksymalny':`Doświadczenie do poziomu ${orb.level+1}`),meter(orb.expPct,'Doświadczenie kuli'));
  const top=el('div','orb-top');top.append(level,exp);
  const head=el('div','orb-head');
  for(const [label,value] of [['Atrybut przewodni',(attributes[orb.attribute]??'—')+' +'+orb.bonusPct+'%'],['Moc Kuli',String(orb.power)]]){const chip=el('div');chip.append(el('small','',label),el('b','',value));head.append(chip);}
  head.firstChild.style.setProperty('--glow',attributeColors[orb.attribute]??'#fff');
  const rows=el('div','orb-bars');
  for(const bar of orb.bars){const row=el('div','orb-row'+(bar.ready?' orb-ready':''));row.append(el('span','',bars[bar.key]),meter(bar.pct,bars[bar.key]),button('Przekaż punkty',()=>transfer(item.id,bar.key),!bar.ready));rows.append(row);}
  main.append(top,head,rows);
  if(orb.waiting)main.append(el('p','orb-note','Pasek EXP jest pełny — podnieś jakość, aby przekazywać dalej. Paski wciąż się napełniają.'));
  const quest=el('div','orb-quality');
  if(orb.requirements){
   const wanted=el('div','orb-wanted');
   for(const r of orb.requirements){const cell=el('p',r.have>=r.required?'met':'');cell.append(el('small','',requirements[r.key]),el('b','',`${Math.min(r.have,r.required)}/${r.required}`));wanted.append(cell);}
   const up=button('Podnieś Jakość',()=>upgrade(item.id),!orb.canUpgrade);up.className='orb-upgrade';
   quest.append(el('h3','','Wymagania Jakości'),wanted,up);
  }else quest.append(el('h3','','Kula ma najwyższą jakość'));
  main.append(quest);

  const columns=el('div','orb-columns');columns.append(main,lockedWheel(item),lockedForge());
  dialog.replaceChildren(header,columns,lockedBag());
  dialog.scrollTop=scroll;
 }
 return {
  open(item){itemId=item.id;current=item;draw();if(!dialog.open)dialog.showModal();refit();},
  // Po każdej zmianie plecaka: odśwież otwarte okno albo zamknij je, gdy kula zniknęła.
  sync(items){
   if(!dialog.open)return;
   const item=items.find(i=>i.id===itemId&&i.orb);
   if(!item){dialog.close();return;}
   current=item;draw();refit();
  }
 };
}
