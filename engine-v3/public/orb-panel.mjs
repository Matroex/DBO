// Okno „Kula Energii KI” (układ: docs/design/kula-energii-ki.webp). Liczy serwer, tu tylko widok z item.orb i ekwipunku.
import {itemArtMarkup,qualityIndex,bindTooltip,hideItemPopups} from '/legacy-ui.mjs';
import {confirmClick} from '/confirm-click.mjs';

const attributes={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
const bars={mob:'Pokonane potwory',guild:'Zdobyty EXP gildii',pvp:'Wygrane pojedynki PvP',train:'Spędzony czas na treningu',damage:'Zadane obrażenia'};
const requirements={level:'Poziom Kuli',players:'Pokonani gracze',fame:'Sława',frags:'Zdobyte Fragi',power:'Moc Kuli'};
const qualities=['Pospolita','Zwyczajna','Rzadka','Epicka','Legendarna','Mityczna'];
// Osiem energii: klucz, nazwa, kolor gniazda z makiety i znak widoczny w pustym gnieździe (atak, siła, duch, mistrzostwo, bóg, zniszczenie, demon, zaświaty).
const wheel=[['ataku','Ataku','#4a5cff','攻'],['mocy','Mocy','#ff8fc8','力'],['ducha','Ducha','#22b8ff','霊'],['mistrzostwa','Mistrzostwa','#8d8d99','極'],['boga','Boga','#ff3b45','神'],['zniszczenia','Zniszczenia','#f2f4ff','破'],['demonow','Demonów','#9a55d8','魔'],['zaswiatow','Zaświatów','#5fd6b4','冥']];
const kiQualities=['dormant','common','uncommon','rare','epic','legendary','mythic'];
const kiTabs=['Uśpione','Pospolite','Zwyczajne','Rzadkie','Epickie','Legendarne','Mityczne'];
const resources=[['ki-remnants','Pozostałości KI'],['ki-saturation','Nasycenie KI'],['ki-pure-fragment','Cząstka czystej KI'],['ki-siphon','Wyssanie KI']];
const upgradeChances=[80,70,60,50,40,30,20];
const attributeColors={strength:'#ff4b55',speed:'#f2f4ff',endurance:'#57e06a',intelligence:'#b36bff',ki:'#38a8ff'};
const outcomes={insert:['Energia trafiła do koła.'],remove:['Wyjęto energię.','Nie udało się — energia przepadła.'],merge:['Połączenie udane: energia o stopień wyższa.','Nie udało się — została jedna energia tej samej jakości.'],upgrade:['Ulepszenie udane.','Ulepszenie nieudane.'],extend:['Dodano 24 godziny.'],burn:['Przepalono energię.']};
// Projekt okna w pikselach; na komputerze skaluje się w całości, żeby nie było przewijania.
const designWidth=1200,narrow=900;
const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
const meter=(pct,label)=>{
 const bar=el('div','orb-meter');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',label);bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(pct));
 const fill=el('i');fill.style.width=pct+'%';bar.append(fill,el('span','',pct+'%'));return bar;
};
const button=(text,onClick,disabled)=>{const b=el('button','',text);b.type='button';b.disabled=disabled;if(onClick)b.onclick=onClick;return b;};
const isKi=row=>row.definition?.slot==='energia-ki'&&row.bag_slot===null&&row.equipment_slot===null;
const qualityTabOf=row=>Math.max(0,kiQualities.indexOf(row.quality_id));
const wheelRow=entry=>({id:'wheel-'+entry.kind,definition_id:entry.definitionId,quality_id:entry.quality,upgrade_level:entry.ki.level,definition:{slot:'energia-ki',name:entry.name,image:'assets/items/'+entry.definitionId+'-'+entry.quality+'.webp',ki:entry.ki}});
const materialArt=id=>{const img=el('img');img.src='/engine-art/items/'+id+'.webp';img.alt='';return img;};

// Kwadrat z energią: grafika, poziom ulepszenia i dymek jak w ekwipunku.
function tile(row,onClick,label){
 const node=el(onClick?'button':'span','orb-slot'+(row?' quality-'+qualityIndex(row.quality_id):''));
 if(onClick){node.type='button';node.onclick=onClick;}
 node.setAttribute('aria-label',label??row?.definition?.name??'Puste miejsce');
 if(row){
  node.innerHTML=itemArtMarkup(row);
  if(Number(row.upgrade_level))node.append(el('b','orb-plus','+'+row.upgrade_level));
  bindTooltip(node,row);
 }
 return node;
}

export function initOrbPanel({transfer,upgrade,energy,closed}){
 const dialog=el('dialog','orb-dialog');document.body.append(dialog);
 let itemId=null,current=null,items=[],qualityTab=0,kindTab=0,picked=null,material=null,pair=[],result=null,status='',pending=false;
 const fit=()=>{dialog.style.zoom=innerWidth<narrow?'':String(Math.min(1,(innerWidth-24)/designWidth,(innerHeight-24)/dialog.offsetHeight));};
 const refit=()=>{dialog.style.zoom='';fit();};
 addEventListener('resize',()=>{if(dialog.open)refit();});
 dialog.addEventListener('close',()=>{hideItemPopups();picked=material=result=null;pair=[];status='';closed();});

 const stored=id=>items.find(i=>i.id===id&&isKi(i));
 const count=definitionId=>items.filter(i=>i.definition_id===definitionId&&i.bag_slot!==null).reduce((sum,i)=>sum+Number(i.quantity),0);
 // Wybrana energia: z ekwipunku (id) albo z koła (kind).
 const chosenRow=()=>{
  if(!picked?.kind)return stored(picked?.id);
  const entry=current.orb.wheel.find(e=>e.kind===picked.kind);
  return entry&&wheelRow(entry);
 };
 async function act(input){
  if(pending)return null;
  pending=true;status='';redraw();
  const done=await energy(input);
  pending=false;
  if(done.receipt){const r=done.receipt;status=outcomes[r.kiAction]?.[r.success?0:1]??'';if(r.amount)status+=' Pozostałości KI +'+r.amount+'.';}
  else status=done.error;
  redraw();
  return done.receipt??null;
 }
 async function insert(row){
  if(await act({action:'kiInsert',itemId:row.id,orbId:itemId})){picked={kind:row.definition_id.slice('energia-ki-'.length)};redraw();}
 }

 function forge(){
  const resource=el('div','orb-resources');
  for(const [id,name] of resources){
   const amount=count(id),cell=el('div'),usable=id!=='ki-remnants';
   const slot=el(usable?'button':'span','orb-slot'+(material===id?' orb-picked':''));
   slot.append(materialArt(id),el('b','orb-plus',String(amount)));slot.setAttribute('aria-label',name+': '+amount);
   if(usable){slot.type='button';slot.disabled=!amount;slot.setAttribute('aria-pressed',String(material===id));slot.onclick=()=>{material=material===id?null:id;redraw();};}
   cell.append(slot,el('small','',name));resource.append(cell);
  }
  const quality=kiQualities[qualityTab],tab=items.filter(i=>isKi(i)&&i.definition_id==='energia-ki-'+wheel[kindTab][0]&&i.quality_id===quality&&i.id!==result);
  if(!pair.every(stored))pair=[];
  const [a,b]=pair.map(stored),made=result&&stored(result),clearPair=()=>{pair=[];redraw();};
  const merge=el('div','orb-line');
  merge.append(tile(a,a&&clearPair),el('span','orb-sign','+'),tile(b,b&&clearPair),el('span','orb-sign','='),
   tile(made,made&&(()=>{qualityTab=qualityTabOf(made);result=null;redraw();}),made?'Wyjmij wynik: '+made.definition.name:'Wynik łączenia'));
  const fill=button('Włóż Energię',()=>{
   result=null;pair=[...tab].sort((x,y)=>x.upgrade_level-y.upgrade_level).slice(0,2).map(i=>i.id);
   status='';if(pair.length<2){pair=[];status='Potrzeba dwóch energii tego samego rodzaju i jakości.';}
   redraw();
  },pending||qualityTab===kiQualities.length-1);
  const join=button('Połącz',async()=>{
   const done=await act({action:'kiMerge',itemId:pair[0],otherId:pair[1]});
   if(done){pair=[];result=done.itemId;redraw();}
  },pending||pair.length<2);

  if(material&&!count(material))material=null;
  const row=chosenRow(),level=Number(row?.upgrade_level??0),target=row&&(picked.kind?{orbId:itemId,kind:picked.kind}:{itemId:row.id});
  const work=el('div','orb-line');
  const materialSlot=el('span','orb-slot');
  if(material){materialSlot.append(materialArt(material));materialSlot.setAttribute('aria-label',resources.find(r=>r[0]===material)[1]);}
  work.append(tile(row,row&&(()=>{picked=null;redraw();}),row?'Odłóż: '+row.definition.name:'Wybrana energia'),materialSlot);
  const full=material==='ki-pure-fragment'&&level>=upgradeChances.length,endless=material==='ki-saturation'&&row?.definition.ki?.timeMs==null;
  const improve=button('Ulepsz / wydłuż',()=>void act({action:'kiImprove',...target,material}),pending||!row||!material||material==='ki-siphon'||full||endless);
  const last=picked?.kind
   ?button('Wyjmij',async()=>{
     const siphon=material==='ki-siphon';
     if(!confirmClick('Wyjąć energię? Szansa '+(siphon?90:50)+'%, porażka niszczy energię.'))return;
     if(await act({action:'kiRemove',orbId:itemId,kind:picked.kind,siphon})){picked=null;redraw();}
    },pending||!row)
   :button('Przepal',async()=>{
     if(!confirmClick('Przepalić '+row.definition.name+'? Energia zniknie.'))return;
     if(await act({action:'kiBurn',itemId:row.id})){picked=null;redraw();}
    },pending||!row);
  const actions=el('div','orb-line');actions.append(improve,last);
  const hint=!row?'Kliknij energię w ekwipunku lub w kole.'
   :material==='ki-pure-fragment'?(full?'Energia ma najwyższy poziom.':'Szansa na +'+(level+1)+': '+upgradeChances[level]+'%. Porażka cofa o 1.')
   :material==='ki-saturation'?(endless?'Ta energia nie ma limitu czasu.':'Wydłuża o 24 h (najwyżej 7 dni).')
   :picked.kind?'Wyjęcie: 50%, z Wyssaniem KI 90%.'
   :'Kliknij jej puste gniazdo w kole, aby włożyć.';
  const block=(...children)=>{const box=el('div','orb-block');box.append(...children);return box;};
  const panel=el('div','orb-panel orb-workshop');
  panel.append(el('h3','','Warsztat energii'),block(resource),block(fill,merge,join),block(work,actions,el('small','orb-hint',hint)));
  return panel;
 }

 function ringPanel(item){
  const orb=item.orb,quality=qualityIndex(item.quality_id),row=chosenRow();
  const ring=el('div','orb-ring');
  wheel.forEach(([kind,name,color,sign],i)=>{
   const entry=orb.wheel.find(e=>e.kind===kind),fits=!entry&&row&&!picked.kind&&row.definition_id==='energia-ki-'+kind;
   const socket=el('button','orb-socket'+(fits?' orb-fits':'')+(picked?.kind===kind?' orb-picked':''));socket.type='button';
   socket.style.setProperty('--angle',(i*45)+'deg');socket.style.setProperty('--rim',color);
   socket.setAttribute('aria-label','KI '+name+(entry?', włożona':fits?', włóż wybraną energię':', puste'));
   if(entry){
    const art=el('span','orb-energy');art.innerHTML=itemArtMarkup(wheelRow(entry));socket.append(art);
    if(entry.ki.level)socket.append(el('b','orb-plus','+'+entry.ki.level));
    bindTooltip(socket,wheelRow(entry));
    socket.onclick=()=>{picked={kind};redraw();};
   }else{
    const glyph=el('span','orb-glyph',sign);glyph.lang='ja';glyph.setAttribute('aria-hidden','true');
    socket.append(el('span','orb-glass'),glyph);socket.disabled=!fits||pending;
    if(fits)socket.onclick=()=>void insert(row);
   }
   socket.append(el('small','','KI '+name));ring.append(socket);
  });
  const art=el('div','orb-art'+(item.quality_id==='mythic'?' orb-mythic':''));art.style.setProperty('--glow',attributeColors[orb.attribute]??'#fff');art.innerHTML=itemArtMarkup(item);
  ring.append(art,el('p','orb-badge quality-text-'+quality,qualities[quality]));
  const box=el('div','orb-wheel');box.append(ring);return box;
 }

 function bag(){
  const all=items.filter(i=>isKi(i)&&i.id!==result),kindId=k=>'energia-ki-'+wheel[k][0];
  const tabs=(className,names,active,totals,select)=>{
   const line=el('div','orb-tabs '+className);
   names.forEach((name,i)=>{const b=button(name+(totals[i]?' ('+totals[i]+')':''),()=>{select(i);pair=[];redraw();},false);b.setAttribute('aria-pressed',String(i===active));line.append(b);});
   return line;
  };
  const shown=all.filter(i=>i.quality_id===kiQualities[qualityTab]&&i.definition_id===kindId(kindTab)).sort((a,b)=>b.upgrade_level-a.upgrade_level||a.id.localeCompare(b.id));
  const grid=el('div','orb-grid');
  for(let i=0;i<60;i++){
   const row=shown[i];
   if(!row){grid.append(el('span','orb-slot'));continue;}
   const node=tile(row,()=>{if(picked?.id!==row.id){picked={id:row.id};redraw();}});
   if(picked?.id===row.id)node.classList.add('orb-picked');
   node.ondblclick=()=>{if(!current.orb.wheel.some(e=>e.kind===wheel[kindTab][0]))void insert(row);};
   grid.append(node);
  }
  const panel=el('div','orb-panel orb-bag');
  panel.append(
   tabs('orb-tabs-quality',kiTabs,qualityTab,kiQualities.map(q=>all.filter(i=>i.quality_id===q).length),i=>qualityTab=i),
   tabs('',wheel.map(([,name])=>'KI '+name),kindTab,wheel.map((_,k)=>all.filter(i=>i.quality_id===kiQualities[qualityTab]&&i.definition_id===kindId(k)).length),i=>kindTab=i),
   grid);
  return panel;
 }

 function draw(){
  const item=current,orb=item.orb,quality=qualityIndex(item.quality_id);
  const scroll=dialog.scrollTop,rulesOpen=dialog.querySelector('.orb-rules')?.open??false;
  if(picked&&!chosenRow())picked=null;
  const header=el('header','orb-header');
  const title=el('h2','quality-text-'+quality,orb.name);title.id='orbTitle';dialog.setAttribute('aria-labelledby','orbTitle');
  const rules=el('details','orb-rules');rules.append(el('summary','','Zasady działania'));
  const list=el('ul');
  for(const line of ['Kula daje +'+orb.bonusPct+'% do atrybutu przewodniego i do jego treningu.','Jedno miejsce na kulę dla PvM i PvP. Postęp zbiera tylko założona kula i zostaje on przy niej.','Pełny pasek przekazujesz przyciskiem. Nadmiar przechodzi dalej, a kolejne progi rosną.','Pasek obrażeń liczy jedną walkę, a na mapie każdy pokonany mob to osobna walka — nic się nie sumuje.','Ten sam przeciwnik liczy się najwyżej 10 razy dziennie. Fragi zdobywasz tylko w wojnie gildii.','Na poziomach 10, 20, 30, 40 i 49 musisz wypełnić pasek doświadczenia kuli (EXP) do 100%. Dopiero wtedy, jeśli spełniasz też wszystkie wymagania jakości, przycisk „Podnieś Jakość” stanie się aktywny.','Energie w kole działają w PvM i PvP, gdy kula jest założona. Czas ubywa tylko, gdy grasz.','Wyjęcie energii udaje się w 50% (z Wyssaniem KI w 90%), porażka ją niszczy. Łączenie dwóch takich samych: 70% na wyższą jakość.','Ulepszenie zużywa Cząstkę czystej KI. Na targ i do handlarza trafiają energie od epickiej.'])list.append(el('li','',line));
  rules.append(list);rules.open=rulesOpen;
  const note=el('p','orb-status',pending?'Chwila…':status);note.setAttribute('role','status');
  const close=button('✕',()=>dialog.close(),false);close.className='orb-close';close.setAttribute('aria-label','Zamknij');
  header.append(title,note,rules,close);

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

  const columns=el('div','orb-columns');columns.append(main,ringPanel(item),forge());
  dialog.replaceChildren(header,columns,bag());
  dialog.scrollTop=scroll;
 }
 const redraw=()=>{if(dialog.open){hideItemPopups();draw();refit();}};
 return {
  isOpen:()=>dialog.open,
  open(item){itemId=item.id;current=item;draw();if(!dialog.open)dialog.showModal();refit();},
  // Po każdej zmianie plecaka: odśwież otwarte okno albo zamknij je, gdy kula zniknęła.
  sync(next){
   items=next;
   if(!dialog.open)return;
   const item=items.find(i=>i.id===itemId&&i.orb);
   if(!item){dialog.close();return;}
   current=item;redraw();
  }
 };
}
