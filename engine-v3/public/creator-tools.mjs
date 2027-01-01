import {allowedItemRaces} from './item-categories.mjs';
import {displayNumber} from './display-number.mjs';
import {confirmClick} from '/confirm-click.mjs';
// Narzędzia Panelu Twórcy dobudowane do edytorów: kopiowanie, wycofywanie, miejsca użycia,
// podglądy, mapy oraz wydanie (porównanie, publikacja, historia).
const errorText={
 content_definition_referenced:'Definicja jest używana. Najpierw usuń odwołania (zobacz „Gdzie używane”).',
 content_definition_owned:'Gracze mają już tę definicję. Zamiast usuwać, wycofaj ją.',
 content_definition_published:'Ten przedmiot był już opublikowany i nie można go usunąć. Wycofaj go („Wycofaj / przywróć”) i usuń ze sklepów oraz dropu.',
 content_audit_failed:'Wydanie ma błędy w odwołaniach. Nic nie zostało opublikowane.',
 content_runtime_conflict:'Wydanie unieważniłoby dane graczy. Nic nie zostało opublikowane.',
 content_runtime_busy:'Trwa zapis danych graczy. Spróbuj ponownie za chwilę.',
 content_review_conflict:'Ktoś zmienił szkic po sprawdzeniu. Sprawdź wydanie jeszcze raz.',
 content_revision_conflict:'W międzyczasie opublikowano inną wersję. Utwórz nowy szkic z aktualnej.',
 content_definition_conflict:'Ktoś inny zapisał tę definicję. Otwórz szkic ponownie przed zapisem.',
 release_geometry_failed:'Geometria mapy nie przeszła przeglądu. Nic nie zostało opublikowane.',
 release_reference_failed:'Mapa wskazuje brakującą misję lub przeciwnika. Nic nie zostało opublikowane.',
 editor_revision_conflict:'Szkic map zmienił się po sprawdzeniu. Sprawdź wydanie jeszcze raz.',
 editor_publication_conflict:'Świat opublikował ktoś inny. Sprawdź wydanie jeszcze raz.',
 editor_occupied_map_conflict:'Zmiana mapy uwięziłaby stojące na niej postacie. Nic nie zostało opublikowane.',
 editor_required_world_conflict:'Zmiana mapy przerwałaby rozpoczęte misje lub start gry. Nic nie zostało opublikowane.',
 editor_runtime_busy:'Trwa ruch graczy. Spróbuj ponownie za chwilę.'
};
export const explainError=code=>errorText[code]??code;
const changeLabels={added:'nowe',changed:'zmienione',removed:'usunięte'};
const currencyNames={gold:'złota',dragon_coin:'Smoczych Monet',zeni:'Zeni'};
export function createCreatorTools(app){
 const {el,root,request}=app;
 const make=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};
 const button=(host,text,action,id)=>{const b=make('button',text);b.type='button';if(id)b.id=id;b.onclick=action;host.append(b);return b;};
 const list=(host,rows)=>{const ul=make('ul');for(const row of rows)ul.append(make('li',row));host.append(ul);return ul;};
 const runNow=fn=>app.run(async()=>{try{await fn();}catch(e){throw Error(explainError(e.message));}});
 // Niezapisane zmiany (mapy, questy, formularze) zapisują się same, zanim narzędzie zadziała: nie trzeba pamiętać o zapisie.
 // Jeśli coś się zapisało, stare sprawdzenie wydania jest nieaktualne, więc trzeba je powtórzyć.
 let onSaveFailed=()=>{},onSaved=()=>{},toolBusy=false;
 const run=fn=>void (async()=>{
  if(toolBusy)return;toolBusy=true;
  try{
   if(app.hasUnsaved()){
    const result=await app.saveAll();
    if(!result.ok){onSaveFailed(result);return;}
    if(result.saved.length)onSaved();
   }
   // toolBusy trzyma się do końca narzędzia: drugi klik ma odpaść, a nie ustawić się w kolejce i np. potwierdzić przywrócenie.
   await runNow(fn);
  }finally{toolBusy=false;}
 })();
 const itemName=id=>app.state().definitions.find(d=>d.kind==='item'&&d.id===id)?.data.name??id;
 // Pierwsze wolne ID kopii, bez pytania o nie.
 const freeId=base=>{const taken=id=>app.state().definitions.some(d=>d.id===id);let id=base.slice(0,120);for(let n=2;taken(id);n++)id=base.slice(0,120)+'-'+n;return id;};
 const draftRequired=()=>{const s=app.state();if(!s.editable)throw Error('Najpierw utwórz szkic.');if(s.dirty)throw Error('Najpierw zapisz lub odrzuć zmiany w formularzu.');return s;};

 // Miejsca użycia i usuwanie
 async function showUsage(host,kind,id){
  const {references}=await request(root+'/usage/'+app.state().revision.id+'/'+kind+'/'+id);
  host.replaceChildren(make('strong','Gdzie używane: '+(references.length||'nigdzie')));
  list(host,references.map(r=>r.kind+' · '+r.name+' ['+r.id+'] — '+r.path));
 }
 async function remove(kind,id){
  const s=draftRequired(),d=s.definitions.find(d=>d.kind===kind&&d.id===id);
  if(!d||!confirmClick('Usunąć ze szkicu: '+(d.data.name??id)+'?'))return;
  await request(root+'/remove',{revisionId:s.revision.id,kind,id,expectedData:d.data});
  await app.reload(await request(root+'/revision/'+s.revision.id));app.status('Usunięto ze szkicu.');
 }
 function tools(panel,id){const box=make('div',undefined,'bar creator-tools');box.id=id;const out=make('div',undefined,'creator-usage');out.id=id+'Output';el(panel).prepend(box,out);return [box,out];}

 // Przedmioty
 const [itemBar,itemOut]=tools('itemPanel','itemTools');
 button(itemBar,'Kopiuj przedmiot',()=>{const {data}=app.item();if(!data)return;app.newItem({...structuredClone(data),name:data.name+' (kopia)'});app.status('Wpisz nowe ID i zapisz kopię.');},'itemCopy');
 button(itemBar,'Wycofaj / przywróć',()=>run(async()=>{
  const s=draftRequired(),{id}=app.item(),d=s.definitions.find(d=>d.kind==='item'&&d.id===id);if(!d)return;
  const data={...d.data,retired:d.data.retired!==true};
  d.data=(await request(root+'/edit',{revisionId:s.revision.id,kind:'item',id,expectedData:d.data,data})).definition.data;
  app.selectItem(id);app.status(d.data.retired?'Przedmiot wycofany: zostaje u graczy, ale audyt zablokuje nowe źródła.':'Przedmiot przywrócony.');
 }),'itemRetire');
 button(itemBar,'Gdzie używany',()=>run(async()=>{const {id}=app.item();if(id)await showUsage(itemOut,'item',id);}),'itemUsage');
 button(itemBar,'Usuń ze szkicu',()=>run(()=>remove('item',app.item().id)),'itemRemove');
 button(itemBar,'Podgląd karty',()=>{
  const {id,data}=app.item();if(!data)return;
  const card=make('div',undefined,'creator-card');
  if(data.image){const img=make('img');img.src='/engine-art/'+data.image.replace(/^assets\//,'');img.alt='';card.append(img);}
  card.append(make('strong',data.name+(data.retired?' (wycofany)':'')),make('div',[data.slot,'poziom '+(data.requiredLevel??1),allowedItemRaces(data).join(', ')||'każda rasa',data.stackable?'w stosach':'pojedynczy'].join(' · ')),make('p',data.description??'Bez opisu'));
  list(card,Object.entries(data.base??{}).map(([k,v])=>k+': +'+v));card.append(make('small','ID: '+(id??'(nowy)')));
  itemOut.replaceChildren(card);
 },'itemCard');

 // Misje
 const [questBar,questOut]=tools('questEditor','questTools');
 const move=delta=>app.changeQuest((q,i)=>{const j=i+delta;if(j<0||j>=q.steps.length)return i;[q.steps[i],q.steps[j]]=[q.steps[j],q.steps[i]];return j;});
 button(questBar,'Etap w górę',()=>move(-1),'stepUp');
 button(questBar,'Etap w dół',()=>move(1),'stepDown');
 button(questBar,'Kopiuj etap',()=>app.changeQuest((q,i)=>{q.steps.splice(i+1,0,structuredClone(q.steps[i]));return i+1;}),'stepCopy');
 button(questBar,'Kopiuj misję',()=>run(async()=>{
  const s=draftRequired(),{data}=app.quest();if(!data)return;const id=freeId(data.id+'-kopia');
  const result=await request(root+'/create',{revisionId:s.revision.id,kind:'quest',id,data:{...structuredClone(data),id,name:data.name+' (kopia)'}});
  s.definitions.push(result.definition);app.selectQuest(id);app.status('Skopiowano misję. Nowe ID: '+id);
 }),'questCopy');
 button(questBar,'Gdzie używana',()=>run(async()=>{const {id}=app.quest();if(id)await showUsage(questOut,'quest',id);}),'questUsage');
 button(questBar,'Usuń misję ze szkicu',()=>run(()=>remove('quest',app.quest().id)),'questRemove');

 // Przeciwnicy
 const [enemyBar,enemyOut]=tools('enemyEditor','enemyTools');
 const enemyId=()=>{const d=app.state().definitions.find(d=>d.kind==='enemy'&&d.id===el('enemySelect').value);return d?.id??null;};
 button(enemyBar,'Gdzie używany',()=>run(async()=>{const id=enemyId();if(id)await showUsage(enemyOut,'enemy',id);}),'enemyUsage');
 button(enemyBar,'Usuń przeciwnika ze szkicu',()=>run(async()=>{const id=enemyId();if(id)await remove('enemy',id);}),'enemyRemove');

 // Mapy: ten sam kreator co pod /world-editor-lab, w zakładce panelu.
 const mapsFrame=el('mapsFrame');

 // Wydanie
 const panel=el('releasePanel');
 panel.append(make('h2','Publikacja — wydanie i historia'),make('p','Szkic → sprawdzenie → porównanie → publikacja przez administratora. Gra zacznie używać nowej wersji bez restartu.','muted'));
 const draftBar=make('div',undefined,'bar'),drafts=make('select');drafts.id='releaseDrafts';drafts.setAttribute('aria-label','Szkice');draftBar.append(drafts);panel.append(draftBar);
 button(draftBar,'Otwórz szkic',()=>run(async()=>{if(!drafts.value)return;if(app.state().dirty&&!confirmClick('Odrzucić niezapisane zmiany?'))return;await app.reload(await request(root+'/revision/'+drafts.value));app.status('Otwarto szkic.');}),'releaseOpen');
 const includeLabel=make('label'),include=make('input');include.type='checkbox';include.id='releaseMaps';include.checked=true;includeLabel.append(include,' Dołącz zapisany szkic map');panel.append(includeLabel);
 const releaseBar=make('div',undefined,'bar'),report=make('div');report.id='releaseReport';panel.append(releaseBar,report);
 let reviewed=null;
 const publishButton=()=>{publish.disabled=!(reviewed?.ok&&app.state().canPublish&&reviewed.revisionId===app.state().revision?.id);};
 // Wydanie bierze tylko to, co zapisane, więc przed sprawdzeniem i publikacją zapisuje się wszystko samo (run wyżej).
 // Tu tylko pokazujemy, co się nie zapisało, i unieważniamy stare sprawdzenie.
 onSaved=()=>{reviewed=null;publishButton();};
 onSaveFailed=result=>{
  reviewed=null;publishButton();
  report.replaceChildren(make('h3','Nie udało się zapisać wszystkich zmian'),make('p','Wydanie obejmuje tylko to, co zapisane. Popraw poniższe i kliknij ponownie.'));
  list(report,result.problems);
  button(report,'Przejdź do kreatora map',()=>app.openMaps(),'releaseGoMaps');
 };
 // Po publikacji nie ma szkicu: otwieramy ostatni aktualny albo tworzymy nowy.
 async function ensureDraft(){
  const s=app.state();if(s.editable)return '';
  const current=(await request(root+'/drafts')).drafts.find(d=>d.current);
  await app.reload(await request(current?root+'/revision/'+current.id:root+'/draft',current?undefined:{expectedPublishedId:s.publishedId}));
  mapsFrame.contentWindow?.dboContentRefresh?.();await refresh();
  return current?'Otworzyłem Twój ostatni szkic (nr '+current.revision+').':'Utworzyłem nowy szkic.';
 }
 button(releaseBar,'Sprawdź i porównaj',()=>run(async()=>{
  const note=await ensureDraft(),s=draftRequired();reviewed=null;publishButton();
  const result=await request(root+'/release-review',{revisionId:s.revision.id,includeMaps:include.checked});
  reviewed={...result,revisionId:s.revision.id,expectedPublishedId:s.publishedId};
  report.replaceChildren(make('h3',result.ok?'Brak błędów — można publikować':'Publikacja zablokowana'));
  const issues=[...result.issues.map(i=>i.id+(i.step===null||i.step===undefined?'':' · etap '+(i.step+1))+' — '+i.code+(i.target?' ['+i.target+']':'')),...(result.runtimeIssues??[]).map(i=>i.message??'dane graczy: '+(i.source??i.kind)+' / '+i.definition_id+' — '+(i.reason??'brak definicji')+' ('+i.affected+')')];
  if(issues.length)list(report,issues);
  if(result.warnings?.length){report.append(make('h3','Ostrzeżenia (nie blokują publikacji)'));list(report,result.warnings.map(w=>w.id+' · etap '+(w.step+1)+' — brak nagrody dla rasy ['+w.target+']'));}
  if(note)report.append(make('p',note,'muted'));
  if(!result.changes.definitions.length&&!result.changes.maps.length)report.append(make('p','Nic nie różni się od tego, co jest w grze. Jeśli coś zmieniałeś, sprawdź, czy zostało zapisane.'));
  report.append(make('h3','Zmiany treści: '+result.changes.definitions.length));
  list(report,result.changes.definitions.map(c=>changeLabels[c.change]+' · '+c.kind+' · '+c.name+' ['+c.id+']'+(c.fields.length?' — '+c.fields.slice(0,20).map(f=>f.path+': '+JSON.stringify(f.before)+' → '+JSON.stringify(f.after)).join('; ').slice(0,2000)+(c.fields.length>20?' … i '+(c.fields.length-20)+' kolejnych pól':''):'')));
  if(result.world){report.append(make('h3','Zmiany map: '+result.changes.maps.length));list(report,result.changes.maps.map(m=>changeLabels[m.change]+' · '+m.id+(m.players?' · stoi tu graczy: '+m.players:'')+(m.fields.length?' — '+m.fields.slice(0,8).map(f=>f.path).join(', '):'')));}
  else if(include.checked)report.append(make('p','Nie ma zapisanego szkicu map — wydanie obejmie samą treść.','muted'));
  report.append(make('h3','Rozpoczęte misje objęte zmianą: '+result.changes.quests.length));
  list(report,result.changes.quests.map(q=>q.name+' ['+q.id+'] · graczy w trakcie: '+q.players+' · dokończą ją w dotychczasowej wersji, nagrody nie naliczą się ponownie'));
  publishButton();
 }),'releaseReview');
 const publish=button(releaseBar,'Opublikuj wydanie',()=>run(async()=>{
  if(!reviewed?.ok)return;
  const s=draftRequired();
  if(!confirmClick('Opublikować wydanie? Gracze zobaczą je od razu.'))return;
  await request(root+'/publish',{revisionId:reviewed.revisionId,expectedPublishedId:reviewed.expectedPublishedId,expectedFingerprint:reviewed.fingerprint,...(reviewed.world?{world:reviewed.world}:{})});
  reviewed=null;publishButton();await app.reload();await refresh();report.replaceChildren(make('h3','Opublikowano wydanie. Wersja poprzednia jest w historii.'));app.status('Opublikowano wydanie.');
 }),'releasePublish');
 publish.disabled=true;
 panel.append(make('h3','Historia'));
 const historyBar=make('div',undefined,'bar'),history=make('select');history.id='releaseHistory';history.size=6;history.setAttribute('aria-label','Historia wydań');historyBar.append(history);panel.append(historyBar);
 const restoreLabel=make('label'),restoreMaps=make('input');restoreMaps.type='checkbox';restoreMaps.id='releaseRestoreMaps';restoreMaps.checked=true;restoreLabel.append(restoreMaps,' Przywróć też mapy z tamtego wydania');panel.append(restoreLabel);
 const restore=button(panel,'Przywróć wybraną wersję',()=>run(async()=>{
  const s=app.state(),id=history.value;if(!id||id===s.publishedId)return;
  const check=await request(root+'/release-review',{revisionId:id,includeMaps:false});
  if(!check.ok){report.replaceChildren(make('h3','Tej wersji nie można przywrócić'));list(report,[...check.issues,...check.runtimeIssues].map(i=>JSON.stringify(i)));return;}
  if(!confirmClick('Przywrócić tę wersję? Konta, postacie, ekwipunek i postępy zostają.'))return;
  await request(root+'/restore',{revisionId:id,expectedPublishedId:s.publishedId,expectedFingerprint:check.fingerprint,restoreMaps:restoreMaps.checked});
  await app.reload();await refresh();app.status('Przywrócono wersję.');
 }),'releaseRestore');

 async function refresh(){
  const s=app.state();if(!s.revision)return;
  const [draftData,historyData]=await Promise.all([request(root+'/drafts'),request(root+'/history')]);
  drafts.replaceChildren(...draftData.drafts.map(d=>new Option('Szkic '+d.revision+' · '+new Date(d.created_at).toLocaleString('pl-PL')+(d.current?'':' · NIEAKTUALNY'),d.id)));
  history.replaceChildren(...historyData.revisions.map(r=>new Option('Wersja '+r.revision+' · '+(r.status==='published'?'AKTYWNA':'archiwalna')+(r.published_at?' · '+new Date(r.published_at).toLocaleString('pl-PL'):''),r.id)));
  restore.disabled=!s.canPublish;publishButton();
 }
 return {
  refresh,
  loaded(){reviewed=null;publish.disabled=true;for(const out of [itemOut,questOut,enemyOut])out.replaceChildren();},
  shown(id){
   if(id==='mapsPanel'&&!mapsFrame.hasAttribute('src'))mapsFrame.src='/world-editor-lab?embedded=1';
   if(id==='releasePanel')runNow(refresh);
  },
  craftPreview(recipe){
   if(!recipe)return '';
   return 'Koszt: '+displayNumber(recipe.gold)+' '+currencyNames[recipe.currency??'gold']+' · szansa '+displayNumber(recipe.chance)+'%'+(recipe.minSmithLevel>1?' · od '+recipe.minSmithLevel+'. poziomu kowalstwa':'')+' · składniki: '+(recipe.materials.map(m=>itemName(m.id)+' ×'+m.count).join(', ')||'brak')+' · porażka: koszt i składniki przepadają'+(recipe.outputs?' · wynik: '+(recipe.outputs.map(itemName).join(' / ')||'brak'):'');
  }
 };
}
