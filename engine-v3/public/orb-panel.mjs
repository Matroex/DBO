// Okno „Kula Energii KI” (układ: docs/design/kula-energii-ki.webp). Liczy serwer, tu tylko widok z item.orb.
import {itemArtMarkup,qualityIndex} from '/legacy-ui.mjs';

const attributes={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
const bars={mob:'Pokonane potwory',guild:'Zdobyty EXP gildii',pvp:'Wygrane pojedynki PvP',train:'Spędzony czas na treningu',damage:'Zadane obrażenia'};
const requirements={level:'Poziom Kuli',players:'Pokonani gracze',fame:'Sława',frags:'Zdobyte Fragi',power:'Moc Kuli'};
// Koło i energie włącza [20c]; do tego czasu są tylko narysowane.
const qualities=['Pospolita','Zwyczajna','Rzadka','Epicka','Legendarna','Mityczna'];
const wheel=['Ataku','Mocy','Ducha','Mistrzostwa','Boga','Zniszczenia','Demonów','Zaświatów'];
const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const meter=(pct,label)=>{
 const bar=el('div','orb-meter');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',label);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(pct));
 const fill=el('i');fill.style.width=pct+'%';bar.append(fill,el('span','',pct+'%'));return bar;
};
const button=(text,onClick,disabled)=>{const b=el('button','',text);b.type='button';b.disabled=disabled;if(onClick)b.onclick=onClick;return b;};
const soon=(className,...children)=>{const box=el('div','orb-soon '+className);box.setAttribute('aria-disabled','true');box.append(...children,el('b','orb-soon-label','wkrótce'));return box;};

function lockedParts(){
 const items=el('div','orb-resources');
 for(const name of ['Pozostałości KI','Nasycenie KI','Cząstka czystej KI','Wyssanie KI'])items.append(el('span','',name));
 const merge=el('div','orb-merge');
 for(const part of ['Energia KI','+','Energia KI','=','Energia KI'])merge.append(el('span',part.length>1?'orb-slot':'',part));
 const left=el('div');left.append(button('Włóż Energię',null,true),merge,button('Połącz',null,true));
 const right=el('div');const pair=el('div','orb-merge');pair.append(el('span','orb-slot','Energia KI'),el('span','orb-slot'));
 const actions=el('div','orb-merge');actions.append(button('Ulepsz/wydłuż',null,true),button('Przepal',null,true));right.append(pair,actions);
 const forge=el('div','orb-forge');forge.append(left,right);
 return soon('orb-workshop',items,forge);
}
function lockedWheel(item){
 const ring=el('div','orb-ring');
 wheel.forEach((name,i)=>{const slot=el('span','orb-socket','KI '+name);slot.style.setProperty('--angle',(i*45)+'deg');ring.append(slot);});
 const art=el('div','orb-art');art.innerHTML=itemArtMarkup(item);ring.append(art);
 return soon('orb-wheel',ring);
}
function lockedBag(){
 const row=names=>{const line=el('div','orb-tabs');for(const name of names)line.append(button(name,null,true));return line;};
 const grid=el('div','orb-grid');for(let i=0;i<24;i++)grid.append(el('span'));
 return soon('orb-bag',row(['Uśpione','Pospolite','Zwyczajne','Rzadkie','Epickie','Legendarne','Mityczne']),row(wheel.map(name=>'KI '+name)),grid);
}

export function initOrbPanel({transfer,upgrade}){
 const dialog=el('dialog','orb-dialog');document.body.append(dialog);
 let itemId=null,current=null;
 function draw(){
  const item=current,orb=item.orb,quality=qualityIndex(item.quality_id);
  const scroll=dialog.scrollTop,rulesOpen=dialog.querySelector('.orb-rules')?.open??false;
  const main=el('div','orb-main');
  const title=el('h2','quality-text-'+quality,orb.name);title.id='orbTitle';dialog.setAttribute('aria-labelledby','orbTitle');
  const rules=el('details','orb-rules');rules.append(el('summary','','Zasady działania'));
  const list=el('ul');
  for(const line of ['Kula daje +'+orb.bonusPct+'% do atrybutu przewodniego i do jego treningu.','Jedno miejsce na kulę dla PvM i PvP. Postęp zbiera tylko założona kula i zostaje on przy niej.','Pełny pasek przekazujesz przyciskiem. Nadmiar przechodzi dalej, a kolejne progi rosną.','Pasek obrażeń liczy jedną walkę — różne walki się nie sumują.','Ten sam przeciwnik liczy się najwyżej 10 razy dziennie. Fragi zdobywasz tylko w wojnie gildii.','Na poziomach 10, 20, 30, 40 i 49 kula czeka na „Podnieś Jakość”.'])list.append(el('li','',line));
  rules.append(list);rules.open=rulesOpen;
  const head=el('p','orb-head');head.append(el('span','','Atrybut przewodni kuli: '+(attributes[orb.attribute]??'—')),el('span','','Moc Kuli: '+orb.power));
  const rows=el('div','orb-bars');
  for(const bar of orb.bars){const row=el('div','orb-row');row.append(meter(bar.pct,bars[bar.key]),el('span','',bars[bar.key]),button('Przekaż punkty',()=>transfer(item.id,bar.key),!bar.ready));rows.append(row);}
  main.append(title,rules,el('p','',`Poziom kuli: ${orb.level} / ${orb.maxLevel} · ${qualities[quality]}`),meter(orb.expPct,'Doświadczenie kuli'),head,rows);
  if(orb.waiting)main.append(el('p','orb-note','Pasek EXP jest pełny — podnieś jakość, aby przekazywać dalej. Paski wciąż się napełniają.'));
  const quest=el('div','orb-quality');
  if(orb.requirements){
   const wanted=el('div');wanted.append(el('h3','','Wymagania Jakości'));
   for(const r of orb.requirements)wanted.append(el('p',r.have>=r.required?'met':'',`${requirements[r.key]}: ${Math.min(r.have,r.required)}/${r.required}`));
   quest.append(wanted,button('Podnieś Jakość',()=>upgrade(item.id),!orb.canUpgrade));
  }else quest.append(el('p','','Kula ma najwyższą jakość.'));
  main.append(quest,lockedParts());
  const close=button('✕',()=>dialog.close(),false);close.className='orb-close';close.setAttribute('aria-label','Zamknij');
  const columns=el('div','orb-columns');columns.append(main,lockedWheel(item));
  dialog.replaceChildren(close,columns,lockedBag());
  dialog.scrollTop=scroll;
 }
 return {
  open(item){itemId=item.id;current=item;draw();if(!dialog.open)dialog.showModal();},
  // Po każdej zmianie plecaka: odśwież otwarte okno albo zamknij je, gdy kula zniknęła.
  sync(items){
   if(!dialog.open)return;
   const item=items.find(i=>i.id===itemId&&i.orb);
   if(!item){dialog.close();return;}
   current=item;draw();
  }
 };
}
