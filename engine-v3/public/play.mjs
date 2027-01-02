import {allowedItemRaces,fitsItemRace} from './item-categories.mjs';
import {itemCategoryLabels,itemCategories,fitsEquipmentSet,planSources,equipmentSlots as slots,wornKey} from './item-categories.mjs';
import {initOrbPanel} from './orb-panel.mjs';
import {displayNumber,compactNumber} from './display-number.mjs';
import {damageKind,freshHits,showEnemyHits,damageSvg,damageMs} from './damage-numbers.mjs';
import {confirmClick as mustConfirm} from '/confirm-click.mjs';
// W grze nie pytamy „Na pewno?” (potwierdzenia zostają w kreatorze); mustConfirm tylko przy usunięciu postaci, ogłoszeniu GM do wszystkich, zapomnieniu wyniesienia i anulowaniu lotu z górnego paska.
const confirmClick=()=>true;
import '/world-renderer.mjs';
import {drawWorldGround,drawWorldScenery,drawWorldMarker,mapBadge,titleBadge,questMarkPosition} from '/world-visual.mjs';
import {createPlayerApi} from '/player-api.mjs';
import {bossPosition,bossTouchRadius} from '/world-boss-path.mjs';
import {initAccount} from '/account.mjs';
import {initChat} from '/chat.mjs';
import {initHud} from '/hud.mjs';
import {WISH_ID,createWishWindow} from '/wish.mjs';
import {initDragonBalls} from '/dragon-balls.mjs';
import {initRebirthTree} from '/rebirth-tree.mjs';
import {initRebirth} from '/rebirth-page.mjs';
import {initTravelPanel} from '/travel-panel.mjs';
import {initWorldBossPage} from '/world-boss-page.mjs';
import {initPremiumShop} from '/premium-shop.mjs';
import {initCards} from '/cards-panel.mjs';
import {initCardTable} from '/card-table.mjs';
import {cardTile} from '/card-view.mjs';
import {initCharacterBox} from '/character-box.mjs';
import {pollWhileVisible} from '/guild-view.mjs';
import {arrivalReloader,travelArrival} from '/arrival.mjs';
import {initTraderPanel} from '/trader-panel.mjs';
import {initForgePanel} from '/forge-panel.mjs';
import {initHunterPanel} from '/hunter-panel.mjs';
import {initFishingPanel} from '/fishing-panel.mjs';
import {initKnowledgePanel} from '/knowledge-panel.mjs';
import {initStoragePanel,initCapsuleWindow,capsuleItemId,draggedFromStore} from '/storage-panel.mjs';
import {initMarkPanel} from '/mark-panel.mjs';
import {initElderKaiPanel} from '/elder-kai-panel.mjs';
import {isMarkTool,canUseOnItem,markSiphonId} from '/marks.mjs';
import {h,guildTabView,loadGuildData,mergeGuildData,guildRoster,warEndRefresh,serverNow,trainingClock,trainingLeft,leaveDialog,leaderName,planetNames,guildArtSpecs,guildProfile} from '/guild-view.mjs';
import {storyBattleView,tournamentBattle} from '/story-battle-view.mjs';
import {describeEffects,effectDefs} from '/technique-effects.mjs';
import {canPlaceCombatMove} from '/combat-placement.mjs';
import {techniqueImage} from '/technique-art.mjs';
import {initAscensionPicker} from '/ascension-picker.mjs';
import {nearbyPortals,mapMarkers,questMapMarkers,isQuestShortcut,worldInteraction,questsInRange,tradersInRange,talkAnchor,worldCamera,spriteDirection,trackPeers,presencePace,peerPosition,walkPace} from '/movement-input.mjs';
import {stepWorldDirection} from '/world-movement.mjs';
import {redrawEvery,frameDue} from '/world-redraw.mjs';
import {bagPage,canEquip,placeBagCell,bagOccupancy,fitsBag,isTallItem,isMaterialItem,inBagSection,bagSectionText,storageRefresh,bagReloader,deferredRefresh} from '/inventory-view.mjs';
import {isOpenable,lootTile,itemArtMarkup,bindTooltip,itemActions,hideItemPopups,setDragging,qualityIndex,planLabel,raceLabel,tooltipMarkup,artSource,QUALITY,positionPopup,esc as escapeHtml} from '/legacy-ui.mjs';
import {setItemDragImage} from '/drag-image.mjs';
import {isNearWorldEncounter} from '/world-encounter-geometry.mjs';
import {createWorldForms,createRaceSprites,createGmSprites,devilFormId} from '/world-forms.mjs';
let inventoryPage=1;
import {pendingLootBattle,receiveBattleLoot} from '/loot-receipt.mjs';
import {questGoalView,storyFightPending} from '/quest-goal.mjs';
import {openTowerDialog} from '/tower-dialog.mjs';
import {openKaioDialog} from '/kaio-dialog.mjs';
import {createTowerScene,createTowerHud,createManualTowerClock,runManualTowerPulse} from '/manual-tower-view.mjs';
import {initPowerTower} from '/power-tower-panel.mjs';
import {remainingSeconds,formatRemaining,activityRefreshDue,battleRefreshDue,battleRefreshPlan,applyBattlePlayer,mergeRefreshedCombat,spiritRefresher} from '/activity-clock.mjs';
const tabStorage=(()=>{try{return sessionStorage;}catch{return null;}})(),characterKey='dboidle_character';
const api=createPlayerApi({storage:tabStorage}),$=id=>document.getElementById(id);
const worldForms=createWorldForms(()=>view?.profile?.race_id,formId=>chooseForm(formId));
let worldFormsOwner=null;
for(const control of ['movementPad','worldPortalControls'])$('worldMapControls').append($(control));
const labels={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',gold:'Złoto',zeni:'Zeni',dragon_coin:'Smocze monety'};
const quality={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',mythic:'Mityczny',dormant:'Uśpiony'};
const options=(id,values)=>$(id).replaceChildren(...values.map(([value,label])=>new Option(label,value)));
function preserveOptions(id,values){const previous=$(id).value;options(id,values);if(values.some(([value])=>value===previous))$(id).value=previous;}
options('attribute',Object.entries(labels).slice(0,5));options('hours',[1,2,3,4,5,6,7,8,9,10,11,12].map(n=>[n,n]));options('minutes',[1,5,30,60,120,240,360].map(n=>[n,n===60?'1 godzina':n===120?'2 godziny':n===240?'4 godziny':n===360?'6 godzin':n+' minut']));$('minutes').value='60';options('slot',slots.map(s=>[s,s]));
let quietRun=false,viewVersion=0,mailShown=false,mapStale=false;
// Odpowiedź /upgrades dla dymka. Ważna, dopóki `view` jest ten sam i gracz nie zmienił strony (showPage).
let wishRead=null;
let busy=false,view=null,world=null,upgradeSelection=null,layout=null,lastActivityRefresh=0,lastBattleAttempt=0,lastBattleDetails=0,lastBattleInventory=0,battleOrbStale=false,openingBattlePollAt=null,battlePollPaused=false,lootRecovery=null,lootReceipt=null;
let battlePollTask=null;
let restoring=false;
const selectedQuest=()=>world?.catalog?.find(q=>q.id===$('questId').value);
const id=()=>$('character').value;
// Handlarz i Bulma pożyczają prawdziwe okno ekwipunku, więc układanie, menu i otwieranie działają jak zawsze.
const bagNode=document.querySelector('.engine-inventory .eq-right'),bagHome=bagNode.parentNode,bagAfter=bagNode.nextSibling;
const bagStatus=$('eqSelection'),statusHome=bagStatus.parentNode,statusText=bagStatus.textContent;
let bagGuest=null; // {click,dblclick,decorate,changed} panelu NPC, który trzyma plecak
const npcBag={
 lend(host,guest){bagGuest=guest;bagStatus.textContent='';host.append(bagNode,bagStatus);renderInventory();},
 back(){if(!bagGuest)return;bagGuest=null;bagHome.insertBefore(bagNode,bagAfter);statusHome.append(bagStatus);bagStatus.textContent=statusText;if(view)renderInventory();},
 redraw:()=>renderInventory(),
 rows:()=>(view?.inventory?.items??[]).filter(row=>row.bag_slot!==null&&row.bag_slot!==undefined),
 // Energie KI sprzedawalne u handlarza (od epickiej) leżą poza plecakiem.
 energies:()=>(view?.inventory?.items??[]).filter(row=>row.definition?.slot==='energia-ki'&&row.bag_slot===null&&['epic','legendary','mythic'].includes(row.quality_id)),
 start:()=>(inventoryPage-1)*60,
 capacity:()=>view?.inventory?.capacity??0,
 dragged:()=>bagDrag?{from:'bag',row:bagDrag.item,offset:bagDrag.offset}:null
};
// Po dotarciu przeładowanie świata nie może przepaść, gdy trwa inna akcja (run() wtedy nic nie robi).
const mapStaleText='Nie udało się wczytać mapy, odśwież stronę.';
const arrival=arrivalReloader({run,characterId:id,hidden:()=>document.hidden,onVisible:fn=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)fn();}),fail:()=>{mapStale=true;$('gameStatus').textContent=mapStaleText;}});
const travelPanel=initTravelPanel({api,characterId:id,onArrive:travelArrival(arrival,{settle:()=>travelPanel.settle(),refresh})});
const premiumShop=initPremiumShop({api,characterId:id,onChange:()=>void run(refresh,true)});
$('premiumOpen').onclick=()=>void premiumShop.open();
const powerTower=initPowerTower({host:document.querySelector('[data-page="power-tower"]'),api,characterId:id,onChange:()=>void run(refresh,true),
 race:()=>view?.profile?.race_id,
 openBattle:b=>{
  if(!b?.tower||currentPage!=='power-tower')return;
  world={...world,battle:b};hiddenBattleId=null;battlePollPaused=false;
  lastBattleAttempt=performance.now();
  openingBattlePollAt=Number.isFinite(b.openingAttackInMs)?lastBattleAttempt+b.openingAttackInMs:null;
  renderBattleControls();
 },
 // Fasolki i technikę wybiera się w tym samym oknie co przed walką z mobami.
 prepare:async(start,fail)=>{
  const character=id();
  try{
   const [{settings},{techniques}]=await Promise.all([api.worldSettings(character),api.techniques(character)]);
   if(currentPage!=='power-tower'||character!==id())return;
   renderWorldPreparation(settings,techniques);
   preparedBattle={character,start,fail};$('worldPrepStatus').textContent='';worldPrep.showModal();
  }catch(error){fail(error);}
 }});
const boxId='skrzynia-postaci';
// Po spakowaniu i otwarciu zmienia się też lista postaci, więc odświeżamy wybór razem z plecakiem.
const characterBox=initCharacterBox({api,characterId:id,onDone:async(inventory,message)=>{await run(roster,true);await inventoryAction(async()=>inventory,()=>message);}});
const useBox=row=>void(row.box?characterBox.open(row):characterBox.pack(row));
// Szybkie użycie (przy ścieżce, nad stroną): chmurka otwiera podróż, Kaioken i najwyższe SSJ włączają przemianę. Widoczne po odblokowaniu.
// Grafiki: assets/ui/quick-slots/chmurka.png, kaioken.png, ssj.png (do czasu ich dodania kwadrat pokazuje literę).
const ssjOrder=['ssj','ssj2','ssj3','ssj4','ssj-god','ssjb','ssjb-kaioken','ssjb-perfect'];
const quickSlotInfo={travel:{title:'Szybka podróż',line:'Otwiera podróż Magiczną Chmurką.',art:'ui/quick-slots/chmurka.png',glyph:'☁'},kaioken:{title:'Kaioken',line:'Włącza lub wyłącza przemianę.',art:'ui/quick-slots/kaioken.png',glyph:'K'},ssj:{title:'Super Saiyan',line:'Włącza lub wyłącza najwyższą odblokowaną przemianę SSJ.',art:'ui/quick-slots/ssj.png',glyph:'S'}};
// Cząsteczki (Zenkai…): liczniki postaci; na pulpicie i w technikach widać te, które kreator oznaczył jako widoczne.
let particleState={character:null,at:0,list:[]};
async function refreshParticles(force=false){
 const character=id();
 if(!character||!api.authenticated()){particleState={character:null,at:0,list:[]};return;}
 if(!force&&particleState.character===character&&Date.now()-particleState.at<8000)return;
 particleState={...particleState,character,at:Date.now()};
 try{const {particles}=await api.particles(character);if(character!==id())return;particleState={character,at:Date.now(),list:particles};if(view)renderCharacterPanels();}catch{}
}
let quickState={character:null,at:0,travel:false,forms:[],running:''};
async function refreshQuickSlots(force=false){
 const character=id();
 if(!character||!api.authenticated()){$('quickSlots').hidden=true;return;}
 if(!force&&quickState.character===character&&Date.now()-quickState.at<15000)return;
 quickState={...quickState,character,at:Date.now()};
 try{
  const known=await api.quickSlots(character);
  if(character!==id())return;
  const tfs=known.transformations;
  const running=tfs.find(t=>t.active)?.formId??'';
  quickState={character,at:Date.now(),travel:known.travel,forms:tfs.map(t=>t.formId),running,techByForm:Object.fromEntries(tfs.map(t=>[t.formId,t.id]))};
  worldForms.setUnlocked(character,quickState.forms,Object.fromEntries(tfs.map(t=>[t.formId,t])));
  worldForms.set(running);
  worldForms.setDevil(character,known.devilForm??null);
  renderQuickSlots();
 }catch{}
}
// '' albo włączona forma wyłącza przemianę, inna ją włącza; wygląd i przyciski biorą stan z serwera.
// '' to „Forma podstawowa”: wyłącza i przemianę rasy, i Devil form.
function chooseForm(formId){
 if(busy)return;
 const running=quickState.running,devil=worldForms.devil()===true,changes=[];
 if(formId===devilFormId)changes.push([devilFormId,devil?'deactivate':'activate']);
 else{
  if(!formId&&devil)changes.push([devilFormId,'deactivate']);
  const techniqueId=quickState.techByForm?.[formId||running];
  if(techniqueId)changes.push([techniqueId,!formId||formId===running?'deactivate':'activate']);
 }
 if(!changes.length)return;
 void run(async()=>{for(const [techniqueId,action] of changes)await api.setTransformation(id(),techniqueId,action);await refresh();await refreshQuickSlots(true);if(currentPage==='techniques')await loadCombatAndTechniques();if(currentPage==='world')renderWorldOverview();},true);
}
function renderQuickSlots(){
 const host=$('quickSlots'),owned=new Set(quickState.forms),topSsj=[...ssjOrder].reverse().find(f=>owned.has(f));
 const slots=[quickState.travel&&'travel',owned.has('kaioken')&&'kaioken',topSsj&&'ssj'].filter(Boolean);
 host.hidden=!slots.length;hideGameTip();
 host.replaceChildren(...slots.map(key=>{
  const info=quickSlotInfo[key],button=document.createElement('button');button.type='button';button.className='quick-slot';button.dataset.slot=key;
  button.setAttribute('aria-label',info.title);
  const activeForm=quickState.running,on=key==='kaioken'?activeForm==='kaioken':key==='ssj'?ssjOrder.includes(activeForm):false;
  button.setAttribute('aria-pressed',String(on));
  const glyph=document.createElement('span');glyph.textContent=info.glyph;button.append(glyph);
  const img=document.createElement('img');img.alt='';img.src='/engine-art/'+info.art;img.onload=()=>glyph.remove();img.onerror=()=>img.remove();button.append(img);
  gameTip(button,info.title,info.line);
  button.onclick=()=>{
   if(key==='travel'){showPage('fast-travel','Szybka podróż');if(currentPage==='fast-travel')travelPanel.show();return;}
   chooseForm(key==='kaioken'?'kaioken':ssjOrder.includes(activeForm)?activeForm:topSsj);
  };
  return button;
 }));
}
const traderPanel=initTraderPanel({api,characterId:id,cell:bagCell,bag:npcBag,side:$('worldSide'),frame:$('worldFrame'),
 onChange:()=>void refresh().then(render).catch(()=>{}),onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const forgePanel=initForgePanel({api,characterId:id,side:$('worldSide'),
 onChange:()=>void refresh().then(render).catch(()=>{}),onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const hunterPanel=initHunterPanel({api,characterId:id,icon:questItemIcon,side:$('worldSide'),
 onChange:()=>void refresh().then(render).catch(()=>{}),onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const storagePanel=initStoragePanel({api,characterId:id,icon:questItemIcon,cell:bagCell,bag:npcBag,side:$('worldSide'),frame:$('worldFrame'),
 onChange:(action,input)=>{
  const mode=storageRefresh(action,input);
  if(mode==='none')return;
  if(mode==='inventory'){void refreshInventoryAfterStorage().catch(()=>void refresh().then(render).catch(()=>{}));return;}
  void refresh().then(render).catch(()=>{});
 },onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const markPanel=initMarkPanel({api,characterId:id,icon:questItemIcon,side:$('worldSide'),
 onChange:()=>void refresh().then(render).catch(()=>{}),onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const elderKaiPanel=initElderKaiPanel({api,characterId:id,side:$('worldSide'),
 onChange:()=>void refresh().then(render).catch(()=>{}),onQuest:questId=>openWorldQuest(questId),
 onClose:()=>{$('worldInteraction').hidden=Boolean(worldQuestId);if(currentPage==='world')renderWorldPrompt();}});
const capsuleWindow=initCapsuleWindow({api,cell:bagCell,bag:npcBag,host:document.querySelector('.engine-inventory .eq-left'),bagHost:document.querySelector('.engine-inventory .eq-right'),
 // Przestawienie w samej kapsule nie zmienia plecaka; przeniesienie zmienia plecak i to, co misje z niego liczą.
 run:(apply,bagChanged)=>quietAction(async character=>{await apply(character);$('eqSelection').textContent='';if(bagChanged)await refreshInventoryAfterStorage();return {};})});
const fishingPanel=initFishingPanel({api,characterId:id,page:$('fishingPage'),isVisible:()=>currentPage==='fishing',status:text=>{$('gameStatus').textContent=text;},
 onChange:()=>void refresh().then(render).catch(()=>{})});
const closeNpcPanels=()=>{traderPanel.close();forgePanel.close();hunterPanel.close();storagePanel.close();markPanel.close();elderKaiPanel.close();};
// Handlarz, kowal, łowca albo Bulma, zależnie od tego, kim jest NPC.
function openTrader(npc){
 const marker={...npc,mapId:world.map.id};
 if(Math.hypot(world.position.x-marker.x,world.position.y-marker.y)>=60){$('gameStatus').textContent='Podejdź bliżej, aby porozmawiać.';return;}
 if(worldQuestId)setWorldQuest();
 const quest=questsInRange(world).find(q=>q.questId===marker.questId);
 closeNpcPanels();
 if(marker.fisher){void fishingPanel.talk();return;}
 void (marker.smithId?forgePanel:marker.hunterId?hunterPanel:marker.keeperId?storagePanel:marker.markTraderId?markPanel:marker.elderKai?elderKaiPanel:traderPanel).start(marker,{questId:quest?.questId??null});
 $('worldInteraction').hidden=true;renderWorldPrompt();
}
function lines(target,values){$(target).replaceChildren(...values.map(value=>{const p=document.createElement('p');p.textContent=value;return p;}));}
const menuGroups=[['POSTAĆ',[['Pulpit','dashboard'],['Statystyki','stats'],['Profil Postaci','profile'],['Walka','combat'],['Ekwipunek','inventory'],['Misje','quests'],['Aktywności','daily']]],['AKTYWNOŚCI',[['Turniej','tournament'],['Event','event'],['Pole bitwy','arena'],['Trening','training'],['Rozwój Duchowy','spirit'],['Szybka podróż','fast-travel'],['Łowiectwo','fishing'],['World Bossy','world-bosses'],['Wieża Mocy','power-tower']]],['WZMOCNIENIA',[['Techniki','techniques'],['Umiejętności','skills'],['Smocze kule','dragon-balls'],['Ulepszanie','smith'],['Kowalstwo','smith']]]];
// Ustawienia są zawsze ostatnie w kafelku POSTAĆ; nowe pozycje dopisuj w menuGroups powyżej.
menuGroups[0][1].push(['Ustawienia','settings']);
let currentPage='dashboard',currentLabel='Pulpit',guildRequest=0,worldQuestId=null,worldQuestAnchor=null;
function setJournalDetail(open=false){
 $('questJournal').hidden=open;
 $('questPanelHost').hidden=!open;
}
$('questJournalReturn').onclick=()=>setJournalDetail();

function setWorldQuest(id=null){
 if(id)closeNpcPanels();
 worldQuestId=id;
 const panel=$('questPanel'),host=id?$('worldSide'):$('questPanelHost');
 if(panel.parentElement!==host)host.append(panel);
 $('worldInteraction').hidden=Boolean(id);
 $('questReturn').textContent=id?'Zamknij':'Wróć na mapę';
 $('questPicker').hidden=Boolean(id);
 if(currentPage==='world')renderWorldPrompt();
}

function openWorldQuest(id){
 const anchor=questsInRange(world).find(q=>q.questId===id);
 if(!anchor){$('gameStatus').textContent='Podejdź bliżej, aby porozmawiać.';return;}
 worldQuestAnchor=anchor;
 $('questId').value=id;
 upgradeSelection=null;
 setWorldQuest(id);
 renderQuest();
}
const worldBossPage=initWorldBossPage({api,characterId:id,openWorld:()=>showPage('world','Mapa świata'),claimed:()=>void run(refresh,true),
 travel:mapId=>{showPage('fast-travel','Szybka podróż');if(currentPage==='fast-travel')travelPanel.start(mapId);}});
function showPage(page,label,redraw=false){
 if(currentPage==='smith'&&smithLocked()&&(page!==currentPage||label!==currentLabel)){ $('gameStatus').textContent='Najpierw zakończ lub odzyskaj wynik operacji kowalskiej.';return; }
 if(page==='stats'&&currentPage!==page)void refreshBonuses();
 if(page!=='inventory')capsuleWindow.close();
 if(currentPage!==page){clearMovement();if(currentPage==='arena')arenaRequest++;if(currentPage==='tournament')tournamentRequest++;if(currentPage==='market')marketRequest++;if(currentPage==='ranking'){rankingRequest++;closeRankingProfile();}}
 hideItemPopups();
 if(page!=='world'){if(worldQuestId)setWorldQuest();closeNpcPanels();}
 if(page==='quests'&&currentPage!==page)setJournalDetail();
 if(currentPage!==page)wishRead=null;
 currentPage=page;currentLabel=label;closeProfileWindows();
 if(page!=='mail')clearMailView();
 if(page!=='guild')clearGuildView();
 for(const section of document.querySelectorAll('#pageBody > section[data-page]'))section.hidden=section.dataset.page!==page;
 const crumbGroup=[...menuGroups,['SPOŁECZNOŚĆ',[['Ranking','ranking'],['Handel','market'],['Karty DBOIdle','cards']]]].find(([,entries])=>entries.some(([name,key])=>key===page&&name===label))?.[0];
 $('breadcrumb').textContent=page==='world'?'':({'dragon-balls':'Smocze kule'})[page]??(crumbGroup?crumbGroup+' / '+label.toLocaleUpperCase('pl'):label.toLocaleUpperCase('pl'));
 $('game').classList.toggle('equipment-view',page==='inventory');
 $('game').classList.toggle('world-view',page==='world');
 syncWorldBattleWindow(world?.battle);
 if(page==='world')queueMicrotask(()=>{void refreshPresence();});
 if(page==='smith')mountSmith();
 if(page==='dragon-balls')queueMicrotask(()=>{void dragonPanel.refresh();});
 if(page==='profile')void refreshOwnProfile();
 if(page==='skills'&&!redraw)queueMicrotask(()=>void rebirthPanel.refresh());if(page==='rebirth'&&!redraw)queueMicrotask(()=>rebirthPanel.show());
 if(page==='world-bosses')queueMicrotask(()=>worldBossPage.show());
 if(page==='settings'){void refreshTitles();$('renameName').value='';$('renameMessage').textContent=$('renameCost').textContent='';if(!document.querySelector('[data-settings-panel=account]').hidden)void refreshRename();}
 // Przerysowanie ekranu (redraw) nie jest wejściem w zakładkę: bez tego pobieranie zapętlało się z render().
 if((page==='combat'||page==='techniques')&&view&&(!redraw||!layout))queueMicrotask(()=>{if(id())void loadCombatAndTechniques().then(()=>render(),e=>{$('status').textContent='Błąd: '+e.message;});}); // bez run(): odświeżanie nie może połykać kliknięć PvM/PvP
 updateRailSelection();
}
const worldButton=document.createElement('button');
worldButton.type='button';worldButton.dataset.page='world';worldButton.textContent='ŚWIAT';
worldButton.onclick=()=>{closeRailFlyout();showPage('world','Mapa świata');};
$('nav').append(worldButton);
for(const [group,entries] of menuGroups){
 const details=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent=group;details.append(summary);details.open=group==='POSTAĆ';
 for(const [label,page] of entries){const button=document.createElement('button');button.type='button';button.dataset.page=page;button.textContent=label;button.onclick=()=>{showPage(page,label);if(page==='arena'&&currentPage==='arena')void refreshArena();if(page==='tournament'&&currentPage==='tournament')void refreshTournament();if(page==='daily'&&currentPage==='daily')void refreshDaily();if(page==='fast-travel'&&currentPage==='fast-travel')travelPanel.show();if(page==='fishing'&&currentPage==='fishing')fishingPanel.show();if(page==='power-tower'&&currentPage==='power-tower')void powerTower.show();};details.append(button);}
 $('nav').append(details);
}
// [T-008] Odrodzenie i Boska presja trafiają do menu tylko przy włączonym systemie; bez niego menu jest jak dawniej.
menuGroups.find(([group])=>group==='WZMOCNIENIA')[1].push(['Odrodzenie','rebirth']); // tylko dla okruszka nad stroną
const rebirthButton=document.createElement('button'),pressureButton=document.createElement('button');
for(const button of [rebirthButton,pressureButton]){button.type='button';button.dataset.page='rebirth';button.onclick=()=>{closeRailFlyout(true);showPage('rebirth','Odrodzenie');};}
rebirthButton.textContent='Odrodzenie';pressureButton.className='dbi-nav-pressure';
const guildButton=document.createElement('button');guildButton.type='button';guildButton.dataset.page='guild';guildButton.textContent='GILDIA';guildButton.onclick=()=>{showPage('guild','GILDIA');if(currentPage==='guild')void refreshGuild();};$('nav').append(guildButton);
const guildTabLabels={home:'Główna',members:'Członkowie',hq:'Kwatera',planet:'Planeta',training:'Trening',wars:'Wojny',invites:'Zaproszenia',deposit:'Depozyt',group:'Grupowa',notes:'Notatki',economy:'Ekonomia',settings:'Ustawienia'};
const trainingErrors={training_nothing_to_support:'Nie ma już kogo wesprzeć.',insufficient_funds:'Nie masz Smoczej Monety.'};
const hqErrors={hq_busy:'Teraz nie możesz się przenieść: zakończ walkę, lot lub wróć z planety.',insufficient_exp:'Gildia ma za mało doświadczenia.',guild_level_conflict:'Stan kwatery się zmienił. Spróbuj jeszcze raz.',hq_guild_level:'Gildia ma za niski poziom.',hq_points:'Brakuje punktów.',hq_locked:'Najpierw kupcie to ulepszenie.',hq_used_today:'Dziś ta próba już została wykorzystana.',guild_building_max:'To ulepszenie jest już na maksimum.',guild_forbidden:'Potrzebujesz uprawnienia „Kwatera”.'};
let guildTab='home',guildData=null,guildDirty=false,pendingGuildDeposit=null,pendingGuildGroup=null;
const guildErrors={already_member:'Ta postać już należy do gildii.',guild_name_taken:'Nazwa gildii jest już zajęta.',guild_tag_taken:'Taki skrót gildii już istnieje. Wybierz inny.',insufficient_funds:'Nie masz wystarczającej ilości waluty.',insufficient_exp:'Za mało EXP na bieżącym poziomie.',invite_exists:'Zaproszenie już oczekuje.',invite_missing:'Zaproszenie nie jest już dostępne.',request_missing:'Ta prośba nie jest już aktualna.',guild_full:'Gildia osiągnęła limit członków.',guild_transfer_required:'Przywódca musi najpierw przekazać przywództwo lub usunąć pozostałych członków.',guild_level_conflict:'Poziom obiektu uległ zmianie.',guild_planet_owned:'Brak możliwości zakupu planety.',guild_planet_required:'Brak możliwości ulepszenia.',guild_building_max:'Brak możliwości ulepszenia.',guild_forbidden:'Brak uprawnienia do tej akcji.',guild_price_conflict:'Cena uległa zmianie. Spróbuj ponownie.',guild_members_changed:'Skład gildii się zmienił. Spróbuj ponownie.',operation_conflict:'Nie udało się powtórzyć operacji. Spróbuj ponownie.',wallet_overflow:'Przekroczono limit salda.'};
function showGuildMessage(message,error=false){
 const box=$('guildAlert');box.textContent=message;box.hidden=!message;box.classList.toggle('error',error);
}
function closeGuildLeave(){document.querySelector('.dbi-guild .dbi-guild-dialog')?.remove();}
function renderGuild(){
 const data=guildData,member=!!data?.guild;
 guildDirty=false;
 $('guildTop').hidden=$('guildTabs').hidden=$('guildContent').hidden=!member;
 $('guildSetup').hidden=$('guildCreate').hidden=!data||member;
 for(const button of $('guildTabs').querySelectorAll('button')){
  const active=button.dataset.guildTab===guildTab;
  button.setAttribute('aria-pressed',String(active));button.classList.toggle('active',active);
 }
 if(!member){
  $('guildContent').replaceChildren();
  const invites=data?.invites??[];
  $('guildPending').hidden=!invites.length;
  $('guildPending').replaceChildren(...(invites.length?[h('h3',{},'Zaproszenia do gildii'),...invites.map(invite=>h('div',{},h('button',{type:'button',className:'guild-link',onclick:()=>void openGuildCard(invite.guild_id)},invite.name+(invite.tag?' ['+invite.tag+']':'')),
   h('button',{type:'button',onclick:()=>void answerGuildInvite('accept',invite.guild_id)},'Akceptuj'),
   h('button',{type:'button',onclick:()=>void answerGuildInvite('decline',invite.guild_id)},'Odrzuć')))]:[]));
  if(data)for(const option of $('guildCurrency').options){
   const cost=data.creationCosts[option.value];option.dataset.cost=String(cost);
   option.textContent=cost.toLocaleString('pl-PL')+(option.value==='gold'?' złota':' Zeni')+' (masz: '+BigInt(view?.profile?.wallets?.[option.value]??0).toLocaleString('pl-PL')+')';
  }
  return;
 }
 $('guildPending').replaceChildren();
 const {guild}=data;
 // Logo gildii zastępuje domyślny emblemat z inicjałami; tło nagłówka też jest ustawiane w Ustawieniach.
 const emblem=$('guildEmblem').parentElement,images=guild.images??{};
 emblem.querySelector('img')?.remove();emblem.classList.toggle('has-logo',Boolean(images.logo));
 if(images.logo){const img=document.createElement('img');img.src='/guild-art/'+images.logo+'.png';img.alt='';emblem.append(img);}
 $('guildTop').style.setProperty('--guild-banner',images.background?"url('/guild-art/"+images.background+".png')":'');
 $('guildEmblem').textContent=(guild.tag??guild.name).slice(0,2);
 $('guildHeroName').replaceChildren(guild.name+' ',h('span',{},'['+(guild.tag??'—')+']'));
 const fact=(label,value)=>h('span',{},label,h('b',{},String(value)));
 $('guildHeroFacts').replaceChildren(fact('♟ Członkowie: ',guild.memberCount),fact('Poziom gildii: ',guild.stats?.guildLevel??1),fact('✦ Przywódca: ',leaderName(data)));
 $('guildContent').replaceChildren(...guildTabView(guildTab,data,id(),guildActions));
}
for(const [key,label] of Object.entries(guildTabLabels)){
 const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.guildTab=key;
 button.onclick=()=>{if(!busy&&guildData?.guild){guildTab=key;showGuildMessage('');renderGuild();void refreshGuild();}};
 $('guildTabs').append(button);
}
// Odliczanie do końca aktywnych wojen; po zerze odświeżamy dane gildii (serwer sam zamyka wojnę i liczy wynik).
// Karta Trening też odświeża się sama (pozostały czas, kto wsparł).
async function refreshGuildTraining(){
 const character=id();if(!character||busy||currentPage!=='guild'||guildTab!=='training'||!guildData?.guild)return;
 try{
  const training=trainingClock(await api.guildTraining(character));
  if(character!==id()||currentPage!=='guild'||guildTab!=='training'||busy||!guildData?.guild||JSON.stringify(training)===JSON.stringify(guildData.training))return;
  guildData.training=training;renderGuild();
 }catch{}
}
pollWhileVisible(refreshGuildTraining,5000);
// Panel Ekonomia odświeża się sam co 10 s (kto stoi na której planecie, kto jest gotowy), bez przeładowania gry.
async function refreshTeleport(){
 const character=id();if(!character||busy||currentPage!=='guild'||guildTab!=='economy'||!guildData?.guild)return;
 try{
  const teleport=await api.guildTeleport(character);
  if(character!==id()||currentPage!=='guild'||guildTab!=='economy'||busy||!guildData?.guild)return;
  if(JSON.stringify(teleport)===JSON.stringify(guildData.teleport))return;
  guildData.teleport=teleport;renderGuild();
 }catch{}
}
pollWhileVisible(refreshTeleport,10000);
const warEnded=warEndRefresh(()=>refreshGuild(true));
// [L41] Skończony trening znika od razu, nie dopiero przy następnym odpytaniu.
const trainingEnded=warEndRefresh(refreshGuildTraining,10000,serverNow);
setInterval(()=>{
 const ends=[];
 for(const el of document.querySelectorAll('.dbi-war-left')){
  const left=Math.max(0,Math.floor((Date.parse(el.dataset.endsAt)-Date.now())/1000));
  el.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
  ends.push(el.dataset.endsAt);
 }
 const trained=[];
 for(const el of document.querySelectorAll('.dbi-train-left')){el.textContent=trainingLeft(el.dataset.endsAt);trained.push(el.dataset.endsAt);}
 if(currentPage==='guild'&&!busy){void warEnded(ends);void trainingEnded(trained);}
},1000);
function clearGuildView(){
 guildRequest++;guildData=null;closeGuildLeave();showGuildMessage('');$('guildStatus').textContent='';renderGuild();
}
function resetGuildView(){
 clearTournament();
 clearArena();
 clearMarket();
 $('inventoryActions').open=false;
 closeRankingProfile();closeProfileWindows();rankingRequest++;
 clearMailView();
 guildTab='home';clearGuildView();$('guildCreate').reset();
 currentPage='dashboard';currentLabel='Pulpit';
 closeRailFlyout();updateRailSelection();
 for(const section of document.querySelectorAll('#pageBody > section[data-page]'))section.hidden=section.dataset.page!==currentPage;
 $('breadcrumb').textContent=currentLabel;
 $('game').classList.remove('equipment-view');
}
// Odświeżenie w tle nie przerysowuje zaczętego formularza ani otwartego okna; po udanej akcji (force) przerysowuje zawsze.
for(const type of ['input','change'])$('guildContent').addEventListener(type,()=>{guildDirty=true;});
async function refreshGuild(force=false){
 const character=id();if(!character||busy||currentPage!=='guild')return;
 const request=++guildRequest;const current=()=>request===guildRequest&&character===id()&&currentPage==='guild'&&api.authenticated();
 if(!guildData)$('guildStatus').textContent='Pobieranie danych gildii…';
 try{
  const fresh=await loadGuildData(api,character,guildTab);
  if(!current())return;
  // Po odejściu z gildii następna (nowa albo z zaproszenia) otwiera się od karty Główna.
  if(!fresh.guild)guildTab='home';
  const data=mergeGuildData(guildData,fresh);
  $('guildStatus').textContent='';
  // Bez zmian w danych nie przerysowujemy, żeby nie kasować wpisywanego tekstu.
  if(!force&&JSON.stringify(data)===JSON.stringify(guildData))return;
  if(!force&&data.guild&&guildData?.guild&&(guildDirty||document.querySelector('.guild-member-dialog[open]')))return;
  guildData=data;renderGuild();
 // Chwilowy błąd nie czyści okna z danymi; utrata dostępu (401/404) czyści.
 }catch(e){if(current()){if(!guildData||e.status===401||e.status===404){guildData=null;renderGuild();}$('guildStatus').textContent='Nie udało się pobrać danych gildii: '+e.message;}}
}
async function guildAction(send,success,errors={}){
 if(busy||currentPage!=='guild'||!id())return false;
 const character=id();let result,failure=null;
 showGuildMessage('');
 await run(async()=>{try{result=await send(character);}catch(e){if(e.status===401)throw e;failure=e.message;}},true);
 if(character!==id()||currentPage!=='guild')return false;
 await refreshGuild(!failure);
 if(failure){showGuildMessage(errors[failure]??guildErrors[failure]??'Błąd: '+failure,true);return false;}
 if(result===undefined)return false;
 showGuildMessage(typeof success==='function'?success(result):success);
 await syncView();
 return true;
}
async function answerGuildInvite(action,guildId){
 if(await guildAction(c=>api.changeGuildInvite(c,action,guildId),action==='accept'?'Dołączono do gildii.':'Odrzucono zaproszenie.')&&action==='accept'){guildTab='home';renderGuild();}
}
// Grafika gildii z pliku: sprawdzamy rozmiar pliku i wymiary w przeglądarce, serwer sprawdza to jeszcze raz.
const fileToBase64=async file=>{const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);};
// createImageBitmap zamiast <img src=blob:>, bo polityka bezpieczeństwa strony nie przepuszcza adresów blob: dla obrazków.
const imageSize=async file=>{const bitmap=await createImageBitmap(file);const size={width:bitmap.width,height:bitmap.height};bitmap.close();return size;};
const guildArtErrors={guild_art_size:'Zły rozmiar obrazu. Sprawdź wymagane wymiary przy tej grafice.',invalid_guild_art:'To nie jest poprawny plik PNG (bez przeplotu, do 3 MB).',guild_forbidden:'Brak uprawnień do zmiany grafik gildii.'};
const teleportErrors={guild_forbidden:'Brak uprawnienia „Teleportacja”.',teleport_limit:'Przekroczony limit Kapsuły teleportacyjnej.',teleport_not_ready:'Ktoś z wybranych wyłączył tryb gotowości.',planet_unknown:'Nieznana planeta.',hq_voyages:'Najpierw kupcie w kwaterze „Podróże planetarne”.'};
const attackErrors={guild_forbidden:'Brak uprawnienia „Teleportacja”.',planet_owned:'Twoja gildia już kontroluje tę planetę.',hq_voyages:'Najpierw kupcie w kwaterze „Podróże planetarne”.',planet_limit:'Osiągnięto limit posiadanych planet.',no_warriors:'Na tej planecie nie ma Twoich wojowników.',planet_unknown:'Nieznana planeta.'};
const attackText=r=>r.result==='takeover'?'Przejęto planetę '+r.planetName+' bez walki.':r.result==='win'?'Zwycięstwo! Planeta '+r.planetName+' jest pod kontrolą Twojej gildii.':'Porażka. Planeta '+r.planetName+' pozostaje przy obrońcy.';
// Okno „Zaczekaj” z odliczaniem do kolejnego ataku (odstęp między atakami gildii).
function showAttackWait(seconds){
 document.querySelector('.dbi-eco-wait')?.remove();
 const time=h('b',{class:'dbi-eco-wait-time'},'');
 let remaining=Math.max(1,Math.ceil(seconds));
 const dialog=h('dialog',{class:'dbi-eco-wait'},h('h3',{},'Zaczekaj'),h('p',{},'Kolejny atak będzie możliwy za:'),time,h('button',{type:'button',onclick:()=>dialog.close()},'Zamknij'));
 const show=()=>{time.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');};
 const timer=setInterval(()=>{remaining-=1;if(remaining<=0){dialog.close();return;}show();},1000);
 dialog.addEventListener('close',()=>{clearInterval(timer);dialog.remove();});
 document.body.append(dialog);show();dialog.showModal();
}
const guildActions={
 rerender:()=>renderGuild(),
 notice:(message,failure)=>showGuildMessage(message,failure),
 profile:characterId=>void openProfile(characterId),
 hqTravel:()=>{
  if(busy)return;const hero=id();
  void guildAction(c=>api.changeGuildHq(c,{action:'travel'}),'Jesteś w kwaterze gildii.',hqErrors).then(ok=>{
   if(hero!==id())return;
   // Przeładowanie nie może przepaść, nawet gdy gracz zdążył zmienić stronę albo odświeżenie się nie udało.
   arrival.start(refresh);
   if(ok)showPage('world','Mapa świata');
  });
 },
 hqReturn:()=>{if(!busy)void guildAction(c=>api.changeGuildHq(c,{action:'return'}),'Wracasz na poprzednie miejsce.',hqErrors).then(()=>run(refresh));},
 trainingSupport:jobId=>{if(!busy)void guildAction(c=>api.changeGuildTraining(c,{action:'support',jobId}),'Wsparłeś(aś) trening.',trainingErrors);},
 trainingSupportAll:cost=>{if(!busy&&confirmClick('Wesprzeć wszystkich za '+cost+' Smoczą Monetę?')){const operationId=crypto.randomUUID();void guildAction(c=>api.changeGuildTraining(c,{action:'support_all',operationId}),result=>'Wsparto treningi: '+result.supported+'.',trainingErrors);}},
 hqBuy:(upgrade,name,level,cost)=>{if(!busy&&confirmClick((level?'Ulepszyć ':'Kupić ')+name+' za '+cost.points.toLocaleString('pl-PL')+' punktów gildyjnych'+(cost.quarters?' i '+cost.quarters.toLocaleString('pl-PL')+' punktów kwatery':'')+'?'))void guildAction(c=>api.changeGuildHq(c,{action:'buy_upgrade',upgrade,expectedLevel:level}),name+': poziom '+(level+1)+'.',hqErrors);},
 hqBuff:(active,cost)=>{if(!busy&&confirmClick('Włączyć bonus do północy za '+cost+' punktów kwatery?'))void guildAction(c=>api.changeGuildHq(c,{action:'activate_buff',expectedLevel:active}),'Bonus włączony.',hqErrors);},
 hqVenture:action=>{if(!busy&&confirmClick(action==='boss'?'Zaatakować bossa gildyjnego? Próba jest jedna dziennie.':'Wyruszyć do dungeonu? Próba jest jedna dziennie.'))void guildAction(c=>api.changeGuildHq(c,{action}),result=>action==='boss'?(result.success?'Boss pokonany!':'Boss was pokonał.')+' Raport czeka w Poczcie.':result.success?'Wyprawa udana!':'Wyprawa nieudana.',hqErrors);},
 hqLevelUp:expectedLevel=>{if(!busy)void guildAction(c=>api.changeGuildHq(c,{action:'level_up',expectedLevel}),'Poziom gildii wzrósł!',hqErrors);},
 teleportReady:on=>{if(!busy)void guildAction(c=>api.changeGuildTeleport(c,{action:'ready',on}),on?'Tryb gotowości włączony.':'Tryb gotowości wyłączony.');},
 teleportSend:(planetId,characterIds)=>busy?false:guildAction(c=>api.changeGuildTeleport(c,{action:'send',planetId,characterIds}),'Wysłano członków na planetę.',teleportErrors),
 attackPlanet:planetId=>{
  if(busy)return;
  void guildAction(async c=>{
   try{return await api.changeGuildTeleport(c,{action:'attack',planetId});}
   catch(e){if(e.message==='attack_cooldown'){showAttackWait(e.retryAfterSeconds??60);return undefined;}throw e;}
  },attackText,attackErrors);
 },
 teleportRecall:()=>{if(!busy)void guildAction(c=>api.changeGuildTeleport(c,{action:'recall'}),'Wojownicy wracają na swoje miejsca.',teleportErrors);},
 cancelInvite:characterId=>{if(!busy)void guildAction(c=>api.changeGuildInvite(c,'cancel',characterId),'Anulowano zaproszenie.',{invite_missing:'To zaproszenie już nie istnieje.',guild_forbidden:'Brak uprawnienia do anulowania zaproszeń.'});},
 uploadArt:async(kind,file)=>{
  if(busy)return;
  const spec=guildArtSpecs[kind];
  if(!file){showGuildMessage('Wybierz plik PNG.',true);return;}
  if(file.type!=='image/png'||file.size>3*1024*1024){showGuildMessage(guildArtErrors.invalid_guild_art,true);return;}
  try{const size=await imageSize(file);if(size.width!==spec.width||size.height!==spec.height){showGuildMessage(spec.label+': wymagany rozmiar '+spec.width+' × '+spec.height+' px, a plik ma '+size.width+' × '+size.height+'.',true);return;}}catch{showGuildMessage(guildArtErrors.invalid_guild_art,true);return;}
  const base64=await fileToBase64(file);
  void guildAction(c=>api.setGuildArt(c,kind,base64),spec.label+': zapisano.',guildArtErrors);
 },
 removeArt:kind=>{if(!busy)void guildAction(c=>api.removeGuildArt(c,kind),guildArtSpecs[kind].label+': usunięto.',guildArtErrors);},
 ask:question=>!busy&&confirmClick(question),
 declareWar:tag=>{if(!tag||busy)return;void guildAction(c=>api.declareWar(c,tag),'Wypowiedziano wojnę gildii '+tag.toUpperCase()+'.',{guild_not_found:'Nie ma gildii o takim skrócie.',war_self:'Nie możesz wypowiedzieć wojny własnej gildii.',war_exists:'Wojna z tą gildią już trwa.',war_limit:'Osiągnięto limit jednoczesnych wojen (ulepsz Kwaterę wojenną).',guild_forbidden:'Brak uprawnienia do wypowiadania wojen.',invalid_request:'Podaj skrót gildii (1–5 liter lub cyfr).'});},
 member:(action,targetId,permissions)=>void guildAction(c=>api.changeGuildMember(c,action,targetId,permissions),{permissions:'Zapisano uprawnienia członka.',kick:'Usunięto członka.',promote:'Przekazano przywództwo.'}[action]),
 invite:name=>{if(name)void guildAction(c=>api.changeGuildInvite(c,'invite',name),'Zaproszenie wysłane do '+name+'.',{invalid_request:'Wybierz inną postać.',guild_forbidden:'Brak uprawnienia do rekrutacji.'});},
 saveText:(field,value)=>{const what=field==='description'?' publiczny opis gildii.':' ogłoszenie gildii.';void guildAction(c=>api.saveGuildText(c,field,value),(value.trim()?'Zapisano':'Wyczyszczono')+what);},
 answerRequest:(action,characterId)=>{if(!busy)void guildAction(c=>api.changeGuildInvite(c,action,characterId),action==='approve'?'Przyjęto do gildii.':'Odrzucono prośbę.',{already_member:'Ta postać dołączyła już do gildii.',guild_forbidden:'Brak uprawnienia do rekrutacji.'});},
 buyPlanet:(planet,cost)=>{
  if(!guildData?.economy.canUpgrade){showGuildMessage('Brak możliwości zakupu planety.',true);return;}
  if(!busy&&confirmClick('Kupić planetę za '+cost+' Zeni z depozytu?'))void guildAction(c=>api.changeGuildEconomy(c,{action:'buy_planet',planet,expectedCost:cost}),'Zakupiono planetę '+planetNames[planet]+'.',{insufficient_funds:'Potrzeba '+cost+' Zeni w depozycie.',guild_forbidden:'Brak możliwości zakupu planety.'});
 },
 upgrade:(building,name,level,cost)=>{if(!busy&&confirmClick('Ulepszyć '+name+' za '+cost+' Zeni z depozytu?'))void guildAction(c=>api.changeGuildEconomy(c,{action:'upgrade_building',building,expectedLevel:level,expectedCost:cost}),name+' · poziom '+(level+1),{insufficient_funds:'Potrzeba '+cost+' Zeni w depozycie.',guild_forbidden:'Brak możliwości ulepszenia.'});},
 deposit:(currency,amount)=>{
  if(busy)return;
  if(!/^[1-9][0-9]{0,998}$/.test(amount)){showGuildMessage('Podaj dodatnią, całkowitą kwotę.',true);return;}
  const action='deposit_'+currency,key=id()+':'+action+':'+amount;
  if(pendingGuildDeposit?.key!==key)pendingGuildDeposit={key,operationId:crypto.randomUUID()};
  const operationId=pendingGuildDeposit.operationId;
  if(confirmClick('Przekazać '+amount+' '+{zeni:'Zeni',exp:'EXP',dragon_coin:'Smoczych Monet'}[currency]+' do gildii?'))void guildAction(async c=>{const result=await api.changeGuildEconomy(c,{action,amount,operationId});pendingGuildDeposit=null;return result;},
   result=>currency==='exp'?'Przekazano '+(result.credited??amount)+' EXP do depozytu.':'Wpłacono '+amount+(currency==='zeni'?' Zeni.':' Smoczych Monet.'),
   {insufficient_funds:currency==='zeni'?'Za mało Zeni na postaci.':'Za mało Smoczych Monet na postaci.',wallet_overflow:currency==='exp'?'Przekroczono limit depozytu EXP.':'Przekroczono limit salda.',guild_forbidden:'Zmieniło się członkostwo gildii.'});
 },
 groupMail:(subject,body)=>{
  if(busy||!subject||!body.trim()||!confirmClick('Wysłać wiadomość do pozostałych członków gildii?'))return;
  const key=JSON.stringify([id(),subject,body]);
  if(pendingGuildGroup?.key!==key)pendingGuildGroup={key,operationId:crypto.randomUUID()};
  const operationId=pendingGuildGroup.operationId;
  void guildAction(async c=>{const result=await api.sendGuildGroupMail(c,subject,body,operationId);pendingGuildGroup=null;return result;},result=>'Wysłano do '+result.recipientCount+' członków.');
 }
};
$('dbiGuildLeave').onclick=()=>{
 if(busy||!guildData?.guild)return;
 closeGuildLeave();showGuildMessage('');
 // Okno zamyka się przed wysłaniem, żeby nie zasłaniało komunikatu o wyniku.
 document.querySelector('section.dbi-guild').append(leaveDialog(guildData.guild.leaderId===id(),async()=>{
  closeGuildLeave();
  if(await guildAction(c=>api.changeGuildMember(c,'leave'),'Opuszczono gildię.')){guildTab='home';renderGuild();}
 },closeGuildLeave));
 $('dbiGuildLeaveNo').focus();
};
$('guildCreate').onsubmit=async event=>{
 event.preventDefault();if(busy||currentPage!=='guild'||$('guildCreate').hidden)return;
 const name=$('guildName').value.trim(),tag=$('guildTag').value.trim(),currency=$('guildCurrency').value,cost=Number($('guildCurrency').selectedOptions[0].dataset.cost);
 if(await guildAction(c=>api.createGuild(c,name,tag,currency,cost),'Gildia została utworzona.')){$('guildCreate').reset();guildTab='home';renderGuild();}
};
// Heartbeat odświeża samą listę członków; pełne pobranie tylko, gdy zmienił się skład lub uprawnienia albo lista nie przyszła.
async function refreshGuildMembers(){
 const character=id(),request=guildRequest;
 if(!guildData?.guild)return refreshGuild();
 let members;
 try{({members}=await api.guildMembers(character));}catch{return refreshGuild();}
 if(request!==guildRequest||character!==id()||currentPage!=='guild'||guildTab!=='members'||busy||!guildData?.guild)return;
 if(guildRoster(members)!==guildRoster(guildData.members))return refreshGuild();
 if(JSON.stringify(members)===JSON.stringify(guildData.members)||guildDirty||document.querySelector('.guild-member-dialog[open]'))return;
 guildData.members=members;renderGuild();
}
// Status „Aktywny” na liście członków: sygnał co 30 s, gdy gra jest otwarta i widoczna (nie przedłuża sesji).
async function guildHeartbeat(){
 const character=id();if(!character||document.hidden||!api.authenticated()||api.expired())return;
 try{await api.guildPresence(character);}catch{return;}
 if(currentPage==='guild'&&guildTab==='members')await refreshGuildMembers();
}
setInterval(()=>void guildHeartbeat(),30000);
let mailRequest=0,mailSelected=null,mailPage=1,mailKind='message',mailIsGm=false,mailMessages=[],mailConfirm='';
const mailKindNames={message:'Wiadomości',report:'Raporty',system:'Wiadomości Systemowe',support:'Support'};
function clearMailView(){
 mailShown=false;mailRequest++;mailSelected=null;mailMessages=[];mailConfirm='';$('mailPrev').hidden=true;$('mailNext').hidden=true;$('mailPage').textContent='';$('mailRows').replaceChildren();$('mailWindow').hidden=true;$('mailDetail').hidden=true;$('mailReply').hidden=true;$('mailThread').replaceChildren();$('mailReplyText').value='';$('mailReplyStatus').textContent='';$('mailClaim').hidden=true;$('mailClaimAll').hidden=true;$('mailInvite').hidden=true;$('mailStatus').textContent='';$('mailAll').checked=false;for(const key of ['Subject','Sender','Body','Attachment'])$('mail'+key).textContent='';
}
// Zaproszenie do przyjaciół z Raportów: odpowiedź usuwa wiadomość.
async function inviteAnswer(action,m){
 const character=id();if(busy||currentPage!=='mail')return;
 try{await api.changeFriend(character,action,m.action.fromId);}
 catch(e){$('mailStatus').textContent=friendErrors[e.message]??'Nie udało się: '+e.message;}
 if(id()===character&&currentPage==='mail')await refreshMail(null,mailPage);
}
let mailOpened=null;
// Rozmowa pod polem odpowiedzi: wiadomości odebrane i wysłane w tym wątku, najnowsze na górze.
async function loadMailThread(character,m){
 try{
  const {messages}=await api.mailThread(character,m.id);
  if(mailSelected!==m.id||character!==id())return;
  $('mailThread').replaceChildren(...messages.map(x=>{
   const item=document.createElement('div'),head=document.createElement('div'),who=document.createElement('strong'),when=document.createElement('small'),text=document.createElement('p');
   item.className='mail-thread-item'+(x.own?' own':'');who.textContent=x.own?'Ty':x.sender_label;when.textContent=new Date(x.created_at).toLocaleString('pl-PL');text.textContent=x.body;
   head.append(who,when);item.append(head,text);return item;
  }));
 }catch{}
}
function closeMailWindow(){
 mailSelected=null;mailOpened=null;$('mailWindow').hidden=true;$('mailDetail').hidden=true;
 for(const button of $('mailRows').querySelectorAll('button[data-message-id]'))button.setAttribute('aria-pressed','false');
}
$('mailClose').onclick=closeMailWindow;
$('mailReplyText').oninput=()=>{$('mailReplyCount').textContent=$('mailReplyText').value.length+' / 2000';};
$('mailReplySend').onclick=async()=>{
 const m=mailOpened,text=$('mailReplyText').value.trim(),character=id();
 if(!m||!text||busy)return;
 $('mailReplySend').disabled=true;
 try{
  await api.sendMailTo(character,{recipientId:m.sender_id},('Re: '+m.subject.replace(/^(Re: )+/,'')).slice(0,100),text);
  $('mailReplyText').value='';$('mailReplyCount').textContent='0 / 2000';$('mailReplyStatus').textContent='Wysłano.';
  await loadMailThread(character,m);
 }catch(error){$('mailReplyStatus').textContent={chat_muted:'Masz wyciszone konto.',rate_limited:'Za dużo wiadomości naraz. Spróbuj za minutę.',not_found:'Nie ma takiej postaci.',mail_blocked:'Do tej postaci nie piszesz prywatnie. Użyj zakładki Support.',invalid_request:'Wpisz treść odpowiedzi.'}[error.message]??'Nie udało się wysłać: '+error.message;}
 finally{$('mailReplySend').disabled=false;}
};
async function deleteMails(ids){
 const character=id();if(!ids.length||busy||currentPage!=='mail')return;
 const lost=mailMessages.filter(m=>ids.includes(m.id)&&m.attachment&&!m.claimed_at).length;
 if(lost&&mailConfirm!==ids.join()){mailConfirm=ids.join();$('mailStatus').textContent='Wśród tych wiadomości są przedmioty, których nie odebrałeś (razem '+lost+'). Skasowanie je zniszczy (przesyłki bez terminu zostaną). Kliknij Kasuj jeszcze raz, aby potwierdzić.';return;}
 let deleted=null;await run(async()=>{({deleted}=await api.deleteMail(character,ids));},true);
 if(deleted===null||id()!==character||currentPage!=='mail')return;
 await refreshMail(null,mailPage);
 if(deleted<ids.length)$('mailStatus').textContent='Nie skasowano wiadomości: '+(ids.length-deleted)+'. Przesyłka bez terminu znika dopiero po odebraniu przedmiotu.';
}
function setMailKind(kind){
 mailKind=kind;mailPage=1;$('mailTitle').textContent=mailKindNames[kind];
 for(const b of $('mailTabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.mailKind===kind));
}
async function refreshMail(selected=null,page=mailPage){
 const character=id();if(!character||busy||currentPage!=='mail')return;
 const kind=mailKind,supportInfo=kind==='support'&&!mailIsGm;
 $('mailSupportInfo').hidden=!supportInfo;$('mailList').hidden=supportInfo;
 if(supportInfo){clearMailView();return;}
 if(!mailShown){clearMailView();$('mailStatus').textContent='Pobieranie poczty…';}
 let request=++mailRequest;
 const current=()=>request===mailRequest&&character===id()&&currentPage==='mail'&&api.authenticated()&&kind===mailKind;
 try{
  const {messages,total,unread,pageSize,unreadKinds,isGm,claimable}=await api.inbox(character,page,kind);if(!current())return;
  mailIsGm=!!isGm;
  for(const b of $('mailTabs').querySelectorAll('.mail-badge')){const n=unreadKinds?.[b.parentNode.dataset.mailKind]??0;b.hidden=!n;b.textContent=String(n);}
  const pages=Math.max(1,Math.ceil(Number(total)/pageSize));if(page>pages){await refreshMail(null,pages);return;}clearMailView();request=mailRequest;mailPage=page;mailMessages=messages;$('mailClaimAll').hidden=!claimable;$('mailPage').textContent=page+' / '+pages;$('mailPrev').hidden=page<=1;$('mailNext').hidden=page>=pages;
  $('mailStatus').textContent=Number(total)>0?'Razem: '+total+' · Nieprzeczytane: '+unread:'Brak wiadomości.';
  const openMailBattle=async(characterId,m)=>{
   let data=null,failure='';
   await run(async()=>{try{data=await api.mailBattle(characterId,m.id);}catch(error){if(error.status===401)throw error;failure=error.message;}},true);
   if(characterId!==id())return;
   if(!data){$('mailStatus').textContent=failure==='not_found'?'Zapis tej walki nie jest już dostępny.':'Nie udało się wczytać walki: '+failure;return;}
   openDuelReplay(data.battle,{name:data.defender.name,avatar:data.defender.avatar,isPlayer:data.enemyIsPlayer},{name:data.attacker.name,avatar:data.attacker.avatar});
  };
  const open=m=>{
   if(!current())return;mailSelected=m.id;$('mailWindow').hidden=false;$('mailDetail').hidden=false;
   for(const button of $('mailRows').querySelectorAll('button[data-message-id]'))button.setAttribute('aria-pressed',String(button.dataset.messageId===m.id));
   $('mailSubject').textContent=m.subject;$('mailSender').textContent='Od: '+m.sender_label+' · '+new Date(m.created_at).toLocaleString('pl-PL');$('mailBody').textContent=m.body;
   // Wiadomość od gracza otwiera rozmowę z polem odpowiedzi; systemowe, raporty i Support tylko się czyta.
   const replyable=m.kind==='message'&&!!m.sender_id&&kind!=='support';
   $('mailReply').hidden=!replyable;$('mailBody').hidden=replyable;$('mailThread').replaceChildren();$('mailReplyText').value='';$('mailReplyCount').textContent='0 / 2000';$('mailReplyStatus').textContent='';
   mailOpened=m;if(replyable)void loadMailThread(character,m);
   const a=m.attachment;$('mailAttachment').textContent=a?'Załącznik: '+(a.name??a.definitionId)+(a.upgradeLevel?' +'+a.upgradeLevel:'')+' × '+a.quantity+' ('+(quality[a.qualityId]??a.qualityId)+')'+(m.claimed_at?' · Odebrano':''):'';
   $('mailClaim').hidden=!a||!!m.claimed_at;
   const invite=m.action?.type==='friend_invite';$('mailInvite').hidden=!invite;
   $('mailAccept').onclick=()=>void inviteAnswer('accept',m);$('mailDecline').onclick=()=>void inviteAnswer('cancel',m);
  };
  for(const m of messages){
   const row=document.createElement('li'),box=document.createElement('input'),b=document.createElement('button'),from=document.createElement('span'),subject=document.createElement('span'),date=document.createElement('small'),del=document.createElement('button');
   row.className='mail-row';box.type='checkbox';box.value=m.id;box.setAttribute('aria-label','Zaznacz wiadomość');
   box.onchange=()=>{$('mailAll').checked=[...$('mailRows').querySelectorAll('input')].every(x=>x.checked);};
   b.type='button';b.dataset.messageId=m.id;b.classList.toggle('is-new',!m.read_at);b.setAttribute('aria-pressed',String(m.id===selected));
   from.textContent=m.sender_label;subject.textContent=m.subject;
   // Raport z walki: przed tytułem (Obrona) albo (Atak), zielone przy wygranej, czerwone przy porażce, żółte przy remisie.
   if(m.action?.type==='battle'&&m.action.role){const tag=document.createElement('span');tag.className='mail-battle-tag '+m.action.result;tag.textContent=m.action.role==='defense'?'(Obrona) ':'(Atak) ';subject.prepend(tag);}date.textContent=new Date(m.created_at).toLocaleDateString('pl-PL');b.append(from,subject,date);
   del.type='button';del.className='mail-del';del.textContent='Kasuj';del.onclick=()=>void deleteMails([m.id]);
   row.append(box,b,del);
   b.onclick=async()=>{if(!current()||busy)return;
    // Raport z walki odtwarza pojedynek zamiast otwierać wiadomość.
    if(m.action?.type==='battle'){await openMailBattle(character,m);}
    // Raport o zaproszeniu do gildii prowadzi do zakładki Gildia, gdzie jest przyjęcie i odrzucenie.
    else if(m.action?.type==='guild_invite'){document.querySelector('button[data-page=guild]')?.click();}
    else open(m);
    if(!m.read_at){let saved=false;await run(async()=>{await api.markMailRead(character,m.id);saved=true;},true);if(saved&&current())await refreshMail(m.id);}};
   $('mailRows').append(row);if(m.id===selected&&!['battle','guild_invite'].includes(m.action?.type))open(m);
  }
  mailShown=true;
 }catch(e){if(current()){clearMailView();$('mailStatus').textContent='Błąd pobierania poczty: '+e.message;}}
}
for(const b of $('mailTabs').querySelectorAll('button'))b.onclick=()=>{if(busy||b.dataset.mailKind===mailKind)return;setMailKind(b.dataset.mailKind);clearMailView();void refreshMail(null,1);};
$('mailAll').onchange=()=>{for(const x of $('mailRows').querySelectorAll('input'))x.checked=$('mailAll').checked;};
$('mailDeleteSelected').onclick=()=>void deleteMails([...$('mailRows').querySelectorAll('input:checked')].map(x=>x.value));
$('mailCompose').onclick=()=>openMessageDialog(mailKind==='support'&&!mailIsGm?{support:true}:null);
$('mailSupportWrite').onclick=()=>openMessageDialog({support:true});
$('mailRefresh').onclick=()=>void refreshMail(mailSelected);
$('mailPrev').onclick=()=>{if(mailPage>1)void refreshMail(null,mailPage-1);};
$('mailNext').onclick=()=>void refreshMail(null,mailPage+1);
$('mailClaim').onclick=async()=>{if(busy||currentPage!=='mail'||!mailSelected||$('mailClaim').hidden)return;const character=id(),message=mailSelected;let saved=false;await run(async()=>{await api.claimMail(character,message);saved=true;},true);if(saved&&id()===character&&currentPage==='mail'){await refreshMail(message);await syncView();}};
// Odbiera załączniki ze wszystkich zakładek naraz; czego nie zmieści plecak, zostaje na poczcie.
$('mailClaimAll').onclick=async()=>{
 if(busy||currentPage!=='mail')return;
 const character=id();let result=null,failure='';
 await run(async()=>{try{result=await api.claimAllMail(character);}catch(error){if(error.status===401)throw error;failure=error.message;}},true);
 if(id()!==character||currentPage!=='mail')return;
 await refreshMail(mailSelected);
 $('mailStatus').textContent=result?'Odebrane przesyłki: '+result.claimed+'. Zostało na poczcie: '+result.left+(result.left?' (nie zmieściły się w plecaku albo nie dało się ich odebrać).':'.'):'Nie udało się odebrać: '+failure;
 if(result?.claimed)await syncView();
};
const mailButton=document.createElement('button');mailButton.type='button';mailButton.dataset.page='mail';mailButton.textContent='POCZTA';mailButton.onclick=()=>{showPage('mail','POCZTA');if(currentPage==='mail'){setMailKind('message');void refreshMail(null,1);}};$('nav').append(mailButton);
// Kreator zawartości działa poza grą (/creator, własne logowanie); w grze jest tylko odnośnik dla admina.
let gmMailAllowed=false,gmCreatorAllowed=false;
function hideGmCreator(){$('gmStudioLink').hidden=true;$('gmEditorLinks').hidden=true;}
const gmMailButton=document.createElement('button');gmMailButton.type='button';gmMailButton.dataset.page='gm-mail';gmMailButton.textContent='GM';gmMailButton.hidden=true;gmMailButton.onclick=()=>{if(gmMailAllowed&&api.authenticated()){showPage('gm-mail','GM');if(currentPage==='gm-mail')void run(loadGmDestinations);}};$('nav').append(gmMailButton);
let gmMailItems=[];
function resetGmMailChoices(){
 $('gmMailUpgrade').value='0';$('gmMailUpgrade').disabled=true;
 clearGmStats();gmMailItems=[];$('gmMailRecipient').replaceChildren(new Option('Wybierz postać',''));$('gmMailItem').replaceChildren(new Option('Bez załącznika',''));$('gmMailQuality').replaceChildren(new Option('Wybierz jakość',''));
}
$('gmMailItem').onchange=()=>{
 const item=gmMailItems.find(x=>x.id===$('gmMailItem').value);
 $('gmMailUpgrade').value='0';
 $('gmMailUpgrade').disabled=!item?.canSetUpgrade;
 $('gmMailQuality').replaceChildren(new Option('Wybierz jakość',''),...(item?.qualities??[]).map(q=>new Option(gmQualityLabels[q]??q,q)));
 if(item?.qualities?.length===1)$('gmMailQuality').value=item.qualities[0];
};
for(const [kind,queryId,buttonId] of [['characters','gmMailCharacterQuery','gmMailCharacterSearch'],['items','gmMailItemQuery','gmMailItemSearch']]){
 $(buttonId).onclick=async()=>{
  if(busy||!gmMailAllowed||currentPage!=='gm-mail')return;
  const query=$(queryId).value.trim();if(query.length<2){$('gmMailStatus').textContent='Wpisz przynajmniej 2 znaki.';return;}
  await run(async()=>{const {results}=await api.searchGmMail(kind,query);
   if(kind==='characters'){clearGmStats();$('gmMailRecipient').replaceChildren(new Option('Wybierz postać',''),...results.map(x=>new Option(x.name+' · LV '+x.level,x.id)));}
   else{gmMailItems=results;$('gmMailItem').replaceChildren(new Option('Bez załącznika',''),...results.map(x=>new Option(x.name+' ('+x.id+')',x.id)));$('gmMailItem').onchange();}
   $('gmMailStatus').textContent='Wyniki: '+results.length;
  });
 };
}
const pendingGmOperations=new Map();
function gmOperation(action,payload){
 const key=action+':'+JSON.stringify(payload);
 if(!pendingGmOperations.has(key))pendingGmOperations.set(key,crypto.randomUUID());
 return {key,input:{...payload,operationId:pendingGmOperations.get(key)}};
}
$('gmGrantItem').onclick=async()=>{
 if(busy||!gmMailAllowed||!api.authenticated()||currentPage!=='gm-mail')return;
 const recipientId=$('gmMailRecipient').value,definitionId=$('gmMailItem').value,qualityId=$('gmMailQuality').value,quantity=Number($('gmMailQuantity').value);
 if(!recipientId||!definitionId||!qualityId||!Number.isSafeInteger(quantity)||quantity<1||quantity>4000){$('gmMailStatus').textContent='Wybierz odbiorcę, przedmiot, jakość i prawidłową ilość.';return;}
 const upgradeLevel=$('gmMailUpgrade').valueAsNumber;
 if(!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10){$('gmMailStatus').textContent='Wpisz poprawny poziom ulepszenia.';return;}
 const recipient=$('gmMailRecipient').selectedOptions[0].textContent,item=$('gmMailItem').selectedOptions[0].textContent;
 if(!confirmClick('Dodać '+quantity+' × '+item+' ('+qualityId+') do ekwipunku '+recipient+'?'))return;
 await run(async()=>{const op=gmOperation('grant',{recipientId,definitionId,qualityId,quantity,upgradeLevel});await api.grantGmItem(op.input);pendingGmOperations.delete(op.key);$('gmMailStatus').textContent='Przedmioty dodane do ekwipunku.';if(recipientId===id())await refresh();});
};
let gmStatsSnapshot=null;
function clearGmStats(){
 $('gmCharacterStatus').textContent='';$('gmProgressForm').reset();$('gmWalletForm').reset();clearGmInventory();gmStatsSnapshot=null;$('gmHistoryRows').replaceChildren();$('gmStatCurrent').replaceChildren();$('gmStatValue').value='';
}
$('gmMailRecipient').addEventListener('change',clearGmStats);
$('gmStatKey').onchange=()=>{$('gmStatValue').value=gmStatsSnapshot?.stats?.[$('gmStatKey').value]??'';};
$('gmWalletCurrency').onchange=()=>{$('gmWalletBalance').value=gmStatsSnapshot?.wallets?.[$('gmWalletCurrency').value]??'';};
async function loadGmStats(){
 const characterId=$('gmMailRecipient').value;
 if(!characterId){clearGmStats();$('gmStatStatus').textContent='Wybierz postać.';return;}
 const data=await api.getGmStats(characterId);
 if(!api.authenticated()||characterId!==$('gmMailRecipient').value)return;
 gmStatsSnapshot=data;
 $('gmProgressLevel').value=data.character.level;
 $('gmProgressExperience').value=data.character.experience;
 $('gmWalletCurrency').onchange();
 $('gmStatCurrent').replaceChildren(...Array.from($('gmStatKey').options,o=>{const p=document.createElement('p');p.textContent=o.textContent+': '+(data.stats[o.value]??'—');return p;}));
 $('gmStatKey').onchange();
}
$('gmStatLoad').onclick=()=>{if(!busy&&gmMailAllowed&&currentPage==='gm-mail')void run(loadGmStats);};
$('gmHistoryLoad').onclick=()=>{
 if(busy||!gmMailAllowed||currentPage!=='gm-mail')return;
 const characterId=$('gmMailRecipient').value;
 if(!characterId){$('gmHistoryRows').textContent='Wybierz postać.';return;}
 void run(async()=>{const {history}=await api.getGmHistory(characterId);
  if(!api.authenticated()||characterId!==$('gmMailRecipient').value)return;
  const labels={'character.stat.set':'Zmiana statystyki','character.inventory.grant':'Przyznanie przedmiotów','character.inventory.edit':'Edycja przedmiotu','character.mail.send':'Wysłanie poczty','character.levels.grant':'Dodanie poziomów','character.progress.set':'Zmiana postępu','character.wallet.set':'Zmiana salda','character.world.teleport':'Teleportacja'};
  $('gmHistoryRows').replaceChildren(...history.map(entry=>{const article=document.createElement('article'),header=document.createElement('p'),detail=document.createElement('p');header.textContent=new Date(entry.created_at).toLocaleString('pl-PL')+' · '+entry.actor+' · '+(labels[entry.action]??entry.action);const d=entry.details??{};detail.textContent=entry.action==='character.stat.set'?d.stat+': '+displayNumber(d.old)+' → '+displayNumber(d.value??'wartość standardowa'):entry.action==='character.inventory.grant'?d.definitionId+(d.upgradeLevel?' +'+d.upgradeLevel:'')+' · '+d.qualityId+' × '+d.quantity:entry.action==='character.inventory.edit'?d.definitionId+' · '+d.old.qualityId+' +'+d.old.upgradeLevel+' → '+d.value.qualityId+' +'+d.value.upgradeLevel:entry.action==='character.levels.grant'?d.previousLevel+' → '+d.level:entry.action==='character.progress.set'?'Poz. '+d.previousLevel+' → '+d.level+' · EXP '+d.previousExperience+' → '+d.experience:entry.action==='character.wallet.set'?(labels[d.currencyId]??d.currencyId)+': '+d.previousBalance+' → '+d.balance:entry.action==='character.world.teleport'?d.previousMapId+' → '+d.name:d.subject+(d.attachment?' · '+d.attachment.definitionId+(d.attachment.upgradeLevel?' +'+d.attachment.upgradeLevel:'')+' × '+d.attachment.quantity:'');article.append(header,detail);return article;}));
  if(!history.length)$('gmHistoryRows').textContent='Brak operacji administracyjnych.';
 });
};
let gmInventorySnapshot=null;
const gmQualityLabels={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',mythic:'Mityczny',dormant:'Uśpiony'};
function clearGmInventory(){
 gmInventorySnapshot=null;$('gmInventoryItem').replaceChildren(new Option('Wybierz przedmiot',''));$('gmInventoryQuality').replaceChildren();$('gmInventoryUpgrade').value='';$('gmInventoryDetails').textContent='';$('gmInventoryStatus').textContent='';
}
function selectedGmInventoryItem(){return gmInventorySnapshot?.items.find(i=>i.id===$('gmInventoryItem').value);}
$('gmInventoryItem').onchange=()=>{
 const item=selectedGmInventoryItem();
 $('gmInventoryQuality').replaceChildren(...(item?.qualities??[]).map(q=>new Option(gmQualityLabels[q]??q,q)));
 $('gmInventoryQuality').value=item?.quality_id??'';
 $('gmInventoryUpgrade').value=item?.upgrade_level??'';$('gmInventoryUpgrade').readOnly=!item?.canEditUpgrade;
 $('gmInventoryDetails').textContent=item?item.name+' · '+(item.equipment_slot??(item.bag_slot===null?'Energie KI':'Pole '+(item.bag_slot+1)))+' · Ilość: '+item.quantity:'';
};
async function loadGmInventory(selected=''){
 const characterId=$('gmMailRecipient').value;
 clearGmInventory();
 if(!characterId){$('gmInventoryStatus').textContent='Wybierz postać.';return;}
 const data=await api.getGmInventory(characterId);
 if(!api.authenticated()||characterId!==$('gmMailRecipient').value)return;
 gmInventorySnapshot=data;
 $('gmInventoryItem').replaceChildren(new Option('Wybierz przedmiot',''),...data.items.map(i=>new Option(i.name+' +'+i.upgrade_level+' · '+(gmQualityLabels[i.quality_id]??i.quality_id)+' · '+(i.equipment_slot??('Pole '+(i.bag_slot+1))),i.id)));
 $('gmInventoryItem').value=data.items.some(i=>i.id===selected)?selected:'';
 $('gmInventoryItem').onchange();$('gmInventoryStatus').textContent='Przedmioty: '+data.items.length;
}
$('gmInventoryLoad').onclick=()=>{if(!busy&&gmMailAllowed&&currentPage==='gm-mail')void run(()=>loadGmInventory());};
$('gmInventoryForm').onsubmit=e=>{
 e.preventDefault();if(busy||!gmMailAllowed||currentPage!=='gm-mail'||!api.authenticated())return;
 const characterId=$('gmMailRecipient').value,item=selectedGmInventoryItem(),qualityId=$('gmInventoryQuality').value,upgradeLevel=Number($('gmInventoryUpgrade').value);
 if(!item||gmInventorySnapshot.character.id!==characterId||!item.qualities.includes(qualityId)||!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10||(!item.canEditUpgrade&&upgradeLevel!==item.upgrade_level)){$('gmInventoryStatus').textContent='Wybierz poprawne parametry przedmiotu.';return;}
 if(!confirmClick('Zmienić '+item.name+' na +'+upgradeLevel+' / '+(gmQualityLabels[qualityId]??qualityId)+'?'))return;
 void run(async()=>{const op=gmOperation('inventory.edit',{characterId,itemId:item.id,qualityId,upgradeLevel,expectedQualityId:item.quality_id,expectedUpgradeLevel:item.upgrade_level});await api.editGmInventory(op.input);pendingGmOperations.delete(op.key);await loadGmInventory(item.id);$('gmInventoryStatus').textContent='Zapisano zmiany.';if(characterId===id())await refresh();});
};
async function submitGmStat(reset=false){
 if(busy||!gmMailAllowed||!api.authenticated()||currentPage!=='gm-mail')return;
 const characterId=$('gmMailRecipient').value,stat=$('gmStatKey').value,raw=$('gmStatValue').value;
 const value=reset?null:Number(raw);
 if(!characterId||(reset?!['gmMaxHp','gmMaxKi'].includes(stat):!raw||!Number.isSafeInteger(value)||value<0)){$('gmStatStatus').textContent='Wybierz postać i poprawną wartość statystyki.';return;}
 if(!confirmClick('Zmienić '+$('gmStatKey').selectedOptions[0].textContent+' postaci '+$('gmMailRecipient').selectedOptions[0].textContent+' na '+(reset?'wartość wynikającą z zasad gry':value)+'?'))return;
 await run(async()=>{const op=gmOperation('stat.set',{characterId,stat,value});await api.setGmStat(op.input);pendingGmOperations.delete(op.key);$('gmStatStatus').textContent='Zapisano zmianę statystyki.';if(characterId===id())await refresh();await loadGmStats();});
}
$('gmStatForm').onsubmit=e=>{e.preventDefault();void submitGmStat();};
$('gmStatReset').onclick=()=>void submitGmStat(true);
async function loadGmDestinations(){
 options('gmDestination',[['','Wybierz lokację']]);
 hideGmCreator();
 const [{maps},runtime]=await Promise.all([api.gmDestinations(),api.runtime()]);
 $('gmStudioLink').hidden=$('gmEditorLinks').hidden=!(gmCreatorAllowed&&runtime.modules.contentStudio==='enabled');
 options('gmDestination',[['',maps.length?'Wybierz lokację':'Brak zatwierdzonych lokacji'],...maps.map(map=>[map.id,map.name])]);
}
$('gmLevelsForm').onsubmit=event=>{
 event.preventDefault();
 if(busy||!gmMailAllowed||currentPage!=='gm-mail')return;
 const characterId=$('gmMailRecipient').value,count=$('gmLevelCount').valueAsNumber;
 if(!characterId){$('gmCharacterStatus').textContent='Wybierz postać.';return;}
 if(!Number.isSafeInteger(count)||count<1)return;
 if(!confirmClick('Dodać poziomy postaci '+$('gmMailRecipient').selectedOptions[0].textContent+'?'))return;
 void run(async()=>{
  const op=gmOperation('levels',{characterId,count});
  const result=await api.grantGmLevels(op.input);
  pendingGmOperations.delete(op.key);
  if(characterId===id())await refresh();
  $('gmCharacterStatus').textContent='Dodano poziomy: '+result.levelsGranted+' · Poziom postaci: '+result.level;
 });
};
for(const [form,action,read,save,description] of [
 ['gmProgressForm','progress',()=>({level:$('gmProgressLevel').valueAsNumber,experience:$('gmProgressExperience').value}),api.setGmProgress,'poziom i EXP'],
 ['gmWalletForm','wallet',()=>({currencyId:$('gmWalletCurrency').value,balance:$('gmWalletBalance').value}),api.setGmBalance,'saldo']
]){
 $(form).onsubmit=event=>{
  event.preventDefault();
  if(busy||!gmMailAllowed||currentPage!=='gm-mail')return;
  const characterId=$('gmMailRecipient').value;
  if(!characterId){$('gmCharacterStatus').textContent='Wybierz postać.';return;}
  if(!confirmClick('Zmienić '+description+' postaci '+$('gmMailRecipient').selectedOptions[0].textContent+'?'))return;
  void run(async()=>{
   const op=gmOperation(action,{characterId,...read()});
   await save(op.input);
   pendingGmOperations.delete(op.key);
   await loadGmStats();
   if(characterId===id())await refresh();
   $('gmCharacterStatus').textContent='Zapisano '+description+'.';
  });
 };
}
$('gmTeleportForm').onsubmit=event=>{
 event.preventDefault();
 if(busy||!gmMailAllowed||currentPage!=='gm-mail')return;
 const characterId=$('gmMailRecipient').value,mapId=$('gmDestination').value;
 if(!characterId||!mapId){$('gmCharacterStatus').textContent='Wybierz postać i lokację.';return;}
 if(!confirmClick('Teleportować postać '+$('gmMailRecipient').selectedOptions[0].textContent+'?'))return;
 void run(async()=>{
  const op=gmOperation('teleport',{characterId,mapId});
  const result=await api.gmTeleport(op.input);
  pendingGmOperations.delete(op.key);
  if(characterId===id())await refresh();
  $('gmCharacterStatus').textContent='Teleportowano do lokacji '+result.name+'.';
 });
};
// Tytuł administracji (Zeno, Bóg Światów, Bóg Zniszczenia) nadaje tylko Twórca; serwer przypisuje też rolę kontu postaci.
$('gmStaffTitleForm').onsubmit=event=>{
 event.preventDefault();
 if(busy||!gmCreatorAllowed||currentPage!=='gm-mail')return;
 const characterId=$('gmMailRecipient').value,title=$('gmStaffTitle').value||null;
 if(!characterId){$('gmCharacterStatus').textContent='Wybierz postać.';return;}
 void run(async()=>{
  const result=await api.gmStaffTitle({characterId,title});
  $('gmCharacterStatus').textContent=title?'Nadano tytuł postaci '+result.name+'.':'Zdjęto tytuł administracji postaci '+result.name+'.';
 });
};
$('gmMailAll').onchange=()=>{$('gmMailRecipient').required=!$('gmMailAll').checked;};
$('gmMailForm').onsubmit=async e=>{
 e.preventDefault();if(busy||!gmMailAllowed||!api.authenticated()||currentPage!=='gm-mail')return;
 const everyone=$('gmMailAll').checked;
 const recipientId=$('gmMailRecipient').value.trim(),subject=$('gmMailSubject').value.trim(),body=$('gmMailBody').value,definitionId=$('gmMailItem').value.trim(),qualityId=$('gmMailQuality').value.trim(),quantity=Number($('gmMailQuantity').value);
 const upgradeLevel=$('gmMailUpgrade').valueAsNumber;
 if(definitionId&&(!Number.isInteger(upgradeLevel)||upgradeLevel<0||upgradeLevel>10)){$('gmMailStatus').textContent='Wpisz poprawny poziom ulepszenia.';return;}
 if((definitionId||qualityId)&&(!definitionId||!qualityId||!Number.isInteger(quantity)||quantity<1||quantity>4000)){$('gmMailStatus').textContent='Uzupełnij poprawnie wszystkie dane załącznika.';return;}

 if(everyone){
  if(!subject||!mustConfirm('Wysłać to ogłoszenie do WSZYSTKICH postaci w grze? Tego nie da się cofnąć.'))return;
  await run(async()=>{const op=gmOperation('broadcast',{subject,body,...(definitionId?{attachment:{definitionId,qualityId,quantity,upgradeLevel}}:{})});const result=await api.broadcastGmMail(op.input);pendingGmOperations.delete(op.key);$('gmMailStatus').textContent='Wysłano do postaci: '+result.recipientCount;$('gmMailForm').reset();$('gmMailRecipient').required=true;resetGmMailChoices();});
  return;
 }
 if(!confirmClick('Wysłać wiadomość GM do postaci '+recipientId+'?'))return;
 await run(async()=>{const op=gmOperation('mail',{recipientId,subject,body,...(definitionId?{attachment:{definitionId,qualityId,quantity,upgradeLevel}}:{})});const result=await api.sendGmMail(op.input);pendingGmOperations.delete(op.key);$('gmMailStatus').textContent='Wysłano wiadomość: '+result.message.id;$('gmMailForm').reset();resetGmMailChoices();});
};
let rankingProfileRequest=0;
// Podgląd profilu z rankingu jak dbiOpenRankProfile w main: nakładka z profilem postaci tylko do odczytu.
let rankingOverlayKey=null;
function closeProfileWindows(){hideGameTip();for(const overlayId of ['dbiGuildCard','dbiMessage'])document.getElementById(overlayId)?.remove();}
function closeRankingProfile(){
 hideGameTip();
 rankingProfileRequest++;hideItemPopups();
 document.getElementById('dbiRankModal')?.remove();
 if(rankingOverlayKey){document.removeEventListener('keydown',rankingOverlayKey);rankingOverlayKey=null;}
}
// Jeden układ dla własnego i cudzego profilu. `own` = profil aktywnej postaci.
function profileLayout(p,{own=false}={}){
 const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
 const button=(text,onclick,cls)=>{const b=el('button',cls,text);b.type='button';b.onclick=onclick;return b;};
 const row=(label,value)=>{const r=el('div','profile-attribute');const v=el('strong');v.append(value);r.append(el('span','',label),v);return r;};
 const layout=el('div','character-profile-layout'),card=cls=>el('section','character-profile-card '+cls);
 const left=card('profile-portrait'),name=el('h2','profile-nick',p.name),frame=el('div','character-portrait-frame'),avatar=el('div','character-avatar-fallback');
 if(own)avatar.id='profileAvatar';showAvatar(avatar,p);frame.append(avatar);
 const facts=el('div','profile-facts');
 const guildTag=p.guild_id?button('['+(p.guild_tag??p.guild_name)+']',()=>void openGuildCard(p.guild_id),'guild-link'):'[Brak]';
 if(p.guild_id)guildTag.title=p.guild_name;
 if(p.guild_id&&p.guild_logo){const logo=document.createElement('img');logo.className='guild-logo-mini';logo.src='/guild-art/'+p.guild_logo+'.png';logo.alt='';guildTag.prepend(logo);}
 facts.append(row('Rasa',p.race_name??p.race_id??'—'),row('Ranga',titleText(p.title,p.titleColor)),row('Gildia',guildTag));
 // Kwadrat z avatarami; nick w dymku, kliknięcie otwiera profil.
 const friends=el('div','profile-friends'),grid2=el('div','profile-friend-grid');
 const face=f=>{const b=button('',()=>void openProfile(f.id),'profile-friend'),box=el('span','character-avatar-fallback');showAvatar(box,f);b.setAttribute('aria-label',f.name+', poziom '+f.level);b.append(box);gameTip(b,f.name,'Poziom '+f.level);return b;};
 for(const f of p.friends??[])grid2.append(face(f));
 friends.append(el('h3','','Przyjaciele'),p.friends?.length?grid2:el('p','','Brak przyjaciół'));
 left.append(name,frame,facts);
 if(!own){
  const actions=el('div','profile-actions'),note=el('p','profile-note');note.setAttribute('role','status');
  // Stan znajomości dochodzi po chwili; do tego czasu przycisk czeka.
  const invite=button('Zaproś do przyjaciół',null);invite.disabled=true;void bindFriendButton(invite,note,p);
  actions.append(button('Wyślij wiadomość',()=>openMessageDialog(p)),invite,button('Zaproś do gildii',async e=>{
   const b=e.currentTarget;b.disabled=true;note.textContent='';
   try{await api.changeGuildInvite(id(),'invite',p.id);note.textContent='Zaproszenie wysłane.';}
   catch(error){note.textContent={guild_forbidden:'Nie masz gildii albo uprawnień do rekrutacji.',already_member:'Ta postać ma już gildię.',invite_exists:'Zaproszenie już czeka na odpowiedź.',guild_full:'Gildia jest pełna.'}[error.message]??'Nie udało się zaprosić: '+error.message;}
   b.disabled=false;
  }),note);
  left.append(actions);
 }
 left.append(friends);
 const details=card('profile-details'),level=el('h2','profile-level'),attrs=el('div','profile-attributes');
 const a=p.attributes??{},keys=[['Siła','strength'],['Szybkość','speed'],['Wytrzymałość','endurance'],['Inteligencja','intelligence'],['KI','ki']];
 const power=p.power??keys.reduce((s,[,k])=>s+(Number(a[k])||0),0);
 for(const [label,value] of [...keys.map(([l,k])=>[l,a[k]??'—']),...(a.divineKi?[['Boska KI',a.divineKi]]:[]),['Moc',power]])attrs.append(row(label,displayNumber(value)));
 // Zdobyte medale (niezdobytych nie widać); dymek podaje stopień i bonus. Grafiki podmienia się w kreatorze.
 if(p.medals?.length){
  const medalGrid=el('div','profile-medals');
  for(const m of p.medals){
   const node=el('span','profile-medal tier-'+m.tier);node.tabIndex=0;node.setAttribute('aria-label',m.name+', '+m.tierName+': '+m.bonus);
   const src=m.image?artSource(m.image):null;if(src){const img=document.createElement('img');img.src=src;img.alt='';node.append(img);}else node.textContent=m.name.slice(0,1);
   if(src&&m.tier>=4)node.style.setProperty('--medal-delay',(-317*medalGrid.childElementCount)+'ms');
   gameTip(node,m.name+' — '+m.tierName,m.bonus);medalGrid.append(node);
  }
  attrs.append(medalGrid);
 }
 const location=row('Lokalizacja',p.location??'—');location.classList.add('profile-location');attrs.append(location);
 if(p.rebirths!==undefined){attrs.append(row('Odrodzenia',String(p.rebirths)));}
 const techniques=el('div','profile-skills'),slotsBox=el('div','profile-skill-slots');
 for(let i=0;i<5;i++){
  const t=p.techniques?.[i],slot=el('div','profile-skill-slot');
  slot.title=t?t.name+' · poziom '+t.level:'Pusty slot techniki';
  if(t)slot.append(techniqueImage(t,{alt:t.name}));
  slotsBox.append(slot);
 }
 level.append(el('span','','Poziom '+p.level));
 techniques.append(el('h3','','Techniki'),slotsBox);details.append(level,attrs,techniques);
 const worn=card('profile-worn'),doll=el('div','eq-doll'),outline=el('div','eq-body-outline','✦'),grid=el('div','eq-slots');
 outline.setAttribute('aria-hidden','true');doll.append(outline,grid);
 if(own)grid.id='profileEquipment';
 const wear=loadout=>{
  hideItemPopups();grid.replaceChildren();
  for(const slot of slots){const item=(p.equipment??[]).find(i=>i.equipment_slot===wornKey(loadout,slot));const cell=wornItemCell(item,slot,item?.definition?.name??equipmentNames[slot]??slot);cell.classList.add('profile-eq-slot');cell.disabled=false;if(own)cell.onclick=()=>showPage('inventory','Ekwipunek');grid.append(cell);}
 };
 wear('main');
 worn.append(el('h2','','ZAŁOŻONY EKWIPUNEK'),doll);
 if(own){const link=button('Przejdź do ekwipunku',()=>{closeRankingProfile();showPage('inventory','Ekwipunek');},'profile-equipment-link');link.id='profileEquipmentLink';worn.append(link);}
 else{
  const sets=el('div','profile-sets');
  for(const [loadout,label] of [['main','PvM'],['pvp','PvP']]){const b=button(label,()=>{wear(loadout);for(const other of sets.children)other.setAttribute('aria-pressed',String(other===b));},'profile-equipment-link');b.setAttribute('aria-pressed',String(loadout==='main'));sets.append(b);}
  worn.append(sets);
 }
 layout.append(left,details,worn);return layout;
}
const friendErrors={invite_exists:'Zaproszenie już czeka na odpowiedź.',invite_missing:'To zaproszenie już nie istnieje.',already_friends:'Jesteście już przyjaciółmi.',friends_full:'Brak wolnego miejsca: każda postać może mieć najwyżej 5 przyjaciół.',rate_limited:'Za dużo zaproszeń naraz. Spróbuj za minutę.'};
async function bindFriendButton(b,note,p){
 const character=id();
 try{
  const data=await api.friends(character);if(character!==id())return;
  const has=list=>list.some(f=>f.id===p.id);
  const [label,action]=has(data.friends)?['Usuń z przyjaciół','remove']:has(data.incoming)?['Przyjmij zaproszenie','accept']:has(data.outgoing)?['Cofnij zaproszenie','cancel']:['Zaproś do przyjaciół','invite'];
  b.textContent=label;b.disabled=false;
  b.onclick=async()=>{
   if(label==='Usuń z przyjaciół'&&!confirmClick('Usunąć '+p.name+' z przyjaciół?'))return;
   b.disabled=true;note.textContent='';
   try{await api.changeFriend(character,action,p.id);note.textContent={invite:'Zaproszenie wysłane.',accept:'Dodano do przyjaciół.',cancel:'Cofnięto.',remove:'Usunięto.'}[action];}
   catch(e){note.textContent=friendErrors[e.message]??'Nie udało się: '+e.message;}
   await bindFriendButton(b,note,p);
   if(currentPage==='profile')void refreshOwnProfile();
  };
 }catch(e){note.textContent='Nie udało się pobrać listy przyjaciół: '+e.message;}
}
async function friendAction(action,targetId){
 try{await api.changeFriend(id(),action,targetId);}
 catch(e){$('gameStatus').textContent=friendErrors[e.message]??'Nie udało się: '+e.message;}
 await refreshOwnProfile();
}
// Ustawienia → Tytuł: wybór jednego ze zdobytych albo żadnego.
let titlesRequest=0;
async function refreshTitles(chosen){
 const character=id();if(!character)return;
 const request=++titlesRequest,select=$('titleSelect');
 try{
  const {titles}=chosen===undefined?await api.titles(character):await api.chooseTitle(character,chosen);
  if(request!==titlesRequest||character!==id())return;
  const active=titles.find(t=>t.active);
  select.replaceChildren(new Option('Brak tytułu',''),...titles.map(t=>new Option(t.name,t.id)));select.value=active?.id??'';
  select.onchange=()=>void refreshTitles(select.value||null);
  const lines=Object.entries(active?.bonuses??{}).map(([key,value])=>{const line=document.createElement('p');line.textContent=(titleStatNames[key]??key)+' '+(value>0?'+':'')+displayNumber(value);return line;});
  if(active){const head=document.createElement('p'),name=document.createElement('strong');name.textContent=active.name;if(active.color)name.style.color=active.color;head.append(name);lines.unshift(head);}
  if(!active||lines.length===1){const line=document.createElement('p');line.textContent=active?'Ten tytuł nie daje premii.':titles.length?'Wybierz tytuł z listy.':'Nie masz jeszcze żadnego tytułu.';lines.push(line);}
  $('titleStats').replaceChildren(...lines);
  // Premie tytułu zmieniają statystyki, więc widok postaci trzeba pobrać od nowa.
  if(chosen!==undefined&&!busy)void run(refresh);
 }catch(e){
  if(request!==titlesRequest)return;
  $('gameStatus').textContent=e.message==='battle_running'?'Nie można zmienić tytułu w trakcie walki.':'Nie udało się pobrać tytułów: '+e.message;
  // Lista ma pokazywać tytuł, który naprawdę jest aktywny, a nie odrzucony wybór.
  if(chosen!==undefined)void refreshTitles();
 }
}
const titleStatNames={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',allStats:'Wszystkie statystyki',attack:'Atak',attackMin:'Atak minimalny',attackMax:'Atak maksymalny',defense:'Obrona',hp:'HP',maxHp:'Maksymalne HP',maxKi:'Maksymalne KI'};
// Panel ustawień: menu z lewej, wybrana zakładka z prawej.
for(const tab of document.querySelectorAll('[data-settings]'))tab.onclick=()=>{
 for(const other of document.querySelectorAll('[data-settings]'))other.setAttribute('aria-pressed',String(other===tab));
 for(const panel of document.querySelectorAll('[data-settings-panel]'))panel.hidden=panel.dataset.settingsPanel!==tab.dataset.settings;
 if(tab.dataset.settings==='account')void refreshRename();
};
const pvpSpeed=()=>{const value=localStorage.getItem('dbo.pvpSpeed');return ['1000','500','0'].includes(value)?Number(value):500;};
$('pvpSpeed').value=String(pvpSpeed());$('pvpSpeed').onchange=()=>localStorage.setItem('dbo.pvpSpeed',$('pvpSpeed').value);
$('settingsAccount').onclick=()=>$('accountButton').click();
let renameCost=0;
async function refreshRename(){
 const character=id();if(!character)return;
 try{const info=await api.renameInfo(character);if(character!==id())return;renameCost=info.cost;$('renameCost').textContent='Koszt: '+info.cost+' Zeni (masz '+displayNumber(info.zeni)+'). Każda następna zmiana kosztuje o 100 Zeni więcej.';}
 catch(e){$('renameCost').textContent='Nie udało się pobrać ceny: '+e.message;}
}
$('renameForm').onsubmit=async event=>{
 event.preventDefault();
 const name=$('renameName').value.trim(),character=id();if(!character||busy)return;
 if(!confirmClick('Zmienić nazwę na „'+name+'” za '+renameCost+' Zeni?'))return;
 try{await api.rename(character,name,renameCost);$('renameName').value='';await run(refresh);$('renameMessage').textContent='Nazwa zmieniona na „'+name+'”.';}
 catch(e){$('renameMessage').textContent={insufficient_funds:'Masz za mało Zeni.',name_taken:'Masz już postać o tej nazwie.',invalid_name:'Nazwa musi mieć od 3 do 20 znaków i różnić się od obecnej.',price_changed:'Cena się zmieniła. Sprawdź ją i spróbuj jeszcze raz.'}[e.message]??'Nie udało się zmienić nazwy: '+e.message;}
 await refreshRename();
};
// Dymek w stylu gry zamiast systemowego „title”: pojawia się od razu nad elementem.
function hideGameTip(){document.getElementById('gameTip')?.remove();}
function gameTip(target,title,line,host=document.body){
 const show=()=>{
  hideGameTip();
  const tip=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('span');
  tip.id='gameTip';tip.setAttribute('role','tooltip');name.textContent=title;info.textContent=line;tip.append(name,info);
  // A popover sits above the document, including all ordinary fixed tooltips.
  if(host!==document.body)tip.popover='manual';
  host.append(tip);
  if(tip.popover)tip.showPopover();
  const r=target.getBoundingClientRect(),half=tip.offsetWidth/2;
  tip.style.left=Math.max(half+4,Math.min(innerWidth-half-4,r.left+r.width/2))+'px';tip.style.top=(r.top>=tip.offsetHeight+10?r.top-6:Math.min(innerHeight-4,r.bottom+tip.offsetHeight+6))+'px';
 };
 target.onpointerenter=target.onfocus=show;target.onpointerleave=target.onblur=hideGameTip;target.addEventListener('click',hideGameTip);
}
// Nazwa tytułu w jego kolorze.
function titleText(name,color){
 if(!name)return '[Brak]';
 const span=document.createElement('span');span.textContent=name;if(color)span.style.color=color;return span;
}
// Nakładka z jednym oknem; zamyka ją kliknięcie obok okna albo Escape.
function openOverlay(overlayId,label){
 document.getElementById(overlayId)?.remove();
 const overlay=document.createElement('div');overlay.className='dbi-ranking-overlay';overlay.id=overlayId;
 const box=document.createElement('div');box.className='dbi-ranking-dialog';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',label);
 const body=document.createElement('div');body.className='dbi-ranking-profile';
 box.tabIndex=-1;box.append(body);overlay.append(box);document.body.append(overlay);
 overlay.addEventListener('mousedown',e=>{if(e.target===overlay)overlay.remove();});box.focus();
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();overlay.remove();}});
 return {overlay,body};
}
async function openGuildCard(guildId){
 const {overlay,body}=openOverlay('dbiGuildCard','Profil gildii');body.textContent='Pobieranie gildii…';
 // Na telefonie okno zajmuje prawie cały ekran, więc samo kliknięcie obok nie wystarcza.
 body.before(h('button',{type:'button',class:'prem-close','aria-label':'Zamknij profil gildii',onclick:()=>overlay.remove()},'✕'));
 const character=id();
 try{
  const {guild}=await api.publicGuild(guildId);
  // Przycisk prośby tylko dla postaci bez gildii.
  const own=character?(await api.guild(character)).guild:null;
  const asked=character&&!own?(await api.guildInvites(character)).requested.includes(guild.id):false;
  if(!overlay.isConnected||character!==id())return;
  let join=null;
  if(character&&!own){
   const button=document.createElement('button'),note=document.createElement('p');note.setAttribute('role','status');
   const sent=()=>{button.disabled=true;button.textContent='Prośba wysłana';};
   button.type='button';button.textContent='Poproś o dołączenie';if(asked)sent();
   button.onclick=async()=>{
    button.disabled=true;
    try{await api.changeGuildInvite(character,'request',guild.id);sent();note.textContent='';}
    catch(e){if(e.message==='request_exists')return sent();button.disabled=false;note.textContent=guildErrors[e.message]??'Nie udało się wysłać prośby: '+e.message;}
   };
   join=h('div',{class:'gprof-join'},button,note);
  }
  body.replaceChildren(guildProfile(guild,{openMember:memberId=>void openProfile(memberId),join}));
 }catch(e){if(overlay.isConnected)body.textContent='Nie udało się pobrać gildii: '+e.message;}
}
// p: {id,name} (z profilu gracza), {support:true} albo null (wpisujesz nazwę postaci).
function openMessageDialog(p=null){
 const support=p?.support===true,fixed=support||!!p?.id;
 const {overlay,body}=openOverlay('dbiMessage','Nowa wiadomość'),form=document.createElement('form');form.className='profile-message';
 const title=document.createElement('h2');title.textContent='Nowa wiadomość';
 const field=(label,control)=>{const l=document.createElement('label'),t=document.createElement('span');t.textContent=label;l.append(t,control);return l;};
 const to=document.createElement('input');to.maxLength=64;to.required=true;to.autocomplete='off';to.value=support?'Support':p?.name??'';to.readOnly=fixed;
 const subject=document.createElement('input');subject.maxLength=100;subject.required=true;
 const text=document.createElement('textarea');text.maxLength=2000;text.required=true;text.rows=8;
 const box=document.createElement('div'),count=document.createElement('small');box.className='profile-message-text';count.className='profile-message-count';box.append(text,count);
 const showCount=()=>{count.textContent=text.value.length+' / 2000';};showCount();text.oninput=showCount;
 const send=document.createElement('button');send.textContent='Wyślij';
 const note=document.createElement('p');note.setAttribute('role','status');
 form.append(title,field('Do kogo',to),field('Temat',subject),field('Treść wiadomości',box),send,note);body.append(form);(fixed?subject:to).focus();
 form.onsubmit=async e=>{
  e.preventDefault();send.disabled=true;
  try{await api.sendMailTo(id(),support?{support:true}:p?.id?{recipientId:p.id}:{recipientName:to.value.trim()},subject.value,text.value);overlay.remove();$('gameStatus').textContent='Wiadomość wysłana.';}
  catch(error){send.disabled=false;note.textContent={chat_muted:'Masz wyciszone konto.',rate_limited:'Za dużo wiadomości naraz. Spróbuj za minutę.',not_found:'Nie ma postaci o takiej nazwie.',mail_blocked:'Do tej postaci nie piszesz prywatnie. Użyj zakładki Support.',invalid_request:'Sprawdź adresata, temat i treść.'}[error.message]??'Nie udało się wysłać: '+error.message;}
 };
}
// Własny profil: gildia, lokacja i techniki z serwera, statystyki i ekwipunek z bieżącego widoku gry.
let ownProfile=null,ownProfileRequest=0,ownProfileShown='';
function renderOwnProfile(){
 const p=view?.profile;if(!p)return;
 const c=view.combat,shared=ownProfile?.id===id()?ownProfile:{};
 const data={...shared,id:id(),name:p.name,level:p.level,race_id:p.race_id,avatar:p.avatar,
  attributes:{...Object.fromEntries(['strength','speed','endurance','intelligence','ki'].map(key=>[key,c?.attributes?.[key]])),divineKi:c?.attributes?.divineKi},power:c?.extras?.power,
  equipment:view.inventory?.items??[]};
 // Przerysowanie tylko przy zmianie danych: inaczej kafelki migają i gubią dymki przy każdym odświeżeniu gry.
 const shown=JSON.stringify(data);
 if(shown===ownProfileShown&&$('ownProfile').firstChild)return;
 hideGameTip();ownProfileShown=shown;$('ownProfile').replaceChildren(profileLayout(data,{own:true}));
}
async function refreshOwnProfile(){
 const character=id();if(!character)return;
 const request=++ownProfileRequest;
 try{const {profile}=await api.publicProfile(character);if(request!==ownProfileRequest||character!==id())return;ownProfile=profile;renderOwnProfile();}
 catch(e){if(request===ownProfileRequest)$('gameStatus').textContent='Nie udało się pobrać profilu: '+e.message;}
}
// Profil w nakładce: z rankingu i z listy przyjaciół.
async function openProfile(profileId){
 if(!api.authenticated())return;
 closeRankingProfile();
 const request=++rankingProfileRequest,character=id();
 const overlay=document.createElement('div');overlay.className='dbi-ranking-overlay';overlay.id='dbiRankModal';
 const box=document.createElement('div');box.className='dbi-ranking-dialog';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Podgląd profilu postaci');
 const body=document.createElement('div');body.className='dbi-ranking-profile';body.textContent='Pobieranie profilu…';
 box.tabIndex=-1;box.append(body);overlay.append(box);document.body.append(overlay);
 rankingOverlayKey=e=>{if(e.key==='Escape')closeRankingProfile();};document.addEventListener('keydown',rankingOverlayKey);
 overlay.addEventListener('mousedown',e=>{if(e.target===overlay)closeRankingProfile();});box.focus();
 const current=()=>request===rankingProfileRequest&&overlay.isConnected&&character===id()&&api.authenticated();
 try{
  const {profile:p}=await api.publicProfile(profileId);if(!current())return;
  body.replaceChildren(profileLayout(profileId===id()?{...p,power:view?.combat?.extras?.power,attributes:view?.combat?.attributes??p.attributes}:p,{own:profileId===id()}));
 }catch(e){if(current())body.textContent='Nie udało się pobrać profilu: '+e.message;}
}
let rankingRequest=0,rankingPage=1,rankingFilter={category:'exp',query:''};
async function refreshRanking(page=1){
 if(currentPage!=='ranking'||!api.authenticated()||!id())return;
 const request=++rankingRequest,character=id(),filter={...rankingFilter};
 $('rankingPrev').disabled=$('rankingNext').disabled=true;
 const current=()=>request===rankingRequest&&currentPage==='ranking'&&character===id()&&api.authenticated();
 try{
  const data=await api.ranking(filter.category,filter.query,page);if(!current())return;
  const pages=Math.max(1,Math.ceil(Number(data.filtered)/data.pageSize));
  if(page>pages){await refreshRanking(pages);return;}
  rankingPage=page;
  $('rankingMetric').textContent=$('rankingCategory').selectedOptions[0].textContent;
  $('rankingRows').replaceChildren(...data.rows.map(entry=>{
   const tr=document.createElement('tr');
   for(const [index,value] of [entry.rank,entry.name,entry.guild_name?(entry.guild_tag?'['+entry.guild_tag+']':entry.guild_name):'—',entry.level,filter.category==='exp'?displayNumber(entry.value):entry.value].entries()){
    const td=document.createElement('td');if(index===2&&entry.guild_id){const link=document.createElement('button');link.type='button';link.className='guild-link';link.textContent=String(value);if(entry.guild_logo){const logo=document.createElement('img');logo.className='guild-logo-mini';logo.src='/guild-art/'+entry.guild_logo+'.png';logo.alt='';link.prepend(logo);}link.onclick=()=>void openGuildCard(entry.guild_id);td.append(link);}else if(index===1){const button=document.createElement('button');button.type='button';button.className='dbi-ranking-name';button.textContent=entry.name;button.onclick=()=>void openProfile(entry.id);td.append(button);}else td.textContent=String(value);tr.append(td);
   }
   return tr;
  }));
  if(!data.rows.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=5;td.className='dbi-ranking-empty';td.textContent='Nie znaleziono postaci.';tr.append(td);$('rankingRows').append(tr);}
  $('rankingStatus').textContent='';
  $('rankingPage').textContent='Strona '+page+' z '+pages;$('rankingPrev').disabled=page<=1;$('rankingNext').disabled=page>=pages;
 }catch(e){if(current()){$('rankingRows').replaceChildren();$('rankingPage').textContent='';$('rankingStatus').textContent='Nie udało się pobrać rankingu: '+e.message;}}
}
$('rankingSearchForm').onsubmit=e=>{e.preventDefault();rankingFilter={category:$('rankingCategory').value,query:$('rankingQuery').value.trim()};void refreshRanking(1);};
// Jak w main: wyszukiwanie na bieżąco podczas pisania.
let rankingTyping=0;$('rankingQuery').oninput=()=>{clearTimeout(rankingTyping);rankingTyping=setTimeout(()=>{rankingFilter={category:$('rankingCategory').value,query:$('rankingQuery').value.trim()};void refreshRanking(1);},250);};
// Własna lista rozwijana w stylu gry (natywna lista systemu nie pasuje do oprawy); <select> zostaje źródłem wartości.
function enhanceSelect(select){
 const box=document.createElement('div'),button=document.createElement('button'),list=document.createElement('div');
 box.className='game-select';button.type='button';button.className='game-select-button';button.setAttribute('aria-haspopup','listbox');list.className='game-select-list';list.setAttribute('role','listbox');list.hidden=true;
 select.hidden=true;select.after(box);box.append(button,list);
 const sync=()=>{button.textContent=select.selectedOptions[0]?.textContent??'';for(const o of list.children)o.classList.toggle('active',o.dataset.value===select.value);};
 const close=()=>{list.hidden=true;box.classList.remove('open');};
 for(const option of select.options){const item=document.createElement('button');item.type='button';item.role='option';item.dataset.value=option.value;item.textContent=option.textContent;item.onclick=()=>{select.value=option.value;sync();close();select.onchange?.();};list.append(item);}
 button.onclick=()=>{const open=list.hidden;close();if(open){list.hidden=false;box.classList.add('open');}};
 document.addEventListener('click',e=>{if(!box.contains(e.target))close();});
 box.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
 sync();
}
enhanceSelect($('rankingCategory'));
$('rankingCategory').onchange=()=>{rankingFilter={category:$('rankingCategory').value,query:$('rankingQuery').value.trim()};void refreshRanking(1);};
$('rankingPrev').onclick=()=>{if(rankingPage>1)void refreshRanking(rankingPage-1);};
$('rankingNext').onclick=()=>void refreshRanking(rankingPage+1);
const communityMenu=document.createElement('details'),communityTitle=document.createElement('summary'),rankingButton=document.createElement('button');
communityTitle.textContent='SPOŁECZNOŚĆ';rankingButton.type='button';rankingButton.dataset.page='ranking';rankingButton.textContent='Ranking';
rankingButton.onclick=()=>{showPage('ranking','Ranking');if(currentPage==='ranking')void refreshRanking(1);};
let tournamentRequest=0,tournamentData=null,tournamentLoadedAt=0;
// Drabinka otwarta z historii i rozwinięte sekcje przeżywają automatyczne odświeżanie.
let tournamentPast=null,tournamentPastRequest=0;
// Lista kategorii nie niesie wyników: drabinkę wybranej kategorii i log walki dociągamy osobno.
let tournamentDetail=null,tournamentDetailRequest=0,tournamentWatchRequest=0;
const tournamentOpen=new Set();
function tournamentFold(key,title,className){
 const box=document.createElement('details'),summary=document.createElement('summary');summary.textContent=title;box.className=className;box.append(summary);
 box.open=tournamentOpen.has(key);
 box.addEventListener('toggle',()=>{if(box.open)tournamentOpen.add(key);else tournamentOpen.delete(key);});
 return box;
}
function clearTournament(){
 tournamentRequest++;tournamentData=null;tournamentDetailRequest++;tournamentDetail=null;tournamentPastRequest++;tournamentPast=null;tournamentOpen.clear();
 for(const k of ['tournamentStats','tournamentCategories','tournamentBracket','tournamentHistory','tournamentStatus'])$(k).replaceChildren();
}
function renderTournamentBracket(){
 const host=$('tournamentBracket');host.replaceChildren();
 const past=tournamentPast,listed=past?null:tournamentData?.categories.find(c=>c.category===$('tournamentCategory').value);
 const source=past??(listed?.finished?(tournamentDetail?.id===listed.id?tournamentDetail:null):listed);
 $('tournamentCategory').parentElement.hidden=Boolean(past);
 if(past){
  const back=document.createElement('button'),title=document.createElement('p');
  back.type='button';back.textContent='← Dzisiejsza drabinka';back.onclick=()=>{tournamentPastRequest++;tournamentPast=null;renderTournamentBracket();void loadTournamentBracket();};
  title.textContent='Turniej z '+past.day+' · '+past.category+' LVL';host.append(back,title);
 }
 if(!source){if(listed?.finished)host.append('Wczytywanie drabinki…');return;}
 if(!past&&!listed.finished){host.append(source.entrants.length+' zapisanych uczestników. Drabinka po zakończeniu zapisów.');return;}
 const {result,avatars,reward}=source,stages=['1/16 finału','1/8 finału','Ćwierćfinał','Półfinał','Finał'];
 const champion=document.createElement('div'),portrait=document.createElement('span'),about=document.createElement('div');
 champion.className='dbi-tournament-champion';portrait.className='story-avatar';
 showAvatar(portrait,{name:result.winner.name,avatar:avatars[result.winner.id]});
 const label=document.createElement('span'),name=document.createElement('strong'),prize=document.createElement('span');
 label.textContent='🏆 Zwycięzca';name.textContent=result.winner.name;
 prize.textContent=reward?'Nagroda: '+[Number(reward.gold)>0&&BigInt(reward.gold).toLocaleString('pl-PL')+' złota',reward.chest,Number(reward.premium)>0&&'Smocze monety: '+reward.premium].filter(Boolean).join(' · '):'Wygrał zawodnik turniejowy — nagrody nie przyznano.';
 about.append(label,name,prize);champion.append(portrait,about);host.append(champion);
 if(result.start.some(p=>p.id===id())){
  const own=document.createElement('p');own.className='dbi-tournament-own';
  const lost=result.rounds.flatMap((matches,i)=>matches.filter(m=>(m.a.id===id()||m.b.id===id())&&m.winnerId!==id()).map(m=>({stage:stages[i],by:m.a.id===id()?m.b:m.a})))[0];
  own.textContent='Twój wynik: '+(lost?lost.stage+' — przegrana, dalej przechodzi '+lost.by.name:'zwycięstwo w turnieju!');
  host.append(own);
 }
 const scope=source.id+':';
 result.rounds.forEach((matches,i)=>{
  const stage=tournamentFold(scope+i,stages[i],'dbi-tournament-round');
  // Serwer kasuje logi walk po 7 dniach; drabinka z historii przychodzi wtedy bez nich.
  if(past&&matches.some(m=>!m.log))stage.append('Zapisy walk starszych niż 7 dni są usunięte.');
  for(const [j,m] of matches.entries()){
   const row=document.createElement('div'),text=document.createElement('span'),watch=document.createElement('button');
   row.className='dbi-tournament-match';
   const won=m.winnerId===m.a.id?m.a:m.b;
   text.textContent=m.a.name+' — '+m.b.name+' · wygrywa '+won.name+(m.draw?' (losowanie po remisie)':'');
   watch.type='button';watch.textContent='Zobacz walkę';
   watch.onclick=()=>void watchTournamentMatch(source.id,i,j,m,avatars,watch);
   row.append(text);if(!past||m.log)row.append(watch);stage.append(row);
  }
  host.append(stage);
 });
}
// Drabinka z historii ma logi od razu; dzisiejsza pobiera log dopiero po kliknięciu.
async function watchTournamentMatch(tournamentId,round,index,match,avatars,button){
 const character=id(),request=++tournamentWatchRequest;
 const current=()=>request===tournamentWatchRequest&&id()===character&&currentPage==='tournament';
 button.disabled=true;
 try{
  const full=match.log?match:(await api.tournamentMatch(character,tournamentId,round,index)).match;
  if(current())openDuelReplay(tournamentBattle(full),{name:full.b.name,avatar:avatars[full.b.id],isPlayer:true},{name:full.a.name,avatar:avatars[full.a.id]});
 }catch(e){if(current())$('tournamentStatus').textContent='Błąd: '+e.message;}
 finally{button.disabled=false;}
}
async function loadTournamentBracket(reloadList=true){
 const character=id(),category=$('tournamentCategory').value,request=++tournamentDetailRequest;
 const current=()=>request===tournamentDetailRequest&&id()===character&&currentPage==='tournament';
 const listed=tournamentData?.categories.find(c=>c.category===category);
 if(!listed?.finished)return;
 try{
  const data=await api.tournamentBracket(character,category);if(!current())return;
  // Po północy lista jest jeszcze z wczoraj, a serwer szuka drabinki już w nowym dniu.
  if(data.id!==listed.id&&reloadList)return refreshTournament(false);
  $('tournamentStatus').textContent='';
  tournamentDetail=data;renderTournamentBracket();
 }catch(e){
  if(!current())return;
  if(!tournamentPast&&tournamentDetail?.id!==listed.id)$('tournamentBracket').replaceChildren();
  $('tournamentStatus').textContent='Błąd: '+e.message;
 }
}
async function openPastTournament(tournamentId){
 const character=id(),request=++tournamentPastRequest;
 tournamentWatchRequest++;
 const current=()=>request===tournamentPastRequest&&id()===character&&currentPage==='tournament';
 try{
  const data=await api.tournamentResult(character,tournamentId);if(!current())return;
  tournamentPast=data;renderTournamentBracket();$('tournamentBracket').scrollIntoView({block:'nearest'});
 }catch(e){if(current())$('tournamentStatus').textContent='Błąd: '+e.message;}
}
function renderTournament(){
 if(!tournamentData||currentPage!=='tournament')return;
 const t=tournamentData,phase={before:'Zapisy od 15:00',open:'Zapisy otwarte do 18:00',closed:'Zapisy zakończone'};
 const stats=$('tournamentStats');stats.replaceChildren();
 for(const value of ['🕒 Zapisy: 15:00–18:00','👥 '+t.capacity+' uczestników w kategorii','📅 '+t.day]){
  const label=document.createElement('span');label.textContent=value;stats.append(label);
 }
 const host=$('tournamentCategories');host.replaceChildren();
 for(const cat of t.categories){
  const row=host.insertRow();
  const range=document.createElement('strong');range.textContent=cat.category+' LVL';row.insertCell().append(range);
  const seats=document.createElement('strong');seats.textContent=cat.entrants.length+' / '+t.capacity;row.insertCell().append(seats);
  const status=document.createElement('span');status.className='dbi-tournament-status';
  status.textContent=cat.finished?'Rozstrzygnięty':cat.entrants.length>=t.capacity?'Komplet uczestników':phase[t.phase];
  row.insertCell().append(status);
  const enrollment=row.insertCell(),button=document.createElement('button');
  button.type='button';button.textContent=t.enrollment===cat.category?'✓ Zapisano':'Zapisz się · '+BigInt(cat.fee).toLocaleString('pl-PL')+' złota';
  button.disabled=dimmed()||!cat.canEnroll||BigInt(t.gold)<BigInt(cat.fee);
  button.onclick=()=>{if(!busy&&confirmClick('Zapisać się na turniej '+cat.category+' LVL za '+cat.fee+' złota?'))void submitTournament(cat.category,cat.revisionId);};
  const entrants=tournamentFold('entrants:'+cat.category,'Uczestnicy','');
  for(const p of cat.entrants){const line=document.createElement('p');line.textContent=p.name+' · poziom '+p.level;entrants.append(line);}
  enrollment.append(button,entrants);
 }
 const history=t.history.map(h=>{
  const entry=document.createElement('button');entry.type='button';entry.className='dbi-tournament-entry';
  entry.textContent=h.day+' · '+h.category+' · '+(h.winner?.id===id()?'Zwycięstwo':'Zwycięzca: '+(h.winner?.name??'—'));
  entry.onclick=()=>void openPastTournament(h.id);return entry;
 });
 if(history.length)$('tournamentHistory').replaceChildren(...history);else lines('tournamentHistory',['Brak zakończonych turniejów.']);
 renderTournamentBracket();
}
async function refreshTournament(reloadList=true){
 if(currentPage!=='tournament'||!id()||!api.authenticated())return;
 const character=id(),request=++tournamentRequest;
 const current=()=>request===tournamentRequest&&currentPage==='tournament'&&id()===character&&api.authenticated();
 try{
  const data=await api.tournament(character);if(!current())return;
  tournamentData=data;tournamentLoadedAt=Date.now();$('tournamentStatus').textContent='';renderTournament();
  await loadTournamentBracket(reloadList);
 }catch(e){if(current())$('tournamentStatus').textContent='Błąd: '+e.message;}
}
async function submitTournament(category,expectedRevisionId){
 const character=id();let enrolled=false;
 await run(async()=>{await api.enrollTournament(character,category,expectedRevisionId);enrolled=true;},true);
 if(enrolled&&id()===character)await syncView();
 if(currentPage!=='tournament'||id()!==character)return;
 await refreshTournament();if(!enrolled)$('tournamentStatus').textContent=$('gameStatus').textContent;
}
$('tournamentReload').onclick=()=>{if(!busy)void refreshTournament();};
$('tournamentCategory').onchange=()=>{tournamentPastRequest++;tournamentWatchRequest++;tournamentPast=null;renderTournamentBracket();void loadTournamentBracket();};
// Po rozstrzygnięciu wszystkich obsadzonych kategorii nic się nie zmieni aż do północy w Warszawie.
// Nieudane pobranie drabinki zostawia odpytywanie włączone, żeby samo się ponowiło.
function tournamentSettled(){
 const t=tournamentData;
 if(t?.phase!=='closed'||t.day!==new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(Date.now()))return false;
 const listed=t.categories.find(c=>c.category===$('tournamentCategory').value);
 return t.categories.every(c=>c.finished||!c.entrants.length)&&(!listed?.finished||tournamentDetail?.id===listed.id);
}
function pollTournament(){if(currentPage==='tournament'&&!document.hidden&&!busy&&api.authenticated()&&Date.now()-tournamentLoadedAt>=30000&&!tournamentSettled())void refreshTournament();}
setInterval(pollTournament,30000);
document.addEventListener('visibilitychange',pollTournament);
let arenaRequest=0,arenaData=null,arenaLoadedAt=0;
const arenaPending=new Map(),arenaRefreshPending=new Map();
function clearArena(){
 arenaRequest++;arenaData=null;arenaPending.clear();arenaRefreshPending.clear();
 for(const key of ['arenaStats','arenaOpponents','arenaResult','arenaStatus','arenaRefreshInfo','arenaFightCount'])$(key).replaceChildren();
}
// Co zależy od czasu i limitów. Zapisuje tylko różnice, bo przebudowa wierszy co sekundę gubiła kliknięcia.
// Limity też tutaj: render() włącza wszystkie przyciski, więc trzeba je wyłączać ponownie.
function updateArenaButtons(){
 if(!arenaData||currentPage!=='arena')return;
 const a=arenaData,elapsed=Math.floor((Date.now()-arenaLoadedAt)/1000);
 const set=(node,key,value)=>{if(node[key]!==value)node[key]=value;};
 set($('arenaDraw'),'disabled',dimmed()||(a.refreshes>=a.refreshLimit&&!arenaRefreshPending.has(id())));
 for(const button of $('arenaOpponents').querySelectorAll('.dbi-arena-fight')){
  const seconds=Math.max(0,Number(button.dataset.cooldown)-elapsed);
  set(button,'textContent',seconds?formatRemaining(seconds):'Walcz');
  set(button,'disabled',dimmed()||seconds>0||a.fights>=a.fightLimit);
 }
}
function renderArena(){
 if(!arenaData||currentPage!=='arena')return;
 const a=arenaData;
 const stats=$('arenaStats');stats.replaceChildren();
 for(const [label,value] of [['Aktualny ranking',a.self.rank==null?'—':'#'+a.self.rank],['Aktualna sława',a.self.fame]]){
  const card=document.createElement('div'),caption=document.createElement('small'),number=document.createElement('strong');
  caption.textContent=label;number.textContent=value;card.append(caption,number);stats.append(card);
 }
 $('arenaRefreshInfo').textContent='Odświeżenia: '+a.refreshes+' / '+a.refreshLimit+' dzisiaj';
 $('arenaFightCount').textContent='Limit pojedynków: '+a.fights+' / '+a.fightLimit;
 const host=$('arenaOpponents');host.replaceChildren();
 if(!a.opponents.length){
  const cell=host.insertRow().insertCell();cell.colSpan=4;cell.className='dbi-arena-empty';cell.textContent='Brak dostępnych przeciwników.';
 }
 for(const o of a.opponents){
  const row=host.insertRow();
  for(const value of [o.name+' · poz. '+o.level,'#'+o.rank,o.fame])row.insertCell().textContent=value;
  const fight=row.insertCell();
  if(o.cost!=='0'){const cost=document.createElement('small');cost.className='dbi-arena-warning';cost.textContent='Koszt sławy: '+o.cost;fight.append(cost);}
  const button=document.createElement('button');button.type='button';button.className='dbi-arena-fight';
  button.dataset.cooldown=o.cooldown_seconds;
  button.onclick=()=>{if(!busy&&confirmClick('Rozpocząć pojedynek z '+o.name+'?'))void submitArenaFight(o.id);};
  fight.append(button);
 }
 updateArenaButtons();
}
async function refreshArena(draw=false){
 if(currentPage!=='arena'||!id()||!api.authenticated())return;
 const character=id(),request=++arenaRequest;
 const current=()=>request===arenaRequest&&currentPage==='arena'&&id()===character&&api.authenticated();
 try{
  if(draw&&!arenaRefreshPending.has(character))arenaRefreshPending.set(character,crypto.randomUUID());
  const data=draw?await api.refreshArena(character,arenaRefreshPending.get(character)):await api.arena(character);
  if(draw)arenaRefreshPending.delete(character);
  if(!current())return;arenaData=data;arenaLoadedAt=Date.now();$('arenaStatus').textContent='';renderArena();
 }catch(e){if(draw&&/arena_refresh_(expired|limit)/.test(e.message))arenaRefreshPending.delete(character);if(current())$('arenaStatus').textContent='Błąd: '+e.message;}
}
async function submitArenaFight(opponentId){
 if(busy||currentPage!=='arena'||!id())return;
 const character=id(),key=character+':'+opponentId;
 const opponent=arenaData?.opponents?.find(row=>row.id===opponentId);
 if(!arenaPending.has(key))arenaPending.set(key,crypto.randomUUID());
 let battle;
 await run(async()=>{battle=await api.fightArena(character,opponentId,arenaPending.get(key));arenaPending.delete(key);},true);
 if(currentPage!=='arena'||id()!==character)return;
 if(!battle){$('arenaStatus').textContent=$('gameStatus').textContent;return;}
 await syncView(); // przed powtórką: render() włącza wszystkie przyciski
 if(currentPage!=='arena'||id()!==character)return;
 const result=storyBattleView(battle);
 lines('arenaResult',[result.summary,'Zmiana sławy: '+battle.fame.player,'Zmiana sławy przeciwnika: '+battle.fame.opponent,result.player,result.enemy,...result.turns]);
 openDuelReplay(battle,opponent);
 await refreshArena();renderArena();
}
$('arenaReload').onclick=()=>{if(!busy)void refreshArena();};
$('arenaDraw').onclick=()=>{if(!busy)void run(()=>refreshArena(true),true).then(renderArena);}; // render() włącza wszystko, więc limity liczymy ponownie
setInterval(()=>{if(currentPage==='arena'&&arenaData&&!busy&&api.authenticated())updateArenaButtons();},1000);
let marketRequest=0,marketPage=1,marketSnapshot=null,marketBagPage=1,marketCandidate=null;
const marketPending=new Map();
const marketQuality={common:'Pospolity',uncommon:'Zwyczajny',rare:'Rzadki',epic:'Epicki',legendary:'Legendarny',mythic:'Mityczny',dormant:'Uśpiony'};
const marketNumber=v=>{try{return BigInt(v).toLocaleString('pl-PL');}catch{return String(v??'—');}};
function marketItemName(item){return item.name+' · '+(marketQuality[item.quality_id]??item.quality_id)+(item.upgrade_level?' +'+item.upgrade_level:'')+' × '+marketNumber(item.quantity);}
function clearMarket(){
 marketRequest++;marketPage=1;marketSnapshot=null;marketPending.clear();
 for(const key of ['marketOffers','marketOwn','marketHistory','marketItem'])$(key).replaceChildren();
 $('marketStatus').textContent='';$('marketGold').textContent='—';$('marketPage').textContent='';
 $('marketPrev').hidden=$('marketNext').hidden=true;$('marketListForm').reset();marketFeePreview();marketQuantityLimit();
}
// Handel w układzie z main (js/market-view.js): kwoty „X złota”, prowizja zaokrąglana w górę.
const marketMoney=v=>marketNumber(v)+' złota';
const marketFeeOf=(price,bps)=>(BigInt(price)*BigInt(bps)+9999n)/10000n;
const marketLabel=item=>(item.definition?.name??item.name)+(Number(item.upgrade_level)?' +'+item.upgrade_level:'');
function marketFeePreview(){
 const price=Number($('marketPrice').value),rules=marketSnapshot?.rules;
 if(rules)$('marketFeeLabel').textContent='Prowizja od sprzedaży ('+displayNumber(rules.commissionBps/100)+'%)';
 const valid=!!rules&&Number.isSafeInteger(price)&&price>=1&&price<=rules.maxPrice,fee=valid?marketFeeOf(price,rules.commissionBps):0n;
 $('marketTotal').textContent=valid?marketMoney(price):'—';
 $('marketFee').textContent=valid?marketMoney(fee):'—';
 $('marketNet').textContent=valid?marketMoney(BigInt(price)-fee):'—';
 const item=marketSnapshot?.items.find(x=>x.id===$('marketItem').value);
 $('marketListSubmit').disabled=dimmed()||!item||!valid||!$('marketQuantity').validity.valid;
}
// Okno potwierdzenia jak w main (market-confirm), zamiast systemowego okienka.
function marketConfirm(title,detail,operation){
 const dialog=$('marketConfirm');dialog.returnValue='cancel';
 dialog.querySelector('h3').textContent=title;dialog.querySelector('p').textContent=detail;
 dialog.addEventListener('close',()=>{if(dialog.returnValue==='confirm')operation();},{once:true});
 dialog.showModal();
}
function marketArt(item){
 const button=document.createElement('button');button.type='button';button.className='market-art';button.setAttribute('aria-label','Szczegóły przedmiotu');
 const src=item.definition?artSource(item.definition.image):null;
 if(src)button.innerHTML=itemArtMarkup(item);else button.textContent='◇';
 if(item.definition)bindTooltip(button,item,tooltipContext);
 if(item.box)button.onclick=()=>characterBox.preview(item);
 return button;
}
for(const tab of document.querySelectorAll('[data-market-tab]'))tab.onclick=()=>{
 const selected=tab.dataset.marketTab;
 for(const button of document.querySelectorAll('[data-market-tab]'))button.setAttribute('aria-pressed',String(button===tab));
 for(const panel of document.querySelectorAll('[data-market-panel]'))panel.hidden=panel.dataset.marketPanel!==selected;
};
function marketRows(target,rows,kind,character){
 const host=$(target);host.replaceChildren();
 if(kind==='history'){
  // Historia jak w main: „Sprzedaż/Zakup · nazwa ×N”, data i druga strona, kwota netto lub cena.
  if(!rows.length){const empty=document.createElement('p');empty.className='market-empty';empty.textContent='Brak zakończonych transakcji.';host.append(empty);return;}
  for(const entry of rows){
   const selling=entry.seller_id===character,fee=marketFeeOf(entry.price,entry.commission_bps);
   const article=document.createElement('article'),copy=document.createElement('div'),title=document.createElement('strong'),meta=document.createElement('small'),amount=document.createElement('strong');
   title.textContent=(selling?'Sprzedaż':'Zakup')+' · '+marketLabel(entry)+' ×'+marketNumber(entry.quantity);
   meta.textContent=new Date(entry.settled_at).toLocaleString('pl-PL')+' · '+(selling?entry.buyer_name:entry.seller_name)+(selling?' · prowizja '+marketMoney(fee):'');
   amount.textContent=(selling?'+':'−')+marketMoney(selling?BigInt(entry.price)-fee:entry.price);
   copy.append(title,meta);article.append(copy,amount);host.append(article);
  }
  return;
 }
 const own=kind==='own';
 if(!rows.length){const empty=document.createElement('p');empty.className='market-empty';empty.textContent=own?'Nie masz aktywnych ofert.':'Brak ofert spełniających wybrane kryteria.';host.append(empty);return;}
 for(const offer of rows){
  const line=document.createElement('article');line.className='market-offer';
  const info=document.createElement('div'),name=document.createElement('strong'),seller=document.createElement('small');
  info.className='market-offer-copy';name.textContent=marketLabel(offer);
  seller.textContent=(marketQuality[offer.quality_id]??offer.quality_id)+' · '+marketNumber(offer.quantity)+' szt. · '+(own?'Do wypłaty '+marketMoney(BigInt(offer.price)-marketFeeOf(offer.price,offer.commission_bps)):offer.seller_name);
  info.append(name,seller);
  const actions=document.createElement('div'),price=document.createElement('strong');
  actions.className='market-offer-actions';price.textContent=marketMoney(offer.price);actions.append(price);
  const mine=offer.seller_id===character,button=document.createElement('button');
  button.type='button';button.textContent=own?'Wycofaj':mine?'Twoja oferta':'Kup';button.classList.toggle('market-primary',!own);button.disabled=!own&&mine;button.dataset.pending=button.disabled?'1':'0';
  button.onclick=()=>{
   if(busy||currentPage!=='market'||id()!==character)return;
   const label=marketLabel(offer);
   marketConfirm(own?'Wycofać ofertę?':'Kupić przedmiot?',own?label+' ×'+marketNumber(offer.quantity)+' wróci do '+(offer.card?'albumu.':'ekwipunku.'):label+' ×'+marketNumber(offer.quantity)+' za '+marketMoney(offer.price)+(offer.card?'. Karty trafią do albumu.':'. Przedmioty trafią do ekwipunku.'),
    ()=>void submitMarket({action:own?'cancel':'buy',offerId:offer.id},own?'Oferta wycofana. '+(offer.card?'Karty wróciły do albumu.':'Przedmioty wróciły do ekwipunku.'):'Kupiono '+label+' ×'+marketNumber(offer.quantity)+'.'));
  };
  actions.append(button);
  line.append(marketArt(offer),info,actions);host.append(line);
 }
}
// Filtry ofert jak w głównej wersji: wyszukiwanie, kategoria i sortowanie wczytanej strony.
const marketCategories={tytul:'Tytuł',bron:'Broń',zbroja:'Zbroja',rekawice:'Rękawice',pierscien:'Pierścień',uzytkowy:'Użytkowy','użytkowy':'Użytkowy',stroj:'Strój',energia:'Kula Energii KI','materiał':'Materiał'};
const marketCategory=slot=>marketCategories[slot]??(slot?slot[0].toLocaleUpperCase('pl')+slot.slice(1):'Przedmiot');
let marketCharacter=null;
function filterMarketOffers(){
 const form=$('marketFilters'),rows=marketSnapshot?.offers??[];
 const select=form.elements.category,previous=select.value;
 const slots=[...new Set(rows.map(row=>row.slot).filter(Boolean))].sort((a,b)=>marketCategory(a).localeCompare(marketCategory(b),'pl'));
 select.replaceChildren(new Option('Wszystkie',''),...slots.map(slot=>new Option(marketCategory(slot),slot)));
 if(slots.includes(previous))select.value=previous;
 const term=form.elements.query.value.trim().toLocaleLowerCase('pl'),slot=select.value,sort=form.elements.sort.value;
 const visible=rows.filter(row=>(!slot||row.slot===slot)&&(!term||(marketItemName(row)+' '+row.seller_name).toLocaleLowerCase('pl').includes(term)));
 if(sort==='price')visible.sort((a,b)=>Number(BigInt(a.price)-BigInt(b.price)));
 if(sort==='highest')visible.sort((a,b)=>Number(BigInt(b.price)-BigInt(a.price)));
 $('marketResults').textContent='Oferty: '+visible.length;
 marketRows('marketOffers',visible,'offers',marketCharacter);
 if(!visible.length)$('marketOffers').firstElementChild.textContent='Brak ofert spełniających wybrane kryteria.';
}
$('marketFilters').oninput=()=>{if(marketSnapshot)filterMarketOffers();};
$('marketFilters').onsubmit=event=>event.preventDefault();
async function refreshMarket(page=marketPage){
 if(currentPage!=='market'||!api.authenticated()||!id())return;
 const character=id(),request=++marketRequest;
 $('marketPrev').hidden=$('marketNext').hidden=true;
 const current=()=>request===marketRequest&&currentPage==='market'&&id()===character&&api.authenticated();
 try{
  const data=await api.market(character,page);if(!current())return;
  const pages=Math.max(1,Math.ceil(Number(data.total)/data.pageSize));
  if(page>pages){await refreshMarket(pages);return;}
  marketSnapshot=data;marketPage=page;$('marketPrice').max=String(data.rules.maxPrice);marketFeePreview();
  $('marketGold').textContent=marketNumber(data.gold);
  const selected=$('marketItem').value;
  $('marketItem').replaceChildren(new Option('Wybierz przedmiot',''),...data.items.map(item=>{const option=document.createElement('option');option.value=item.id;option.textContent=marketItemName(item)+(item.bag_slot===null?' · Energie KI':' · Pole '+(item.bag_slot+1));return option;}));
  if(data.items.some(item=>item.id===selected))$('marketItem').value=selected;
  marketQuantityLimit();
  if($('marketInventory').open)renderMarketBag();
  marketCharacter=character;filterMarketOffers();marketRows('marketOwn',data.ownOffers,'own',character);marketRows('marketHistory',data.history,'history',character);
  $('marketStatus').textContent='';
  $('marketPage').textContent='Strona '+page+' / '+pages;$('marketPrev').hidden=page<=1;$('marketNext').hidden=page>=pages;
 }catch(e){if(current()){marketSnapshot=null;for(const key of ['marketOffers','marketOwn','marketHistory','marketItem'])$(key).replaceChildren();$('marketStatus').textContent='Błąd: '+e.message;}}
}
function marketQuantityLimit(){
 const item=marketSnapshot?.items.find(x=>x.id===$('marketItem').value),max=Math.min(marketSnapshot?.rules?.maxQuantity??1,Number(item?.quantity??1));
 $('marketSelected').textContent=item?marketLabel(item)+' · '+(marketQuality[item.quality_id]??item.quality_id)+' · '+marketNumber(item.quantity)+' szt. w ekwipunku':'Żaden przedmiot nie został wybrany.';
 $('marketChooseItem').textContent=item?'Zmień przedmiot':'Wybierz przedmiot';
 $('marketQuantity').max=String(max);if(Number($('marketQuantity').value)>max)$('marketQuantity').value=String(max);
 const preview=$('marketListPreview');
 if(preview.dataset.ref!==(item?.id??'')){
  preview.dataset.ref=item?.id??'';preview.replaceChildren();
  if(item){const name=document.createElement('strong');name.textContent=marketLabel(item);preview.append(marketArt(item),name);}
  else{const hint=document.createElement('span');hint.textContent='Wybierz przedmiot, aby zobaczyć ofertę.';preview.append(hint);}
 }
 marketFeePreview();
}
async function submitMarket(payload,successMessage=''){
 if(busy||currentPage!=='market'||!id())return;
 const character=id(),key=character+':'+JSON.stringify(payload);
 if(!marketPending.has(key))marketPending.set(key,crypto.randomUUID());
 const operationId=marketPending.get(key);let result;
 await run(async()=>{result=await api.changeMarket(character,{...payload,operationId});marketPending.delete(key);},true);
 if(currentPage!=='market'||id()!==character)return;
 if(result){
  if(payload.action==='list'){$('marketPrice').value='';$('marketQuantity').value='1';$('marketItem').value='';document.querySelector('[data-market-tab="own"]').click();}
  await refreshMarket(marketPage);marketQuantityLimit();$('marketStatus').textContent=successMessage;
  await syncView();marketFeePreview(); // render() włącza wszystkie przyciski, więc stan formularza liczymy ponownie
 }
 else $('marketStatus').textContent=$('gameStatus').textContent||'Nie udało się ukończyć operacji.';
}
function renderMarketBag(){
 const items=view?.inventory?.items??[],capacity=view?.inventory?.capacity??60;
 // Karta „KI”: energie do wystawienia leżą poza plecakiem, więc siatkę układamy po kolei.
 const energies=marketBagPage==='ki';
 const page=bagPage(items,energies?1:marketBagPage,capacity);
 if(!energies)marketBagPage=page.page;
 else{
  const list=items.filter(i=>i.definition?.slot==='energia-ki'&&i.bag_slot===null&&marketSnapshot?.items.some(x=>x.id===i.id));
  Object.assign(page,{start:0,covered:new Set(),counts:new Map(list.map((_,i)=>[i,1n])),items:list.map((item,i)=>({...item,bag_slot:i}))});
 }
 const sellable=new Map((marketSnapshot?.items??[]).map(item=>[item.id,item]));
 const bySlot=new Map(page.items.map(item=>[item.bag_slot,item]));
 const grid=$('marketBagGrid');grid.replaceChildren();
 for(let index=0;index<(energies?Math.max(60,page.items.length):Math.min(60,capacity-page.start));index++){
  const position=page.start+index;
  if(page.covered.has(position))continue;
  const item=bySlot.get(position);
  if(!item){
   const cell=document.createElement('span');cell.className='market-grid-empty';cell.setAttribute('aria-hidden','true');placeBagCell(cell,index);grid.append(cell);
   continue;
  }
  // Kratka jak w main: zablokowane przedmioty mają kłódkę, zaznaczenie pokazuje szczegóły po prawej.
  const offer=sellable.get(item.id),label=(item.definition?.name??item.definition_id)+(Number(item.upgrade_level)?' +'+item.upgrade_level:'')+' · '+(QUALITY[qualityIndex(item.quality_id)]);
  const cell=document.createElement('button');cell.type='button';cell.className='market-grid-item quality-'+qualityIndex(item.quality_id)+(offer?'':' market-grid-locked');
  cell.setAttribute('aria-label',label+' · '+marketNumber(String(page.counts.get(position)))+' szt.'+(offer?'':' · niedostępny w handlu'));
  cell.innerHTML=itemArtMarkup(item);
  // Dymek z bonusami jak w ekwipunku (zamiast systemowego title).
  if(item.definition)bindTooltip(cell,item,tooltipContext);
  if(page.counts.get(position)>1n){const count=document.createElement('b');count.className='market-grid-count';count.textContent='×'+marketNumber(String(page.counts.get(position)));cell.append(count);}
  if(!offer){const lock=document.createElement('span');lock.className='market-grid-lock';lock.setAttribute('aria-hidden','true');lock.textContent='🔒';cell.append(lock);}
  placeBagCell(cell,index,page.covered.has(position+6)&&isTallItem(item.definition?.slot));
  cell.setAttribute('aria-pressed',String(marketCandidate===item.id));
  cell.onclick=()=>{if(busy)return;marketCandidate=item.id;renderMarketBag();};
  grid.append(cell);
 }
 const highlighted=items.find(item=>item.id===marketCandidate),candidate=sellable.get(marketCandidate),details=$('marketItemPreview');
 details.replaceChildren();
 if(highlighted){
  const box=document.createElement('div');box.className='market-picker-item';box.innerHTML=tooltipMarkup(highlighted,tooltipContext());
  const note=document.createElement('p');note.textContent=candidate?'Liczba w ekwipunku: '+marketNumber(String(items.filter(i=>highlighted.bag_slot===null?i.id===highlighted.id:i.bag_slot===highlighted.bag_slot).reduce((sum,i)=>sum+BigInt(i.quantity),0n))):'Tego przedmiotu nie można wystawić.';
  details.append(box,note);
 }else{const p=document.createElement('p');p.textContent='Kliknij przedmiot w ekwipunku, aby zobaczyć jego statystyki i bonusy.';details.append(p);}
 const roman=['I','II','III','IV','V','VI'];
 $('marketBagTabs').replaceChildren(...roman.slice(0,Math.min(6,page.maxPage)).map((label,i)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label','Karta '+label);b.setAttribute('aria-pressed',String(!energies&&i+1===page.page));b.onclick=()=>{marketBagPage=i+1;renderMarketBag();};return b;}));
 const ki=document.createElement('button');ki.type='button';ki.textContent='KI';ki.setAttribute('aria-label','Energie KI');ki.setAttribute('aria-pressed',String(energies));ki.onclick=()=>{marketBagPage='ki';renderMarketBag();};$('marketBagTabs').append(ki);
 $('marketPickerConfirm').disabled=!candidate;$('marketPickerConfirm').dataset.pending=candidate?'0':'1';
}
$('marketChooseItem').onclick=()=>{
 if(busy)return;
 marketCandidate=$('marketItem').value||null;
 const selected=(view?.inventory?.items??[]).find(i=>i.id===marketCandidate);
 marketBagPage=!selected?1:selected.bag_slot===null?'ki':Math.min(6,Math.floor(selected.bag_slot/60)+1);renderMarketBag();$('marketInventory').showModal();
};
$('marketPickerCancel').onclick=$('marketPickerClose').onclick=()=>$('marketInventory').close();
$('marketPickerConfirm').onclick=()=>{
 if(!marketSnapshot?.items.some(item=>item.id===marketCandidate))return;
 $('marketItem').value=marketCandidate;marketQuantityLimit();$('marketInventory').close();
};
$('marketItem').onchange=marketQuantityLimit;$('marketPrice').oninput=$('marketQuantity').oninput=marketFeePreview;
$('marketListForm').onsubmit=e=>{
 e.preventDefault();if(!$('marketListForm').reportValidity())return;
 const itemId=$('marketItem').value,quantity=Number($('marketQuantity').value),price=Number($('marketPrice').value),item=marketSnapshot?.items.find(x=>x.id===itemId);
 if(!item||!Number.isSafeInteger(quantity)||quantity<1||quantity>marketSnapshot.rules.maxQuantity||quantity>Number(item.quantity)||!Number.isSafeInteger(price)||price<1||price>marketSnapshot.rules.maxPrice)return;
 const fee=marketFeeOf(price,marketSnapshot.rules.commissionBps);
 marketConfirm('Wystawić ofertę?',marketLabel(item)+' ×'+quantity+' za '+marketMoney(price)+'. Po sprzedaży otrzymasz '+marketMoney(BigInt(price)-fee)+'.',
  ()=>void submitMarket({action:'list',itemId,quantity,price,expectedCommissionBps:marketSnapshot.rules.commissionBps},'Oferta została wystawiona.'));
};
$('marketRefresh').onclick=()=>void refreshMarket();$('marketPrev').onclick=()=>{if(marketPage>1)void refreshMarket(marketPage-1);};$('marketNext').onclick=()=>void refreshMarket(marketPage+1);
const marketButton=document.createElement('button');marketButton.type='button';marketButton.dataset.page='market';marketButton.textContent='Handel';
marketButton.onclick=()=>{showPage('market','Handel');if(currentPage==='market')void refreshMarket(1);};
const cardsButton=document.createElement('button');cardsButton.type='button';cardsButton.dataset.page='cards';cardsButton.textContent='Karty DBOIdle';cardsButton.hidden=true;
cardsButton.onclick=()=>{showPage('cards','Karty DBOIdle');if(currentPage==='cards')void cardsPanel.show();};
communityMenu.append(communityTitle,rankingButton,marketButton,cardsButton);$('nav').append(communityMenu);
const knowledgePanel=initKnowledgePanel({api,characterId:id,page:$('knowledgePage'),isVisible:()=>currentPage==='knowledge'});
const knowledgeButton=document.createElement('button');knowledgeButton.type='button';knowledgeButton.dataset.page='knowledge';knowledgeButton.textContent='BAZA WIEDZY';
knowledgeButton.onclick=()=>{showPage('knowledge','BAZA WIEDZY');if(currentPage==='knowledge')knowledgePanel.show();};$('nav').append(knowledgeButton);
// Obrazek gracza albo pierwsza litera nicku. Ten sam obrazek nie jest wczytywany ponownie, więc nie miga.
function showAvatar(box,p){
 const initial=Array.from(p.name)[0]?.toUpperCase()??'';
 if(!p.avatar){if(box.firstElementChild||box.textContent!==initial)box.replaceChildren(initial);return;}
 const src='/avatars/'+p.avatar+'.png';
 if(box.firstElementChild?.getAttribute('src')===src)return;
 const img=document.createElement('img');img.src=src;img.alt='Avatar postaci';box.replaceChildren(img);
}
// Rozmiar i format sprawdza serwer; tu tylko odsiewamy za duży plik.
async function saveAvatar(file){
 const character=id();
 let result;
 if(file){
  const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  result=await api.setAvatar(character,btoa(binary));
 }else result=await api.removeAvatar(character);
 if(id()!==character||!view)return;
 // Odświeżenie będące w drodze nie może przywrócić starego avatara.
 ++viewVersion;view={...view,profile:{...view.profile,avatar:result.avatar}};
 renderHud(false);renderCharacterPanels();
 $('gameStatus').textContent=file?'Zapisano avatar.':'Usunięto avatar.';
}
const avatarErrors={avatar_size:'Avatar musi mieć dokładnie 170×170 pikseli.',invalid_avatar:'Wybierz poprawny plik PNG (do 256 KB).'};
// Wybór pliku w trakcie innej operacji czeka na swoją kolej, zamiast przepaść (run() by go pominął).
function changeAvatar(file,character=id()){
 if(!character||id()!==character)return;
 if(busy){setTimeout(changeAvatar,100,file,character);return;}
 void run(async()=>{
  try{
   if(file&&file.size>262144)throw Error('invalid_avatar');
   await saveAvatar(file);
  }catch(error){if(!avatarErrors[error.message])throw error;$('gameStatus').textContent=avatarErrors[error.message];}
 },true);
}
$('hudAvatar').onclick=$('avatarUpload').onclick=()=>$('avatarFile').click();
$('avatarFile').onchange=()=>{const file=$('avatarFile').files[0];$('avatarFile').value='';if(file)changeAvatar(file);};
$('avatarRemove').onclick=()=>{if(!busy&&confirmClick('Usunąć avatar?'))changeAvatar(null);};
const bonusPanel=$('bonusPanel'),bonusToggle=$('bonusToggle'),bonusGrid=$('bonusGrid');
let bonusOwner='',bonusSignature='',bonusOffset=0,bonusSource=null,bonusLoading=false;
function currentBonuses(){
 const timed=view?.combat?.timed;
 if(timed&&timed!==bonusSource){
  bonusSource=timed;
  bonusOffset=timed.serverTime-Date.now();
 }
 return (timed?.bonuses??[]).filter(b=>b.expiresAt>Date.now()+bonusOffset);
}
function hideBonusTip(){bonusPanel.querySelector('#gameTip')?.remove();}
function alignBonusToggle(){
 const bar=$('atlasKi').getBoundingClientRect(),host=bonusToggle.parentElement,box=host.getBoundingClientRect();
 if(!box.width)return;
 host.style.setProperty('--ki-end-gap',(box.right-bar.right)+'px');
 host.classList.toggle('stack-bonuses',bar.width<206);
 if(bonusPanel.matches(':popover-open'))positionBonuses();
}
const bonusSize=new ResizeObserver(alignBonusToggle);
bonusSize.observe($('atlasKi'));bonusSize.observe(bonusToggle.parentElement);
function positionBonuses(){
 hideBonusTip();
 const rect=bonusToggle.getBoundingClientRect();
 bonusPanel.style.left=Math.max(6,Math.min(innerWidth-bonusPanel.offsetWidth-6,rect.right-bonusPanel.offsetWidth))+'px';
 bonusPanel.style.top=rect.bottom+7+'px';
 bonusPanel.style.maxHeight=Math.max(80,innerHeight-rect.bottom-16)+'px';
}
function paintBonuses(){
 const active=currentBonuses(),signature=JSON.stringify(active);
 const changed=bonusSignature!==signature||bonusOwner!==id();
 if(changed){
  if(bonusOwner!==id()&&bonusPanel.matches(':popover-open'))bonusPanel.hidePopover();
  bonusOwner=id();bonusSignature=signature;
  bonusToggle.textContent='Bonusy ['+active.length+']';
  hideBonusTip();bonusGrid.replaceChildren();
  if(!active.length)bonusGrid.textContent='Brak aktywnych bonusów czasowych.';
  for(const effect of active){
   const tile=document.createElement('div'),image=new Image(44,44),time=document.createElement('time');
   image.alt='';
   // Forma bez grafiki: zaślepka zamiast zepsutej ikony.
   image.onerror=()=>image.replaceWith(Object.assign(document.createElement('span'),{className:'tech-placeholder',textContent:'✦'}));
   image.src=effect.image;
   time.dateTime=new Date(effect.expiresAt).toISOString();
   const description=effect.label+' +'+displayNumber(effect.value)+'%';
   tile.tabIndex=0;tile.setAttribute('aria-label',effect.name+' · '+description);
   gameTip(tile,effect.name,description,bonusPanel);
   tile.append(image,time);bonusGrid.append(tile);
  }
  if(bonusPanel.matches(':popover-open'))positionBonuses();
 }
 if(bonusPanel.matches(':popover-open'))active.forEach((effect,i)=>{
  const left=Math.max(0,Math.ceil((effect.expiresAt-Date.now()-bonusOffset)/1000));
  bonusGrid.children[i].lastChild.textContent=[Math.floor(left/3600),Math.floor(left/60)%60,left%60].map(n=>String(n).padStart(2,'0')).join(':');
 });
 return changed;
}
async function refreshBonuses(){
 if(!view||!id()||busy||bonusLoading||document.hidden||!api.authenticated())return;
 const character=id(),source=view.combat;
 bonusLoading=true;
 try{
  const combat=await api.combatStats(character);
  if(!view||character!==id()||busy)return;
  const merged=mergeRefreshedCombat(view.combat,source,combat);if(!merged)return;
  view={...view,combat:merged};renderHud(false);
  if(['stats','dashboard','profile'].includes(currentPage))renderCharacterPanels();
 }catch{}finally{bonusLoading=false;}
}
bonusPanel.addEventListener('scroll',hideBonusTip);
bonusPanel.addEventListener('beforetoggle',hideBonusTip);
bonusPanel.addEventListener('toggle',()=>{
 const open=bonusPanel.matches(':popover-open');
 bonusToggle.setAttribute('aria-expanded',String(open));
 if(open){paintBonuses();positionBonuses();void refreshBonuses();}
});
window.addEventListener('resize',()=>{if(bonusPanel.matches(':popover-open'))positionBonuses();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshBonuses();});
setInterval(()=>{
 if(!view||!id()||document.hidden)return;
 if(paintBonuses()){
  if(currentPage==='stats')renderCharacterPanels();
  void refreshBonuses();
 }
},1000);
setInterval(()=>{if(world?.battle?.status!=='running')void refreshBonuses();},60000);
function renderHud(navigate=true){
 paintBonuses();
 const p=view.profile,v=view.combat?.vitals;
 $('name').textContent=p.name;$('level').textContent=p.level;showAvatar($('hudAvatar'),p);
 for(const [key,cur,max] of [['Hp',v?.hp,v?.maxHp],['Ki',v?.ki,v?.maxKi]]){
  const meter=$('atlas'+key);meter.max=Math.max(1,Number(max)||1);meter.value=Math.max(0,Number(cur)||0);$('atlas'+key+'Value').textContent=cur==null?'—':compactNumber(cur)+' / '+compactNumber(max);
 }
 for(const [suffix,key] of [['Gold','gold'],['Dragon','dragon_coin'],['Premium','zeni']]){
  const amount=BigInt(p.wallets?.[key]??0),value=amount.toLocaleString('pl-PL');
  const counter=$('dbiHeader'+suffix);
  counter.textContent=compactNumber(amount);
  counter.parentElement.title=value;
  $('dbiHeader'+suffix+'Full').textContent=value;
 }
 const progression=p.progression;
 const needed=BigInt(progression?.required??0),earned=BigInt(p.experience??0),ballCount=10;
 syncBattleChildren($('balls'),Array.from({length:ballCount},(_,i)=>{
  const ball=document.createElement('span');
  const filled=progression?.capped||(needed>0n&&earned*BigInt(ballCount)>=needed*BigInt(i+1));
  ball.className=filled?'ball active':'ball';
  ball.setAttribute('aria-hidden','true');
  ball.textContent='★';
  return ball;
 }));
 const formatExp=value=>displayNumber(BigInt(value??0));
 $('expText').textContent=progression?.capped?'Maksymalny poziom ('+progression.maxLevel+')':
  formatExp(earned)+' / '+formatExp(needed)+' EXP · Brakuje '+formatExp(progression?.remaining)+' EXP';
 if(navigate)showPage(currentPage,currentLabel,true);
}
// Odrodzenie odpytujemy po zmianie postaci albo poziomu.
let rebirthSeen='';
function render(){
 if(quietRun)return; // cicha akcja ekwipunku: bez wygaszania przycisków w trakcie
 if(!api.authenticated()){pendingGmOperations.clear();gmMailAllowed=false;gmCreatorAllowed=false;$('gmStaffTitleForm').hidden=true;hideGmCreator();gmMailButton.hidden=true;$('gmMailForm').reset();resetGmMailChoices();$('gmMailStatus').textContent='';$('gmStatForm').reset();$('gmStatStatus').textContent='';}
 const authenticated=api.authenticated(),playing=authenticated&&Boolean(id()&&view);
 if(playing&&lastDashRace!==view.profile.race_id){lastDashRace=view.profile.race_id;drawDash();}
 if(!playing&&$('engineBattlePanel').open)$('engineBattlePanel').close();
 $('auth').hidden=authenticated;
 $('roster').hidden=!authenticated||playing||restoring;
 $('game').hidden=!playing;if(playing)void cardsPanel.probe();
 if(!playing&&bonusPanel.matches(':popover-open'))bonusPanel.hidePopover();
 for(const b of document.querySelectorAll('button'))b.disabled=dimmed()||b.dataset.pending==='1';
 $('storyBattleClose').disabled=false;
 $('character').disabled=dimmed();
 updateSlotPurchase();
 $('switchCharacter').disabled=$('logout').disabled=dimmed()||smithPending;
 $('diagnosticHeader').hidden=!!view||restoring;$('engineRoot').classList.toggle('playing',!!view&&!!id()&&api.authenticated());
 if(!view)return;
 renderHud();
 renderWorld();
 renderLayout();
 renderActivityClock();
 const {profile:p,inventory,training:t,spirit:s}=view;
 // Wyłączony system: pytamy raz na postać, nie po każdym poziomie.
 const rebirthKey=id()+':'+(rebirthPanel.off()?'':view.profile.level);
 if(rebirthKey!==rebirthSeen&&api.authenticated()){rebirthSeen=rebirthKey;queueMicrotask(()=>{void rebirthPanel.refresh();});}
 renderCharacterPanels();
 renderInventory();
 renderSkills();
 renderTraining(t,s);
 renderSpirit(s,t);
}
function statRows(target,rows,cls='dbi-stat-row'){
 $(target).replaceChildren(...rows.map(([label,value])=>{const row=document.createElement('div'),name=document.createElement('span'),amount=document.createElement('strong');row.className=cls;name.textContent=label;amount.textContent=displayNumber(value);row.append(name,amount);return row;}));
}
function renderCharacterPanels(){
 const p=view.profile,c=view.combat,v=c?.vitals;
 const attributes=Object.keys(labels).slice(0,5).map(key=>[labels[key],c?.attributes?.[key]??null]);
 $('dashName').textContent=p.name;$('avatarRemove').hidden=!p.avatar;showAvatar($('settingsAvatar'),p);
 statRows('dashboardRows',[['Poziom',p.level],['Doświadczenie',p.experience],['Rasa',p.race_id?p.race_id[0].toUpperCase()+p.race_id.slice(1):'—'],['Punkty walki',p.dashboardMetrics?.battlePoints??'Niedostępne w API'],['Wygrane turnieje',p.dashboardMetrics?.tournaments??'Niedostępne w API'],['Wygrane pojedynki PvP',p.battleStats?.pvpWins??'Niedostępne w API'],['Punkty sławy',p.dashboardMetrics?.fame??'Niedostępne w API'],['Tytuł',p.title??'[Brak]'],['Pokonane bossy',p.battleStats?.bossWins??'Niedostępne w API'],['Zebrane smocze kule',p.dashboardMetrics?.dragonBalls??'Niedostępne w API'],['Zdobyte medale',p.dashboardMetrics?.medals??'Niedostępne w API'],['Osiągnięcia',p.dashboardMetrics?.achievements??'Niedostępne w API'],...(particleState.character===id()?particleState.list:[]).filter(x=>x.visible).map(x=>[x.name,x.amount])],'dbi-dash-row');
 // Statystyki w układzie DBI_STAT_GROUPS z main: Podstawowe (z Mocą), Aktywne i Pasywne.
 const x=c?.extras??{},b=c?.bonuses??{};
 const baseRows=[...attributes,...(c?.attributes?.divineKi?[['Boska KI',c.attributes.divineKi]]:[]),['Moc',x.power]];
 const active=[['Wartość ataku',c?.attack?displayNumber(c.attack.min)+'–'+displayNumber(c.attack.max):'—']];
 if(x.techniqueAttack)active.push(['Wartość ataku technik',x.techniqueAttack.fixed!=null?displayNumber(x.techniqueAttack.fixed):displayNumber(x.techniqueAttack.min)+'–'+displayNumber(x.techniqueAttack.max)]);
 const pct=(label,value)=>{if(Number(value))active.push([label,displayNumber(value)+'%']);};
 const extra=new Map();
 for(const effect of currentBonuses()){
  const entry=extra.get(effect.key)??{label:effect.label,value:0};
  entry.value+=effect.value;extra.set(effect.key,entry);
 }
 const bonus=key=>extra.get(key)?.value??0;
 pct('Szybkość ataku',(x.attackSpeedPct??0)+bonus('attack'));pct('Szybkość ruchu',(x.moveSpeedPct??0)+bonus('move'));
 for(const [key,effect] of extra)if(!['attack','move'].includes(key))pct(effect.label,effect.value);
 active.push(['Obrona',c?.armor==null?'—':displayNumber(c.armor)],['Punkty życia',v?.maxHp==null?'—':displayNumber(v.maxHp)],['Punkty KI',v?.maxKi==null?'—':displayNumber(v.maxKi)]);
 pct('Szansa na trafienie krytyczne',b.critChance);pct('Obrażenia trafienia krytycznego',b.critDamage);pct('Szansa na krytyczne obrażenia techniki',b.techniqueCritChance);pct('Obrażenia krytycznego trafienia technik',b.techniqueCritDamage);
 pct('Redukcja pancerza wroga',b.armorPenetration);pct('Szansa na wywołanie krwawienia',b.bleedChance);pct('Szansa na ogłuszenie',b.stunChance);
 if(x.averageAttackDamage!=null)active.push(['Średnie obrażenia ataku',displayNumber(x.averageAttackDamage)]);
 pct('Redukcja obrażeń krytycznych',b.criticalDamageReduction??x.criticalDamageReduction);pct('Odporność na omdlenia',b.stunResistance??x.stunResistance);
 const p2=x.passive??{},passive=[];
 for(const [label,key] of [['% do zdobywanego doświadczenia','expBonusPct'],['% na podwójny drop z mobów','doubleMobDropChance'],['% na podwójny drop cząsteczek','particleDoubleChancePct'],['% na potrójny drop cząsteczek','particleTripleChancePct'],['% na podwójne nagrody bossów','doubleBossRewardsChance'],['% do zyskiwanego złota z walk','battleGoldBonusPct'],['Bonus do bazowej wartości treningu','trainingBaseBonusPercent'],['Premia do końcowego wyniku treningu z butów PvP','trainingResultPct'],['Bonus do szansy ulepszenia przedmiotu','upgradeChancePct'],['Bonus do szansy na punkt Rozwoju Duchowego','spiritualPointChancePct']])
  if(Number(p2[key]))passive.push([label,displayNumber(p2[key])+'%']);
 if(Number(p2.monsterDamageReductionPct)>0)passive.splice(4,0,['Otrzymywane obrażenia od potworów','−'+displayNumber(p2.monsterDamageReductionPct)+'%']);
 const spiritDefs=[['stats','Wszystkie statystyki',1,'%'],['training','Bazowa wartość treningu',1,'%'],['exp','Zdobywane doświadczenie',20,'%'],['upgrade','Szansa na ulepszenie przedmiotu',1,'%'],['battlePoints','Punkty walki',1,''],['adventure','Pozytywne ukończenie przygody',5,'%'],['drop','Szansa na drop przedmiotu',1,'%'],['progress','Punkty postępu Rozwoju Duchowego',0.5,' pkt'],['gold','Złoto zdobywane z walk',20,'%'],['boss','Skrócenie czasu odrodzenia bossa',1,' min'],['dungeon','Limit wejść do dungeonu',1,''],['attack','Wartość ataku',0.5,'%'],['combine','Pozytywne połączenie przedmiotów',1,'%'],['rune','Pomyślne umieszczenie runy',1,'%'],['merchant','Obniżenie cen u handlarzy',10,'%']];
 const spirit=view.spirit?.state?.bonuses??{};
 for(const [key,label,per,unit] of spiritDefs){const rank=Math.min(5,Math.max(0,Math.floor(Number(spirit[key])||0)));if(rank>0)passive.push([label,(key==='boss'||key==='merchant'?'−':'+')+displayNumber(rank*per)+unit]);}
 const fill=(target,rows)=>{if(rows.length)statRows(target,rows);else{const empty=document.createElement('p');empty.className='dbi-stat-empty';empty.textContent='Brak statystyk w tej kategorii.';$(target).replaceChildren(empty);}};
 fill('statsBase',baseRows);fill('statsActive',active);fill('statsPassive',passive);
 renderOwnProfile();
}
const raceSprite=createRaceSprites(()=>{
 drawDash();
 if(world?.map&&currentPage==='world')renderWorldOverview();
});
const heroSprite=()=>raceSprite(view?.profile?.race_id);
const gmSprites=createGmSprites(()=>{if(world?.map&&currentPage==='world')renderWorldOverview();});
const dashDirections=[[0,'Przód'],[3,'Prawo'],[1,'Tył'],[2,'Lewo']];let dashDirection=0,lastDashRace;
function drawDash(){const dashSprite=heroSprite(),canvas=$('dbiDashSprite'),ctx=canvas.getContext('2d');ctx.clearRect(0,0,240,280);ctx.imageSmoothingEnabled=false;if(dashSprite.naturalWidth)ctx.drawImage(dashSprite,0,dashDirections[dashDirection][0]*96,80,96,30,12,180,252);else{ctx.fillStyle='#d2a95c';ctx.textAlign='center';ctx.fillText('Model niedostępny',120,140);}$('dbiDashDirection').textContent=dashDirections[dashDirection][1];}
function rotateDash(delta){dashDirection=(dashDirection+delta+4)%4;drawDash();}

$('dbiDashLeft').onclick=()=>rotateDash(-1);$('dbiDashRight').onclick=()=>rotateDash(1);
$('dbiDashSprite').onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();rotateDash(e.key==='ArrowLeft'?-1:1);}};
const trainingNotes=['Rozwijaj siłę fizyczną wojownika.','Trenuj szybkość swojej postaci.','Zwiększaj wytrzymałość wojownika.','Rozwijaj inteligencję swojej postaci.','Trenuj energię KI.'];
function buildTrainingChoices(){
 for(const [i,[key,label]] of Object.entries(Object.entries(labels).slice(0,5))){
  const button=document.createElement('button'),img=document.createElement('img'),span=document.createElement('span'),name=document.createElement('b'),note=document.createElement('small');
  button.type='button';button.dataset.attr=key;img.src='/engine-art/ui/attr-'+i+'.webp';img.alt='';name.textContent=label;note.textContent=trainingNotes[i];span.append(name,note);button.append(img,span,document.createElement('i'));
  button.onclick=()=>{$('attribute').value=key;renderTraining(view.training,view.spirit);void showTrainingPreview();};$('trainingAttributes').append(button);
 }
 for(let n=1;n<=12;n++){const button=document.createElement('button');button.type='button';button.dataset.hours=String(n);button.textContent=n+' h';button.onclick=()=>{$('hours').value=String(n);renderTraining(view.training,view.spirit);void showTrainingPreview();};$('trainingHours').append(button);}
}
buildTrainingChoices();
// Czy działa ulepszenie z Premium (lista aktywnych bonusów z serwera).
const hasUpgrade=key=>currentBonuses().some(b=>b.effect===key);
// Wspinaczka w Wieży Mocy nie blokuje treningu ani rozwoju duchowego.
const fightBlocksActivity=()=>world?.battle?.status==='running'&&!world.battle.tower;
function renderTraining(t,s){
 const canQueue=!!t&&!t.queued&&hasUpgrade('ulepszenie-kolejka'),maxHours=hasUpgrade('ulepszenie-trening')?12:6;
 if(t&&!canQueue){$('attribute').value=t.parameters.attribute;$('hours').value=String(t.parameters.hours);$('trainingPreview').textContent=(labels[t.parameters.attribute]??t.parameters.attribute)+' +'+displayNumber(t.parameters.reward)+(t.support_pct>0?' (+'+displayNumber(Math.floor(t.parameters.reward*t.support_pct/100))+' ze wsparcia gildii)':'');}
 for(const button of $('trainingAttributes').children){button.disabled=dimmed()||!!t&&!canQueue;button.setAttribute('aria-pressed',String(button.dataset.attr===$('attribute').value));}
 for(const button of $('trainingHours').children){button.hidden=Number(button.dataset.hours)>maxHours;button.disabled=dimmed()||!!t&&!canQueue;button.setAttribute('aria-pressed',String(button.dataset.hours===$('hours').value));}
 $('train').hidden=!!t&&!canQueue;$('train').dataset.label??=$('train').textContent;$('train').textContent=canQueue?'Zaplanuj drugi trening':$('train').dataset.label;
 $('unqueueTraining').hidden=!t?.queued;$('unqueueTraining').disabled=dimmed();$('claim').hidden=!t?.ready;$('cancelTraining').hidden=!t||!!t.ready;
 $('train').disabled=dimmed()||!!t&&!canQueue||s.session?.status==='active'||fightBlocksActivity();
 $('claim').disabled=dimmed()||!t?.ready;$('cancelTraining').disabled=dimmed()||!t||t.ready;
 $('training').textContent=t?(t.ready?'Trening zakończony':'Trening w toku'):'Status treningu';
 $('trainingSessionAttr').textContent=t?labels[t.parameters.attribute]??t.parameters.attribute:'';
 $('trainingSessionHours').textContent=t?'('+t.parameters.hours+' h)':'';
 $('trainingStatusMessage').textContent=t?(t.ready?'Odbierz wynik.':'Pozostały czas:'):fightBlocksActivity()?'Najpierw zakończ walkę z potworami.':s.session?.status==='active'?'Trwa rozwój duchowy.':'Wybierz atrybut i czas treningu.';
 if(t?.queued)$('trainingStatusMessage').textContent+=' Następny: '+(labels[t.queued.attribute]??t.queued.attribute)+' ('+t.queued.hours+' h).';
 renderActivityClock();
}
const spiritLabels={stats:'Wszystkie statystyki',training:'Bazowa wartość treningu',exp:'Zdobywane doświadczenie',upgrade:'Szansa ulepszenia przedmiotu',battlePoints:'Punkty walki',adventure:'Pozytywne ukończenie przygody',drop:'Szansa na drop',progress:'Punkty postępu duchowego',gold:'Złoto z walk',boss:'Czas odrodzenia bossa',dungeon:'Limit wejść do dungeonu',attack:'Wartość ataku',combine:'Połączenie przedmiotów',rune:'Osadzenie runy',merchant:'Ceny u handlarzy'};
function renderSpirit(s,t){
 const active=s.session?.status==='active',max=s.progress?.maxLevel??36,done=s.state.level>=max,required=s.progress?.required;
 $('spLevel').textContent='LV '+s.state.level+' / '+max;
 $('spCount').textContent=done?'MAX':displayNumber(s.state.points)+' / '+displayNumber(required);
 $('spFill').value=done?1:required>0?Math.min(1,s.state.points/required):0;
 $('minutes').disabled=dimmed()||active||done;
 const longSpirit=hasUpgrade('ulepszenie-duch');
 for(const option of $('minutes').options)option.disabled=option.hidden=Number(option.value)>120&&!longSpirit;
 $('learn').hidden=active;$('cancelSpirit').hidden=!active;
 $('learn').disabled=dimmed()||!s.unlocked||done||active||!!t||fightBlocksActivity();
 $('cancelSpirit').disabled=dimmed()||!active;
 $('spStatus').textContent=active?'Nauka trwa · ruch zablokowany':done?'Osiągnięto maksymalny poziom.':!s.unlocked?'Ucz się odblokuje się, gdy Genialny Żółw poprosi o zdobycie punktu rozwoju ducha.':fightBlocksActivity()?'Najpierw zakończ walkę z potworami.':t?'Najpierw zakończ inny trening.':'Gotowy do nauki.';
 const grid=$('spirit');grid.replaceChildren();
 for(const [key,label] of Object.entries(spiritLabels)){
  const row=document.createElement('div'),name=document.createElement('span'),rank=document.createElement('strong');
  row.className='dbi-sp-stat';name.textContent=label;rank.textContent=(s.state.bonuses?.[key]??0)+'/5';row.append(name,rank);grid.append(row);
 }
 const live=(s.history??[]).map(advance=>'LV '+advance.level+': '+(spiritLabels[advance.bonus]??advance.bonus)+' +1');
 const archive=Array.isArray(s.legacyHistory)?s.legacyHistory.filter(entry=>typeof entry==='string'):[];
 const history=[...live,...archive].slice(0,15);
 $('spHistory').textContent=history.length?history.join(' • '):'Brak zapisanych awansów duchowych.';
}
// Dymek umiejętności z main (dbiSkillTooltipHtml): efekt obecny, efekt kolejnego poziomu, opis i wymagania.
const skillEffectText={medytacja:'+50 do pięciu statystyk / poziom · od 6: +5–5 wartości ataku / poziom',trening:'+1% do bazy treningu / poziom · od 6: +1% do wyniku / poziom',kowalstwo:'Odblokowuje ulepszanie · +1% powodzenia / poziom · od 6: −1 szt. każdego zwykłego składnika',kowalstwo2:'+1% szansy podniesienia jakości / poziom · od 6: +1% szansy dodania bonusu / poziom · dodawanie bonusów w przygotowaniu',mistrz:'Zwiększa obrażenia krytyczne z każdym poziomem · od 6: zwiększa też obrażenia krytyczne technik',ki:'+10 do bazowych obrażeń technik / poziom · od 6: rośnie szansa na trafienie krytyczne techniką',postawa:'+100 maks. HP / poziom · od 6: +20 Obrony / poziom',wszystko:'Zwiększa szansę na podwójny łup bossa z każdym poziomem · od 6: +10% złota z mobów / poziom',pogromca:'+10% EXP z mobów / poziom · od 6: +1% szansy na podwójne EXP PvM / poziom',ogluszenie:'1% szansy ogłuszenia / poziom · cel traci 2 tury',bron:'2% redukcji obrażeń / poziom przez 2 tury · bez ataku',uderzenie:'Pewny krytyk: 110% na 1. poziomie · obrażenia rosną z każdym kolejnym poziomem',krwawe:'1% szansy krwawienia / poziom · 3 tury'};
function skillEffectLines(id,rank){
 if(!rank)return ['Brak aktywnego efektu'];
 const second=Math.max(0,rank-5);
 const effects={
  medytacja:[`+${50*rank} do Siły, Szybkości, Wytrzymałości, Inteligencji i KI`,second&&`+${5*second}–${5*second} do wartości ataku`],
  trening:[`+${rank}% do bazy treningu`,second&&`+${second}% do wyniku treningu`],
  kowalstwo:['Odblokowuje ulepszanie przedmiotów',`+${rank}% do szansy ulepszenia`,rank>=6&&'−1 szt. każdego zwykłego składnika (z wyłączeniem Pyłu Smoczych Kul i Przekuwacza)'],
  kowalstwo2:[`+${rank}% do szansy podniesienia jakości`,second&&`+${second}% do szansy dodania bonusu (w przygotowaniu)`],
  mistrz:[`+${displayNumber(rank/10)}% do mnożnika krytyka`,second&&`+${displayNumber(second/2)}% do mnożnika krytyka techniki`],
  ki:[`+${10*rank} do bazowych obrażeń technik`,second&&`+${displayNumber(second/2)}% do szansy krytyka techniki`],
  postawa:[`+${100*rank} maks. HP`,second&&`+${20*second} do Obrony`],
  wszystko:[`+${displayNumber(rank/2)}% do szansy na podwójny łup bossa`,second&&`+${10*second}% złota z mobów`],
  pogromca:[`+${10*rank}% EXP z mobów`,second&&`+${second}% do szansy na podwójne EXP PvM`],
  ogluszenie:[`${rank}% bazowej szansy na ogłuszenie na 2 tury`],
  bron:[`${rank*2}% redukcji obrażeń przez 2 tury · bez ataku`],
  uderzenie:[`${displayNumber(110+(rank-1)*0.5)}% obrażeń trafienia · pewny krytyk po trafieniu`],
  krwawe:[`${rank}% szansy na krwawienie przez 3 tury`,'Co turę zadaje 10% obrażeń z trafienia nakładającego efekt']
 };
 return (effects[id]??[]).filter(Boolean);
}
function bindSkillTooltip(button,icon,node,nodes,isActive){
 let tip=document.getElementById('dbiSkillTooltip');
 if(!tip){tip=document.createElement('div');tip.id='dbiSkillTooltip';tip.className='item-tooltip';tip.setAttribute('role','tooltip');tip.style.maxWidth='calc(100vw - 16px)';tip.hidden=true;document.body.append(tip);}
 const html=()=>{
  const missing=node.requires.filter(req=>!nodes.find(n=>n.id===req)?.rank).map(req=>nodes.find(n=>n.id===req)?.name??req);
  const lines=r=>skillEffectLines(node.id,r).map(t=>'<div>'+escapeHtml(t)+'</div>').join('');
  return `<div class="tip-name">${escapeHtml(node.name)}</div><div>${isActive?'Aktywna':'Pasywna'} · poziom ${node.rank}/10</div><div class="tip-stats">${lines(node.rank)}</div>${node.rank<10?`<div class="tip-stats"><strong>Poziom ${node.rank+1}</strong>${lines(node.rank+1)}</div>`:''}<div class="tip-description">${escapeHtml(skillEffectText[node.id]??'')}</div>${missing.length?`<div>Wymaga: ${escapeHtml(missing.join(', '))}</div>`:''}`;
 };
 const show=(x,y)=>{tip.innerHTML=html();tip.hidden=false;button.setAttribute('aria-describedby',tip.id);positionPopup(tip,x,y);};
 const hide=()=>{button.removeAttribute('aria-describedby');tip.hidden=true;};
 icon.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(e.clientX,e.clientY);});
 icon.addEventListener('pointermove',e=>{if(!tip.hidden)positionPopup(tip,e.clientX,e.clientY);});
 icon.addEventListener('pointerleave',hide);
 button.addEventListener('focus',()=>{if(!button.matches(':focus-visible'))return;const r=icon.getBoundingClientRect();show(r.right,r.top);});
 button.addEventListener('blur',hide);button.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
}
function renderSkills(){
 document.getElementById('dbiSkillTooltip')?.setAttribute('hidden','');
 const names={medytacja:'Mistrz medytacji',trening:'Trening ponad wszystko',kowalstwo:'Podstawowe Kowalstwo',kowalstwo2:'Zaawansowane kowalstwo',ogluszenie:'Ogłuszenie',bron:'Broń się',uderzenie:'Uderzenie KI',krwawe:'Krwawe uderzenie'};
 const labels={stats:'Wszystkie statystyki',attack:'Atak',trainingBase:'Podstawa treningu (%)',trainingResult:'Wynik treningu (%)',upgrade:'Szansa ulepszenia (%)',materialDiscount:'Redukcja składnika',quality:'Szansa podniesienia jakości (%)',addBonus:'Szansa dodania bonusu (%)',critDamage:'Obrażenia krytyczne (%)',techCritDamage:'Krytyczne obrażenia technik (%)',techniqueAttack:'Atak technik',techCritChance:'Szansa krytyczna technik (%)',hp:'HP',defense:'Obrona',doubleBossDrop:'Podwójny drop bossa (%)',mobGold:'Złoto z mobów (%)',mobExp:'EXP z mobów (%)',doublePvmExp:'Podwójne EXP PvM (%)'};
 {const strong=document.createElement('strong');strong.textContent=String(view.skills?.points??0);$('skillPoints').replaceChildren('Dostępne punkty: ',strong);}
 $('skillPointRate').textContent='1 punkt za każde pełne '+(view.skills?.levelsPerPoint??5)+' poziomów postaci. Kliknięcie umiejętności natychmiast i nieodwracalnie wydaje punkt. Każdy kafelek: maks. 10 poziomów.';
 const nodes=view.skills?.nodes??[],host=$('skillRanks');host.replaceChildren();
 const positions={medytacja:[50,5],trening:[25,17],ogluszenie:[50,17],kowalstwo:[75,17],mistrz:[25,30],ki:[50,30],kowalstwo2:[75,30],postawa:[50,43],bron:[30,56],uderzenie:[70,56],wszystko:[50,68],pogromca:[50,81],krwawe:[50,94]};
 const active=new Set(['ogluszenie','bron','uderzenie','krwawe']);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 100 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('class','dbi-skill-paths');svg.setAttribute('aria-hidden','true');
 for(const node of nodes){const pos=positions[node.id];if(!pos)continue;for(const req of node.requires){const from=positions[req];if(!from)continue;const line=document.createElementNS(svg.namespaceURI,'line');for(const [key,value] of Object.entries({x1:from[0],y1:from[1],x2:pos[0],y2:pos[1]}))line.setAttribute(key,value);line.setAttribute('class','dbi-skill-line'+(nodes.find(n=>n.id===req)?.rank?' lit':''));svg.append(line);}}
 host.append(svg);
 for(const node of nodes){
  const pos=positions[node.id];if(!pos)continue;
  const unlocked=node.requires.every(req=>nodes.some(n=>n.id===req&&n.rank>0));
  const button=document.createElement('button'),art=document.createElement('span'),img=document.createElement('img'),rank=document.createElement('span'),label=document.createElement('span');
  button.type='button';button.className='dbi-skill-node'+(node.rank?' learned':'')+(unlocked?' accessible':' locked')+(node.available?' spendable':'');
  button.style.setProperty('--sx',pos[0]+'%');button.style.setProperty('--sy',pos[1]+'%');
  button.setAttribute('aria-disabled',String(dimmed()||!node.available));button.setAttribute('aria-label',node.name+' · poziom '+node.rank+'/10');
  art.className='dbi-skill-art';img.src='/engine-art/skills/'+node.id+'.png';img.alt='';img.draggable=false;rank.className='dbi-skill-level';rank.textContent=node.rank===10?'Max.':node.rank;art.append(img,rank);
  label.className='dbi-skill-label';label.textContent=node.name;if(active.has(node.id)){const small=document.createElement('small');small.textContent='(Aktywne)';label.append(small);}button.append(art,label);
  bindSkillTooltip(button,art,node,nodes,active.has(node.id));
  button.onclick=()=>{if(!busy&&node.available)void run(async()=>{await api.spendSkill(id(),node.id,node.rank);layout=null;await refresh();void showTrainingPreview();},true);};
  host.append(button);
 }
 lines('skillBonuses',Object.entries(view.skills?.bonuses??{}).filter(([,v])=>v!==0).map(([k,v])=>(labels[k]??k)+': +'+v));
}
const equipmentNames={bron:'Broń',opaska:'Opaska',kolczyki:'Kolczyki',naszyjnik:'Naszyjnik',zbroja:'Zbroja',rekawice:'Rękawice',pas:'Pas',pierscien:'Pierścień',buty:'Buty',energia:'Kula Energii KI',chi:'Chi',symbol:'Symbol',stroj:'Strój treningowy',esencja:'Esencja',scouter:'Scouter'};

function inventoryCell(item,label){
 const button=document.createElement('button');button.type='button';button.className='engine-cell'+(item?' quality-'+item.quality_id:' empty');
 button.setAttribute('aria-label',label);button.title=label;button.disabled=dimmed();
 if(item){button.innerHTML=itemArtMarkup(item);
  if(Number(item.quantity)>1){const count=document.createElement('b');count.className='engine-count';count.textContent='×'+item.quantity;button.append(count);}
  if(Number(item.upgrade_level)>0){const level=document.createElement('span');level.className='engine-upgrade';level.textContent='+'+item.upgrade_level;button.append(level);}
 }
 return button;
}
function wornItemCell(item,slot,label){
 // Slot postaci jak w main: grafika w .slot-art, nazwa tylko dla pustego slotu, dymek po najechaniu.
 const cell=document.createElement('button');cell.type='button';cell.className='eq-slot'+(item?' occupied':'');cell.dataset.slot=slot;
 cell.setAttribute('aria-label',label);cell.disabled=dimmed();
 const art=document.createElement('span');art.className='slot-art';if(item)art.innerHTML=itemArtMarkup(item);cell.append(art);
 if(!item){const name=document.createElement('span');name.className='slot-name';name.textContent=equipmentNames[slot]??slot;cell.append(name);cell.title=equipmentNames[slot]??slot;}
 else bindTooltip(cell,item,tooltipContext);
 return cell;
}
const tooltipContext=()=>({level:view?.profile?.level??1});
// Okno kuli zasłania grę: po akcji na energii wystarcza ekwipunek z odpowiedzi POST, a statystyki,
// portfele i questy dociągamy raz, po zamknięciu okna (inaczej łączenie par to setki zapytań).
const orbFollowUp=deferredRefresh({covered:()=>orbPanel.isOpen(),refresh:syncView});
const orbPanel=initOrbPanel({
 closed:orbFollowUp.flush,
 transfer:(itemId,bar)=>void inventoryAction(character=>api.orbTransfer(character,itemId,bar),()=>'Przekazano punkty do kuli.'),
 upgrade:itemId=>void inventoryAction(character=>api.orbUpgrade(character,itemId),()=>'Podniesiono jakość kuli.'),
 // Okno kuli zasłania komunikaty gry, więc dostaje wynik albo treść błędu.
 energy:async input=>{
  let receipt=null;
  await inventoryAction(async character=>{const inventory=await api.kiAction(character,input);receipt=inventory.receipt;return inventory;},()=>'',orbFollowUp.request);
  return receipt?{receipt}:{error:$('gameStatus').textContent||'Spróbuj jeszcze raz za chwilę.'};
 }});
// Komórka plecaka w markupie z main (renderInventoryGrid): inv-cell has-item quality-N.
function bagCell(item,index,tall,total){
 if(!item){const cell=document.createElement('span');cell.className='inv-cell inv-empty';cell.dataset.cell=String(index);cell.setAttribute('aria-label','Puste miejsce');placeBagCell(cell,index);return cell;}
 const cell=document.createElement('button');cell.type='button';cell.draggable=!dimmed();
 cell.className='inv-cell has-item'+(tall?' inv-tall':'')+' quality-'+qualityIndex(item.quality_id);
 cell.dataset.item=item.id;cell.setAttribute('aria-label',item.definition?.name??item.definition_id);
 const art=document.createElement('span');if(!tall)art.className='dbi-inventory-full-art';art.innerHTML=itemArtMarkup(item);cell.append(art);
 if(total>1n){const count=document.createElement('b');count.className='dbi-stack-count';count.textContent='×'+total;cell.append(count);}
 placeBagCell(cell,index,tall);
 bindTooltip(cell,item,tooltipContext);
 return cell;
}
let draggedBagItem=null,wornSlotPicked=false;
const pendingPlanOps=new Map();
// Cele dla przeciąganego planu/zwoju/czipu, wyliczone przez serwer (zielone = można użyć).
let planTargets=null;
async function loadPlanTargets(character,sourceId){
 planTargets={sourceId,ids:null};
 try{const {targets=[]}=await api.smith(character,'plans');if(planTargets?.sourceId===sourceId)planTargets.ids=new Set(targets.filter(t=>t.operations.some(o=>o.sourceId===sourceId)).map(t=>t.id));}catch{}
}
// Zastosowanie planu jak dbiApplyReinforcement / dbiApplyChangeScroll w main — bez okna potwierdzenia.
async function applyInventoryPlan(source,target){
 const reroll=['change-scroll','updating-chip','lost-change-stone'].includes(source.definition_id),chip=source.definition_id==='addition-chip',lost=source.definition_id.startsWith('lost-');
 let message='';
 await inventoryAction(async character=>{
  const key=character+':'+source.id+':'+target.id;
  const operationId=pendingPlanOps.get(key)??crypto.randomUUID();pendingPlanOps.set(key,operationId);
  let result;
  try{result=await api.smith(character,'plans','POST',{operationId,sourceItemId:source.id,targetItemId:target.id});}
  catch(error){
   if(error.status&&error.status<500)pendingPlanOps.delete(key);
   if(['plan_unavailable','plan_item_unavailable'].includes(error.message)){message=reroll?(lost?'Ten przedmiot nie ma bonusów 5-7 do zmiany.':'Ten przedmiot nie ma bonusów do zmiany.'):'Brak dostępnego miejsca na bonus.';return null;}
   throw error;
  }
  pendingPlanOps.delete(key);
  const plans=Array.isArray(lost?result.attributes?.lost:result.attributes?.plans)?(lost?result.attributes.lost:result.attributes.plans):[];
  const before=lost?(target.attributes?.lost?.length??0):(target.view?.planBonuses?.length??0);
  message=!result.success?(chip?'Nie udało się dodać bonusu. Zużyto jeden Czip dodania.':'Nie udało się dodać bonusu. Zużyto jeden Plan wzmocnień.')
   :reroll?'Przelosowano bonusy: '+plans.map(planLabel).join(' · ')+'.'
   :'Dodano bonus: '+(plans[before]?planLabel(plans[before]):planLabel(plans.at(-1)??['',0,0]))+'.';
  return api.inventory(character);
 },()=>message);
}
// Znaki: przeciągnięcie znaku, Oczyszczacza albo Zaciągnięcia energii na przedmiot (w plecaku lub założony).
const markFits=(source,target)=>!!target?.view?.marks&&canUseOnItem(source.definition_id,target.definition,target.view.marks);
// Zaciągnięcie energii: gracz wybiera, który znak wraca. Anuluj = null.
function pickMark(target){
 const dialog=document.createElement('dialog');dialog.className='trader-dialog';
 const text=document.createElement('p');text.textContent='Który znak ma wrócić do ekwipunku?';dialog.append(text);
 const choose=(label,value)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>dialog.close(value);dialog.append(b);};
 target.view.marks.forEach((mark,index)=>{if(!mark.broken)choose(mark.name+' +'+mark.level,String(index));});
 choose('Anuluj','');
 document.body.append(dialog);dialog.showModal();
 return new Promise(resolve=>dialog.addEventListener('close',()=>{dialog.remove();resolve(dialog.returnValue===''?null:Number(dialog.returnValue));},{once:true}));
}
async function applyMark(source,target){
 // Czerwony cel: nic się nie dzieje i nic się nie zużywa.
 if(!markFits(source,target))return;
 const index=source.definition_id===markSiphonId?await pickMark(target):undefined;
 if(index===null)return;
 let receipt;
 await inventoryAction(async character=>{
  const key=character+':'+source.id+':'+target.id+':'+(index??'');
  const operationId=pendingPlanOps.get(key)??crypto.randomUUID();pendingPlanOps.set(key,operationId);
  let inventory;
  try{inventory=await api.markItem(character,{itemId:source.id,targetId:target.id,operationId,...index!==undefined&&{index}});}
  catch(error){if(error.status&&error.status<500)pendingPlanOps.delete(key);throw error;}
  pendingPlanOps.delete(key);receipt=inventory.receipt;return inventory;
 },()=>!receipt?'':receipt.cleaned?'Usunięto zniszczone znaki.':receipt.extracted?'Znak wrócił do ekwipunku.':receipt.success?'Znak został osadzony.':'Nie udało się — w slocie został zniszczony znak.');
}
// Smocze Życzenie: przeciągnięte na przedmiot PvP chroni go przed spaleniem przy ulepszaniu.
// Działa tylko w Ekwipunku; panele NPC pożyczające plecak (bagGuest) go nie obsługują.
const wishWindow=createWishWindow();
let wishTargets=null;
function readWishTargets(character){
 if(wishRead?.view!==view){
  const read={view,data:api.smith(character,'upgrades')};
  read.data.catch(()=>{if(wishRead===read)wishRead=null;});
  wishRead=read;
 }
 return wishRead.data;
}
async function loadWishTargets(character){
 wishTargets={list:null};
 try{const data=await readWishTargets(character);if(wishTargets)wishTargets={list:new Map(data.items.map(entry=>[entry.id,entry])),gold:data.gold,wishes:data.wishes};}catch{}
}
const pendingWishOps=new Map();
async function applyWish(entry){
 let message='';
 await inventoryAction(async character=>{
  const key=character+':'+entry.id,operationId=pendingWishOps.get(key)??crypto.randomUUID();pendingWishOps.set(key,operationId);
  let result;
  try{result=await api.smith(character,'upgrades','POST',{itemId:entry.id,operationId,expectedQuote:entry.quoteKey,useWish:true});}
  catch(error){
   if(error.status&&error.status<500)pendingWishOps.delete(key);
   message={insufficient_gold:'Brakuje złota.',insufficient_materials:'Brakuje materiałów albo Smoczego Życzenia.',quote_changed:'Warunki ulepszenia się zmieniły. Spróbuj jeszcze raz.',wish_not_needed:'Ten przedmiot nie może się spalić.',upgrade_unavailable:'Tego przedmiotu nie można teraz ulepszyć.'}[error.message]??'Nie udało się ulepszyć: '+error.message;
   return null;
  }
  pendingWishOps.delete(key);
  message=result.success?entry.name+': ulepszenie udane, poziom +'+result.level+'. Zużyto Smocze Życzenie.':entry.name+': ulepszenie się nie udało, ale przedmiot jest bezpieczny. Zużyto Smocze Życzenie, materiały i złoto.';
  return api.inventory(character);
 },()=>message);
}
// Jedna sztuka znika od razu; przy większym stosie gracz podaje ilość.
let destroyTarget=null;
function askDestroy(item,count){
 if(count<=1n){void destroyInventoryItem(item);return;}
 destroyTarget={item,count};
 $('bagDestroyText').textContent=(item.definition?.name??item.definition_id)+' — w stosie: '+count;
 const input=$('bagDestroyQuantity');input.max=String(count);input.value='1';
 $('bagDestroyDialog').showModal();
}
$('bagDestroyMax').onclick=()=>{$('bagDestroyQuantity').value=$('bagDestroyQuantity').max;};
$('bagDestroyCancel').onclick=()=>$('bagDestroyDialog').close();
$('bagDestroyForm').onsubmit=event=>{
 event.preventDefault();
 const value=$('bagDestroyQuantity').value;
 if(busy||!destroyTarget||!/^[1-9]\d*$/.test(value)||BigInt(value)>destroyTarget.count)return;
 $('bagDestroyDialog').close();
 void destroyInventoryItem(destroyTarget.item,value,String(destroyTarget.count));
};
// „Sprzedaj” otwiera formularz targu z wybranym przedmiotem; wystawia dopiero gracz.
async function sellInventoryItem(item){
 if(busy)return;
 showPage('market','Handel');if(currentPage!=='market')return;
 document.querySelector('[data-market-tab="list"]').click();
 await refreshMarket(1);
 if(currentPage!=='market')return;
 $('marketQuantity').value='1';$('marketPrice').value='';
 $('marketItem').value=item.id;marketQuantityLimit();
}
async function destroyInventoryItem(item,quantity,expected){
 const name=(item.definition?.name??item.definition_id)+(quantity?' ×'+quantity:'');
 await inventoryAction(character=>api.destroy(character,item.id,quantity,expected).catch(e=>{if(e.message==='stack_changed'){void syncView();throw Error('stos zmienił się w międzyczasie. Spróbuj jeszcze raz.');}throw e;}),result=>'Zniszczono: '+name+(result?.receipt?.remnants?'. Szczątki znaków +'+result.receipt.remnants+'.':''));
}
// Stan przeciągania w plecaku (dbiBindSharedInventory w main).
let bagDrag=null,tabHoverTimer=null;
const bagCategory=$('bagCategory');
bagCategory.replaceChildren(new Option('Wszystkie',''),...Object.entries(itemCategoryLabels).map(([id,label])=>new Option(label,id)));
bagCategory.onchange=()=>{if(view)renderInventory();};
function renderInventory(){
 if(bagDrag||!view)return; // nie przebudowujemy plecaka w trakcie przeciągania (zakończyłoby natywny drag)
 const {inventory,profile}=view,items=inventory.items??[],loadout=$('set').value;
 capsuleWindow.sync(id());
 const status=$('eqSelection');
 const matchesCategory=item=>!bagCategory.value||(item.definition?.categories??itemCategories(item.definition_id,item.definition)).includes(bagCategory.value);
 function wear(item,slot){
  if(busy||!item||!slots.includes(slot))return;
  if(!canEquip(item,profile,loadout,slot,items)){
   status.textContent=!fitsEquipmentSet(item.definition_id,item.definition,loadout)
    ?'Ten przedmiot nie pasuje do zestawu '+(loadout==='main'?'PvM.':'PvP.')
    :items.some(row=>row.equipment_slot===wornKey(loadout,slot))
    ?'Ten slot jest zajęty. Zdejmij poprzedni przedmiot.'
    :profile.level<(item.definition?.requiredLevel??1)?'Wymagany poziom: '+item.definition.requiredLevel
    :!fitsItemRace(item.definition,profile.race_id)?'Wymagana rasa: '+allowedItemRaces(item.definition).map(raceLabel).join(', ')
    :'Ten przedmiot nie pasuje do wybranego slotu.';
   return;
  }
  $('slot').value=slot;
  void inventoryAction(character=>api.equip(character,item.id,loadout,slot),()=>'Założono: '+(item.definition?.name??item.definition_id));
 }
 const page=bagPage(items,Math.min(6,inventoryPage),inventory.capacity);inventoryPage=page.page;
 const describe=i=>(i.definition?.name??i.definition_id)+' +'+i.upgrade_level+' · '+(quality[i.quality_id]??i.quality_id)+' ×'+i.quantity;
 preserveOptions('item',[['','Wybierz przedmiot'],...page.items.filter(matchesCategory).map(i=>[i.id,describe(i)])]);
 const selected=page.items.find(i=>i.id===$('item').value);
 const bag=$('items');
 // Kliknięcie przedmiotu w plecaku (onClick w renderEquipment z main).
 function clickItem(item){
  const d=item.definition??{};
  // Przy otwartej kapsule pojedynczy klik nie zakłada, bo zaczyna dwuklik chowający przedmiot.
  if(capsuleWindow.isOpen())return;
  if(planSources.has(item.definition_id)){status.textContent=d.description||'';return;}
  if(isOpenable(item))return;
  if(!slots.includes(d.slot)){status.textContent='Tego przedmiotu nie można założyć.';return;}
  if(profile.level<(d.requiredLevel??1)){status.textContent='Wymagany poziom: '+d.requiredLevel;return;}
  if(!fitsItemRace(d,profile.race_id)){status.textContent='Wymagana rasa: '+allowedItemRaces(d).map(raceLabel).join(', ')+'.';return;}
  if(items.some(row=>row.equipment_slot===wornKey(loadout,d.slot))){status.textContent='Ten slot jest zajęty. Zdejmij poprzedni przedmiot.';return;}
  wear(item,d.slot);
 }
 function fillBag(keep=null){
  const current=bagPage(items,inventoryPage,inventory.capacity);
  const bySlot=new Map(current.items.map(i=>[i.bag_slot,i]));
  for(const child of [...bag.children])if(child!==keep&&!child.classList.contains('inv-drop-preview'))child.remove();
  for(let index=0;index<Math.min(60,inventory.capacity-current.start);index++){
   const position=current.start+index;
   if(current.covered.has(position))continue;
   const item=bySlot.get(position);
   if(keep&&item?.id===bagDrag?.item.id)continue;
   const cell=bagCell(item,index,Boolean(item)&&current.covered.has(position+6)&&isTallItem(item.definition?.slot),current.counts.get(position));
   if(item&&!matchesCategory(item)){
    cell.hidden=true;
    const occupied=document.createElement('span');
    occupied.className='inv-cell inv-empty';
    occupied.dataset.filteredItem='';
    occupied.title='Miejsce zajęte przez przedmiot z innej kategorii';
    placeBagCell(occupied,index,current.covered.has(position+6)&&isTallItem(item.definition?.slot));
    bag.append(occupied);
   }
   if(item){
    // Na ekranie dotykowym nie ma dwukliku ani prawego przycisku: dotknięcie przedmiotu do otwarcia pokazuje to samo menu („Otwórz” / „Użyj”).
    cell.onclick=e=>{if(bagDrag||busy)return;if(bagGuest)bagGuest.click?.(item);else if(!bagGuest&&matchMedia('(hover: none)').matches&&!capsuleWindow.isOpen()){if(planSources.has(item.definition_id))status.textContent=item.definition?.description||'';cell.oncontextmenu(e);}else clickItem(item);};
    bagGuest?.decorate?.(cell,item);
    const open=(row,quantity=1)=>{
     if(row.definition_id===boxId){if(bagGuest){status.textContent='Skrzyni użyjesz w Postać → Ekwipunek.';return;}useBox(row);return;}
     if(row.definition_id===capsuleItemId){if(bagGuest){status.textContent='Kapsułę otworzysz w Postać → Ekwipunek.';return;}void capsuleWindow.toggle(id()).catch(()=>{status.textContent='Nie udało się otworzyć kapsuły.';});return;}
     // „Użyj” na miniaturowych kulach prowadzi do karty, w której wypowiada się życzenie.
     if(row.definition_id==='miniaturowe-smocze-kule'){dragonPanel.showMini();showPage('dragon-balls','Smocze kule');return;}
     if(!row.definition?.usable){status.textContent=row.definition_id.startsWith('zen-bean-')?'Fasolkę odnawiającą HP lub KI można użyć podczas trwającej walki.':'Ten przedmiot nie ma jeszcze określonej zawartości.';return;}
     void openRow(row,quantity);
    };
    cell.ondblclick=e=>{e.preventDefault();if(bagDrag||busy||bagGuest?.dblclick?.(item))return;if(capsuleWindow.isOpen()&&item.definition_id!==capsuleItemId)void capsuleWindow.deposit(item.id);else if(isOpenable(item))open(item);};
    cell.oncontextmenu=e=>itemActions(e,item,{open,equip:!bagGuest&&slots.includes(item.definition?.slot)&&!isOpenable(item)?()=>clickItem(item):null,upgrade:!bagGuest&&item.orb?row=>orbPanel.open(row):null,preview:item.box?characterBox.preview:null,sell:!bagGuest&&item.sellable?row=>void sellInventoryItem(row):null,count:current.counts.get(position),destroy:[capsuleItemId,boxId,'kolekcjoner-gwiazd'].includes(item.definition_id)?null:row=>askDestroy(row,current.counts.get(position))});
    cell.ondragstart=e=>{
     if(busy){e.preventDefault();return;}
     const r=cell.getBoundingClientRect();
     bagDrag={item,cell,offset:{x:e.clientX-r.left,y:e.clientY-r.top},completed:false};draggedBagItem=item.id;setDragging(true);markEquipTargets(item);
     e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-dbo-item',item.id);setItemDragImage(e,cell);
     const wishDrag=item.definition_id===WISH_ID&&currentPage==='inventory'&&!bagGuest;
     if(planSources.has(item.definition_id)||wishDrag||isMarkTool(item.definition_id)&&!bagGuest){
      if(bagCategory.value){
       bagCategory.value='';
       for(const hidden of bag.querySelectorAll('.inv-cell[hidden]'))hidden.hidden=false;
       for(const placeholder of bag.querySelectorAll('[data-filtered-item]'))placeholder.remove();
      }
      if(wishDrag)void loadWishTargets(id());else if(planSources.has(item.definition_id))void loadPlanTargets(id(),item.definition_id);
     }
    };
    cell.ondragend=event=>{
     const parked=cell.dataset.parked==='1',done=bagDrag?.completed;
     clearEquipTargets();clearPlanHighlight();clearTabHover();wishWindow.hide();wishTargets=null;bagDrag=null;draggedBagItem=null;setDragging(false);planTargets=null;
     document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'));
     preview.hidden=true;preview.classList.remove('invalid');
     if(parked&&!done){renderInventory();if(event.dataTransfer?.dropEffect==='none')status.textContent='Przeciąganie anulowane — przedmiot pozostał na swoim miejscu.';}
    };
   }
   bag.append(cell);
  }
  bag.append(preview);
 }
 // Nakładka podglądu docelowej kratki (1 lub 2 kratki), liczona z geometrii siatki.
 const preview=bag.querySelector('.inv-drop-preview')??Object.assign(document.createElement('div'),{className:'inv-drop-preview',hidden:true});
 let highlighted=null,proposed=null;
 // Podczas przeciągania sprzętu podświetlamy pola, na które można go założyć (typ, zestaw PvM/PvP, poziom, rasa, wolne miejsce); zestaw, do którego pasuje, podpowiada zakładka.
 function markEquipTargets(item){
  const d=item.definition;if(!d||!slots.includes(d.slot)||isOpenable(item))return;
  const cells=[...document.querySelectorAll('.eq-slot[data-slot]')];
  for(const cell of cells){const ok=canEquip(item,profile,loadout,cell.dataset.slot,items);cell.classList.toggle('drop-ready',ok);cell.classList.toggle('drop-invalid',!ok);}
  if(!cells.some(c=>c.classList.contains('drop-ready'))){
   for(const other of ['main','pvp'])if(other!==loadout&&fitsEquipmentSet(item.definition_id,d,other))for(const tab of document.querySelectorAll('[data-loadout="'+other+'"]'))tab.classList.add('drop-ready');
  }
 }
 function clearEquipTargets(){for(const x of document.querySelectorAll('.drop-ready,.drop-invalid'))x.classList.remove('drop-ready','drop-invalid');}
 function clearPlanHighlight(){if(highlighted)delete highlighted.dataset.reinforcementTarget;highlighted=null;}
 function geometry(){const r=bag.getBoundingClientRect(),style=getComputedStyle(bag);const gap=parseFloat(style.columnGap)||4,rowGap=parseFloat(style.rowGap)||4;const width=(r.width-gap*5)/6,rowHeight=(r.height-rowGap*9)/10;return {r,width,rowHeight,rowGap,stepX:width+gap,stepY:rowHeight+rowGap};}
 function destination(e){const g=geometry(),tall=isTallItem(bagDrag.item.definition?.slot);const col=Math.max(0,Math.min(5,Math.round((e.clientX-g.r.left-bagDrag.offset.x)/g.stepX))),row=Math.max(0,Math.min(tall===3?7:tall?8:9,Math.round((e.clientY-g.r.top-bagDrag.offset.y)/g.stepY)));return {cell:row*6+col,col,row,tall,g};}
 function validCell(cell,tall){const start=(inventoryPage-1)*60,{used}=bagOccupancy(items.filter(i=>Number.isSafeInteger(i.bag_slot)&&i.bag_slot>=start&&i.bag_slot<start+60&&i.bag_slot!==bagDrag.item.bag_slot),inventory.capacity);return cell>=0&&cell<60&&(!tall||cell<54)&&rightSection(start+cell)&&fitsBag(used,start+cell,tall,inventory.capacity);}
 function rightSection(position){return inBagSection(position,isMaterialItem(bagDrag.item.definition_id,bagDrag.item.definition),inventory.capacity);}
 function planCell(e){if(!bagDrag||!(planSources.has(bagDrag.item.definition_id)||isMarkTool(bagDrag.item.definition_id)&&!bagGuest||bagDrag.item.definition_id===WISH_ID&&!bagGuest))return null;const cell=e.target.closest?.('.inv-cell[data-item]');return cell&&cell.dataset.item!==bagDrag.item.id?cell:null;}
 bag.ondragover=e=>{
  if(!bagDrag)return;
  e.preventDefault();e.dataTransfer.dropEffect='move';
  const target=planCell(e);
  if(target!==highlighted){clearPlanHighlight();wishWindow.hide();if(target){const row=items.find(i=>i.id===target.dataset.item);
   if(bagDrag.item.definition_id===WISH_ID){
    const entry=wishTargets?.list?.get(row?.id);target.dataset.reinforcementTarget=entry?.pvp?'valid':'invalid';
    if(entry)wishWindow.open(entry,{gold:wishTargets.gold,wishes:wishTargets.wishes,anchor:target});
   }else if(isMarkTool(bagDrag.item.definition_id))target.dataset.reinforcementTarget=markFits(bagDrag.item,row)?'valid':'invalid';
   else target.dataset.reinforcementTarget=row?.definition?.stackable===false&&(planTargets?.ids?planTargets.ids.has(row.id):true)?'valid':'invalid';
   highlighted=target;}}
  if(target){preview.hidden=true;proposed=null;return;}
  const {cell,col,row,tall,g}=destination(e),valid=validCell(cell,tall);proposed=cell;
  preview.hidden=false;preview.classList.toggle('invalid',!valid);
  Object.assign(preview.style,{left:col*g.stepX+'px',top:row*g.stepY+'px',width:g.width+'px',height:(g.rowHeight*(tall?2:1)+g.rowGap*(tall?1:0))+'px'});
  preview.setAttribute('aria-label',valid?'Wolne miejsce':'Miejsce zajęte');
 };
 bag.ondragleave=e=>{const r=bag.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){clearPlanHighlight();preview.hidden=true;proposed=null;}};
 bag.ondrop=e=>{
  if(!bagDrag)return;
  e.preventDefault();e.stopPropagation();
  const target=planCell(e),drag=bagDrag;clearPlanHighlight();
  if(target){
   if(target.dataset.reinforcementTarget==='invalid')return;
   const row=items.find(i=>i.id===target.dataset.item);drag.completed=true;preview.hidden=true;wishWindow.hide();
   if(drag.item.definition_id===WISH_ID){const entry=wishTargets?.list?.get(row?.id);if(entry)void applyWish(entry);return;}
   if(row)void(isMarkTool(drag.item.definition_id)?applyMark:applyInventoryPlan)(drag.item,row);return;
  }
  bag.ondragover(e);
  const cell=proposed,tall=isTallItem(drag.item.definition?.slot);drag.completed=true;preview.hidden=true;proposed=null;
  if(cell!==null&&validCell(cell,tall)){const page=inventoryPage;void inventoryAction(character=>api.move(character,drag.item.id,(page-1)*60+cell),()=>'Przesunięto przedmiot na kartę '+page+'.');}
  else status.textContent=cell!==null&&!rightSection((inventoryPage-1)*60)?bagSectionText:'Nie można umieścić przedmiotu tutaj. Wymagane są wolne kratki.';
 };
 function clearTabHover(){clearTimeout(tabHoverTimer);tabHoverTimer=null;$('bagTabs').querySelectorAll('.inv-tab').forEach(b=>b.classList.remove('tab-loading'));}
 // Przytrzymanie przedmiotu nad zakładką przełącza kartę (650 ms), bez przerywania przeciągania.
 function switchTabDuringDrag(number){
  if(!bagDrag||inventoryPage===number)return;
  clearPlanHighlight();inventoryPage=number;
  $('bagTabs').querySelectorAll('.inv-tab').forEach(b=>b.classList.toggle('active',Number(b.dataset.tab)===number));
  const source=bagDrag.cell;source.dataset.parked='1';source.style.cssText+=';position:absolute;left:-9999px;top:-9999px;opacity:0;pointer-events:none';
  fillBag(source);preview.hidden=true;proposed=null;
  status.textContent='Karta '+number+' — wybierz wolne miejsce i upuść przedmiot.';
 }
 bag.__switchTab=switchTabDuringDrag;bag.__clearTabHover=clearTabHover;
 fillBag();
 const eq=$('equippedItems');eq.replaceChildren();
 const worn=items.filter(i=>i.equipment_slot?.startsWith(loadout+':')||i.equipment_slot===wornKey(loadout,'energia'));
 orbPanel.sync(items);
 $('wornCount').textContent=worn.length+' / '+slots.length+' założonych przedmiotów · '+(loadout==='main'?'PvM':'PvP');
 for(const button of document.querySelectorAll('[data-loadout]')){
  const active=button.dataset.loadout===loadout;
  button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));button.disabled=dimmed();
  button.onclick=()=>{$('set').value=button.dataset.loadout;renderInventory();};
 }
 for(const slot of slots){
  const item=worn.find(i=>i.equipment_slot===wornKey(loadout,slot)),caption=equipmentNames[slot]??slot;
  const mismatch=item&&!fitsEquipmentSet(item.definition_id,item.definition,loadout);
  const cell=wornItemCell(item,slot,item?describe(item)+(mismatch?' — nieaktywne w tym zestawie. Kliknij, aby zdjąć.':''):caption+' — puste');
  cell.classList.toggle('active',wornSlotPicked&&$('slot').value===slot);
  cell.setAttribute('aria-pressed',String(wornSlotPicked&&$('slot').value===slot));
  cell.onclick=event=>{
   $('slot').value=slot;wornSlotPicked=true;
   if(!item){status.textContent='Pusty slot: '+caption;renderInventory();return;}
   // Na ekranie dotykowym dotknięcie otwiera menu („Zdejmij”, przy kuli też „Ulepsz”).
   if(matchMedia('(hover: none)').matches){cell.oncontextmenu(event);return;}
   takeOff();
  };
  const takeOff=()=>void inventoryAction(character=>api.unequip(character,loadout,slot),()=>'Zdjęto: '+(item.definition?.name??item.definition_id));
  if(item)cell.oncontextmenu=e=>itemActions(e,item,{unequip:takeOff,upgrade:item.orb?row=>orbPanel.open(row):null});
  // Upuszczenie na slot postaci zakłada przedmiot (jak w main): pasujący typ i wolny slot.
  cell.ondragover=event=>{
   const dragged=bagDrag?.item;
   if(!busy&&dragged&&isMarkTool(dragged.definition_id)){
    event.preventDefault();event.dataTransfer.dropEffect='move';cell.classList.add(markFits(dragged,item)?'drop-ready':'drop-invalid');return;
   }
   if(busy||!dragged||!canEquip(dragged,profile,loadout,slot,items))return;
   event.preventDefault();event.dataTransfer.dropEffect='move';cell.classList.add('drop-target');
  };
  cell.ondragleave=()=>cell.classList.remove('drop-target','drop-ready','drop-invalid');
  cell.ondrop=event=>{
   event.preventDefault();event.stopPropagation();cell.classList.remove('drop-target');
   const dragged=bagDrag?.item;if(bagDrag)bagDrag.completed=true;
   if(!dragged)return;
   if(isMarkTool(dragged.definition_id)){cell.classList.remove('drop-ready','drop-invalid');void applyMark(dragged,item);return;}
   if(dragged.definition?.slot!==slot){status.textContent='Ten przedmiot nie pasuje do wybranego slotu.';return;}
   if(profile.level<(dragged.definition?.requiredLevel??1)){status.textContent='Wymagany poziom: '+dragged.definition.requiredLevel;return;}
   if(!fitsItemRace(dragged.definition,profile.race_id)){status.textContent='Wymagana rasa: '+allowedItemRaces(dragged.definition).map(raceLabel).join(', ')+'.';return;}
   if(item){status.textContent='Slot jest zajęty.';return;}
   wear(dragged,slot);
  };
  eq.append(cell);
 }
 const equipped=items.find(i=>i.equipment_slot===wornKey($('set').value,$('slot').value));
 const detail=selected??equipped;
 lines('itemDetail',detail?[describe(detail),detail.definition?.description??'', 'Wymagany poziom: '+(detail.definition?.requiredLevel??1),...(allowedItemRaces(detail.definition).length?['Wymagana rasa: '+allowedItemRaces(detail.definition).map(raceLabel).join(', ')]:[])]:['Wybierz przedmiot.']);
 $('bagPage').textContent='Strona '+page.page+' / '+page.maxPage;
 // Plecak jak w głównej wersji gry: sześć stałych zakładek I–VI.
 const roman=['I','II','III','IV','V','VI'];
 $('bagTabs').replaceChildren(...Array.from({length:Math.min(6,page.maxPage)},(_,offset)=>{
  const number=offset+1,button=document.createElement('button');
  button.type='button';button.className='inv-tab'+(number===page.page?' active':'');
  button.textContent=roman[offset];button.setAttribute('aria-label','Strona '+number);
  button.title=number>3?'Zakładka na materiały':'Zakładka na przedmioty poza materiałami';
  button.setAttribute('aria-pressed',String(number===page.page));button.disabled=dimmed();button.dataset.tab=String(number);
  button.onclick=()=>{if(bagDrag)return;inventoryPage=number;renderInventory();$('bagTabs').children[offset]?.focus();};
  button.ondragenter=e=>{if((!bagDrag&&!draggedFromStore())||inventoryPage===number)return;e.preventDefault();bag.__clearTabHover();button.classList.add('tab-loading');tabHoverTimer=setTimeout(()=>{bag.__clearTabHover();if(bagDrag)bag.__switchTab(number);else{inventoryPage=number;renderInventory();}},650);};
  button.ondragover=e=>{if(!bagDrag&&!draggedFromStore())return;e.preventDefault();e.dataTransfer.dropEffect='move';};
  button.ondragleave=e=>{if(!button.contains(e.relatedTarget))bag.__clearTabHover();};
  button.ondrop=e=>{if(bagDrag){e.preventDefault();bag.__clearTabHover();}};
  return button;
 }));
 $('bagSlot').max=inventory.capacity;
 bagGuest?.changed?.();
 $('bagPrev').disabled=dimmed()||page.page===1;$('bagNext').disabled=dimmed()||page.page===page.maxPage;
 $('move').disabled=dimmed()||!selected;
 $('openItem').textContent=selected?.definition?.slot==='tytul'?'Odblokuj':selected?.definition?.food?'Zjedz':selected?.definition?.read?'Przeczytaj':selected?.definition?.use?'Użyj':'Otwórz';$('openItem').hidden=!selected?.definition?.usable;$('openItem').disabled=dimmed()||!selected?.definition?.usable;
 $('equip').disabled=dimmed()||!canEquip(selected,profile,$('set').value,$('slot').value,items);
 $('unequip').disabled=dimmed()||!equipped;
}
function renderActivityClock(){
 const t=view?.training,s=view?.spirit?.session;
 $('trainingClock').textContent=t?(t.ready?'00:00:00':formatRemaining(remainingSeconds(t.ends_at))):'';
 $('trainingProgress').hidden=!t;
 if(t){const start=new Date(t.starts_at).getTime(),end=new Date(t.ends_at).getTime();$('trainingProgress').value=end>start?Math.max(0,Math.min(1,(Date.now()-start)/(end-start))):0;}
 $('spiritClock').textContent=s?.status==='active'?'Pozostały czas: '+formatRemaining(remainingSeconds(s.ends_at)):'Pozostały czas: —';
}
let selectedCombatAction=null,techniqueCatalog=null;
const combatSkillNames={ogluszenie:'Ogłuszający Cios',bron:'Mistrz obrony',uderzenie:'Uderzenie KI',krwawe:'Krwawe Uderzenie'};
// [T-009][T-011] Umiejętności drzewka: nazwa i ikona węzła.
const treeSkillArt={zap:['Porażenie KI','04'],drain:['Wyssanie KI','10'],overload:['Przeładowanie KI','16'],wave:['Fala Uderzeniowa','04','end'],regen:['Regeneracja','10','end'],charge:['Ostatni Szturm','16','end'],crush:['Miażdżący Cios','04','str'],daze:['Przytłoczenie','10','str'],rage:['Szał','16','str'],strike:['Błyskawiczny Cios','04','spd'],confuse:['Dezorientacja','10','spd'],perfect:['Nienaganny Unik','16','spd'],mirror:['Obrócona Siła','04','int'],stance:['Dumna Postawa','10','int'],paralyze:['Paraliż','16','int']};
function combatArt(action){
 if(action.startsWith('tree:')){
  const img=document.createElement('img');img.alt='';img.draggable=false;const [,node,path='ki']=treeSkillArt[action.slice(5)];img.src='/engine-art/ui/rebirth/'+path+'-'+node+'.webp';
  img.onerror=()=>img.remove();return img;
 }
  if(action.startsWith('gather:'))action='tech:'+action.slice(7);
 if(action.startsWith('tech:')){
  const known=[...(techniqueCatalog?.techniques??[]),...(techniqueCatalog?.transformations??[]),...(layout?.techniques??[])];
  const t=known.find(t=>'tech:'+t.id===action);
  return techniqueImage(t??{id:action.slice(5),level:1});
 }
 if(!action.startsWith('skill:'))return null;
 const img=document.createElement('img');img.alt='';img.draggable=false;img.src='/engine-art/skills/'+action.slice(6)+'.png';
 img.onerror=()=>img.remove();return img;
}
// Karta przemiany (Kaioken) według makiety: opis, koszt KI i % HP, efekty, czas, cooldown, obrażenia zwrotne, wymagania, Użyj i Ulepsz.
function transformationCard(t,knownParticles,unsaved){
 const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const line=(label,value,state)=>{const r=mk('div','tech-line'+(state?' '+state:''));r.append(mk('span','',label),mk('strong','',value));return r;};
 const lv=t.current,fmt=n=>String(n).replace('.',','),span=m=>m%60===0?m/60+'h':m+' min';
 const card=mk('article','tech-card'),art=mk('div','tech-art'),body=mk('div','tech-body'),head=mk('div','tech-head'),cols=mk('div','tech-cols'),info=mk('div','tech-info'),req=mk('div','tech-req');
 art.append(techniqueImage(t));
 // Forma bez ulepszeń (upgrades: []) nie ma poziomów; forma z pulą ma „Ulepsz” tylko, gdy są ulepszenia poziomów.
 const leveled=!!t.upgrade||!t.pool&&t.upgrades?.length!==0;
 head.append(mk('h3','',t.name));if(leveled)head.append(mk('span','tech-level','Poziom '+t.level+'/5'));
 if(t.description){const d=mk('div','tech-line tech-desc');d.append(mk('span','','Opis'),mk('p','',t.description));info.append(d);}
 info.append(line('Koszt użycia techniki',(lv.costKiPct?fmt(lv.costKiPct)+'% maks. KI':displayNumber(lv.costKi)+' KI')+' oraz -'+fmt(lv.costHpPct)+'% aktualnego HP'));
 const effect=mk('div','tech-line');effect.append(mk('strong','','Zwiększenie wszystkich statystyk x'+fmt(t.pool?formPoolMultiplier(t.pool):lv.statMultiplier)+' / Zwiększa obrażenia o '+fmt(lv.damagePct)+'%'));info.append(effect);
 for(const [label,effects] of [['Efekty PvM',lv.pvmEffects],['Efekty PvP',lv.effects]])if(effects)info.append(line(label,describeEffects(effects).join('; ')));
 info.append(line('Czas trwania techniki',span(lv.durationMinutes)+' / '+lv.durationRounds+' tur'),line('Odnowienie','0 / '+lv.cooldownRounds+' tur'),line('Obrażenia zwrotne','Każde kolejne użycie w walce mnoży korzyści oraz koszty użycia x'+fmt(lv.backlashMultiplier)));
 const status=mk('div','tech-status');status.setAttribute('role','status');
 const use=mk('button','tech-use',t.active?'Wyłącz':'Użyj');use.type='button';
 if(t.active&&t.activeUntil){const left=Math.max(0,Math.ceil((new Date(t.activeUntil)-Date.now())/60000));status.textContent='Aktywna w PvM jeszcze około '+left+' min.';}
 use.disabled=dimmed()||techniqueCatalog?.character!==id();
 use.onclick=()=>void run(async()=>{await api.setTransformation(id(),t.id,t.active?'deactivate':'activate');await refresh();await loadCombatAndTechniques();void refreshQuickSlots(true);},true);
 const button=mk('button','tech-upgrade','Ulepsz');button.type='button';
 if(t.upgrade){
  const q=t.upgrade;
  req.append(mk('h4','','Wymagania na awans'));
  if(q.divineKi)req.append(line('Boska KI',displayNumber(q.divineKi),q.reason==='required_divine_ki'?'is-missing':''));req.append(line('Statystyka KI',displayNumber(q.kiStat),q.reason==='required_ki'?'is-missing':''),line('Poziom postaci',String(q.level),['required_level','rebirth_required'].includes(q.reason)?'is-missing':''),line('Złoto',q.gold.toLocaleString('pl-PL'),q.reason==='insufficient_gold'?'is-missing':''));
  for(const [particleId,cost] of Object.entries(q.particles??{})){const def=knownParticles.find(p=>p.id===particleId);req.append(line(def?.name??particleId,Number(cost).toLocaleString('pl-PL')+' (masz '+displayNumber(def?.amount??0)+')',BigInt(def?.amount??0)<BigInt(cost)?'is-missing':''));}
  button.disabled=dimmed()||unsaved||techniqueCatalog?.character!==id()||!techniqueCatalog?.revisionId;
  const reason=({rebirth_required:'Wymagane odrodzenie.',required_level:'Wymagany poziom postaci: '+q.level+'.',required_ki:'Za niska statystyka KI.',required_divine_ki:'Za niska Boska KI.',insufficient_gold:'Za mało złota.',insufficient_particles:'Za mało cząsteczek.'})[q.reason]??'Nie można teraz ulepszyć techniki.';
  button.onclick=()=>{if(!q.available){status.textContent=reason;return;}void run(async()=>{await api.upgradeTechnique(id(),t.id,t.level,techniqueCatalog?.revisionId);await refresh();await loadCombatAndTechniques();void refreshParticles(true);},true);};
 }else if(leveled){req.append(mk('h4','','Poziom maksymalny'),mk('p','','Osiągnięto poziom 5/5.'));button.disabled=true;}
 const actions=mk('div','tech-actions');actions.append(use);if(leveled)actions.append(button);req.append(status,actions);
 cols.append(info,req);body.append(head,cols);if(t.pool)body.append(formPoolPanel(t,knownParticles,unsaved));card.append(art,body);return card;
}
const formPoolMultiplier=pool=>{const b=pool.bonuses.find(b=>b.id==='stats');return Math.max(1,Math.round((b?.level??0)*(b?.step??0)*100)/100);};
// [43a] Pula bonusów formy: poziom, obecna wartość i zakup następnego poziomu z kosztem w walucie formy.
function formPoolPanel(t,knownParticles,unsaved){
 const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const pool=t.pool,currency=knownParticles.find(p=>p.id===pool.particleId),name=currency?.name??pool.particleId;
 const box=mk('section','tech-pool'),head=mk('h4','',pool.name),list=mk('ul');
 head.append(mk('span','tech-pool-wallet',name+': '+displayNumber(currency?.amount??0)));
 for(const b of pool.bonuses){
  const row=mk('li'),value=b.level?'+'+String(Math.round(b.level*b.step*100)/100).replace('.',',')+b.unit:'—';
  const text=mk('div');text.append(mk('strong','',b.name),mk('small','','Poziom '+b.level+'/'+b.maxLevel+' · '+value));row.append(text);
  const action=mk('div','tech-pool-buy');
  if(b.reason==='bonus_unavailable')action.append(mk('small','','Jeszcze niedostępne'));
  else if(b.cost===null)action.append(mk('small','','Maksymalny poziom'));
  else{
   const button=mk('button','tech-upgrade',b.level?'Ulepsz':'Odblokuj');button.type='button';
   button.disabled=dimmed()||unsaved||b.reason!==null||techniqueCatalog?.character!==id()||!techniqueCatalog?.revisionId;
   button.setAttribute('aria-label',button.textContent+': '+b.name+', koszt '+b.cost+' '+name);
   button.onclick=()=>void run(async()=>{await api.buyFormBonus(id(),t.id,b.id,b.level,techniqueCatalog?.revisionId);await refresh();await loadCombatAndTechniques();void refreshParticles(true);},true);
   action.append(mk('small',b.reason==='insufficient_particles'?'is-missing':'',displayNumber(b.cost)+' × '+name),button);
  }
  row.append(action);list.append(row);
 }
 box.append(head,list);return box;
}
function renderLayout(){
 const loaded=layout?.character===id()&&layout.mode===$('layoutMode').value;
 const unsaved=!!layout?.dirty&&!busy;
 $('layoutMode').disabled=dimmed()||unsaved;
 for(const button of document.querySelectorAll('[data-layout-mode]')){
  button.disabled=dimmed()||unsaved;
  button.setAttribute('aria-pressed',String(button.dataset.layoutMode===$('layoutMode').value));
 }
 $('techniqueRefresh').disabled=dimmed()||!id()||unsaved;
 $('layoutSave').disabled=dimmed()||!loaded||!layout.dirty;
 $('layoutSave').hidden=busy||!loaded||!layout.dirty;
 if(!loaded){for(const key of ['layoutRounds','layoutTechniques','combatTechniqueSources','combatSkillSources'])$(key).replaceChildren();$('layoutTechniques').textContent='Wczytaj techniki.';return;}
 const {techniques,skills,moves}=layout;
 const catalog=techniqueCatalog?.character===id()?techniqueCatalog.techniques:techniques;
 // Karty technik w układzie z głównej wersji gry.
 const techniqueDescriptions={fala_uderzeniowa:'Technika wymyślona przez Genialnego Żółwia. Wysyła falę skompresowanej KI, zadając wysokie obrażenia.'};
 const para=(label,value,className)=>{const p=document.createElement('p');if(className)p.className=className;if(label){const b=document.createElement('strong');b.textContent=label;p.append(b,' ');}p.append(value);return p;};
 const knownParticles=techniqueCatalog?.character===id()?techniqueCatalog.particles??[]:[];
 $('layoutTechniques').replaceChildren(...catalog.map(t=>{
  // Karta techniki: grafika po lewej, po prawej parametry, wymagania na awans (także w cząsteczkach) i przycisk Ulepsz.
  const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const line=(label,value,state)=>{const r=mk('div','tech-line'+(state?' '+state:''));r.append(mk('span','',label),mk('strong','',value));return r;};
  const card=mk('article','tech-card'),art=mk('div','tech-art'),body=mk('div','tech-body'),head=mk('div','tech-head'),cols=mk('div','tech-cols'),info=mk('div','tech-info'),req=mk('div','tech-req');
  const img=combatArt('tech:'+t.id);if(img)art.append(img);
  head.append(mk('h3','',t.name),mk('span','tech-level','Poziom '+t.level+'/5'));
  const rounds=t.cooldownRounds??13;
  const description=t.description??(Object.hasOwn(techniqueDescriptions,t.id)?techniqueDescriptions[t.id]:undefined);if(description){const d=mk('div','tech-line tech-desc');d.append(mk('span','','Opis'),mk('p','',description));info.append(d);}
  info.append(line('Koszt użycia techniki',t.costKiPct?String(t.costKiPct).replace('.',',')+'% maks. KI':displayNumber(t.cost)+' pkt KI (Many)'),...(t.shots?[line(t.id==='dzialo_ki'?'Liczba laserów KI':'Liczba ciosów serii',String(t.shots))]:[]),line('Obrażenia techniki (bazowe)',displayNumber(t.baseDamage)+' pkt'),line('Odnowienie',displayNumber(t.cooldownMs/1000)+' s / '+rounds+' tur'),line(t.shots&&t.id==='dzialo_ki'?'Obrażenia pierwszego lasera':'Obrażenia techniki',t.baseDamage===0&&t.effects?'bez ciosu':t.effectiveDamage==null?'—':displayNumber(t.effectiveDamage)+' pkt'));
  for(const text of describeEffects(t.effects)){const [label,...value]=text.split(': ');info.append(line(label,value.join(': ')||'tak'));}
  if(Object.keys(t.effects??{}).some(key=>effectDefs[key]?.timed))info.append(line('Czas (tury)',String(t.durationRounds)));
  const status=mk('div','tech-status');status.setAttribute('role','status');
  const button=mk('button','tech-upgrade','Ulepsz');button.type='button';
  if(t.upgrade){
   const q=t.upgrade;
   req.append(mk('h4','','Wymagania na awans do poziomu '+q.to));
   if(q.divineKi)req.append(line('Boska KI',displayNumber(q.divineKi),q.reason==='required_divine_ki'?'is-missing':''));req.append(line('Statystyka KI',displayNumber(q.kiStat),q.reason==='required_ki'?'is-missing':''),line('Poziom postaci',String(q.level),['required_level','rebirth_required'].includes(q.reason)?'is-missing':''),line('Złoto',q.gold.toLocaleString('pl-PL'),q.reason==='insufficient_gold'?'is-missing':''));
   for(const [particleId,cost] of Object.entries(q.particles??{})){const def=knownParticles.find(p=>p.id===particleId);req.append(line(def?.name??particleId,Number(cost).toLocaleString('pl-PL')+' (masz '+displayNumber(def?.amount??0)+')',BigInt(def?.amount??0)<BigInt(cost)?'is-missing':''));}
   button.disabled=dimmed()||unsaved||techniqueCatalog?.character!==id()||!techniqueCatalog?.revisionId;
   const reason=({rebirth_required:'Wymagane odrodzenie.',required_level:'Wymagany poziom postaci: '+q.level+'.',required_ki:'Za niska statystyka KI.',required_divine_ki:'Za niska Boska KI.',insufficient_gold:'Za mało złota.',insufficient_particles:'Za mało cząsteczek.'})[q.reason]??'Nie można teraz ulepszyć techniki.';
   button.onclick=()=>{if(!q.available){status.textContent=reason;return;}void run(async()=>{await api.upgradeTechnique(id(),t.id,t.level,techniqueCatalog?.revisionId);await refresh();await loadCombatAndTechniques();void refreshParticles(true);},true);};
  }else{req.append(mk('h4','','Poziom maksymalny'),mk('p','','Osiągnięto poziom 5/5.'));button.disabled=true;}
  req.append(status,button);cols.append(info,req);body.append(head,cols);card.append(art,body);return card;
 }));
// [49] Techniki poznane z ksiąg, jeszcze zablokowane.
 const lockedList=techniqueCatalog?.character===id()?techniqueCatalog.locked??[]:[];
 $('layoutTechniques').append(...lockedList.map(t=>{
  const mk=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const line=(label,value)=>{const r=mk('div','tech-line');r.append(mk('span','',label),mk('strong','',value));return r;};
  const card=mk('article','tech-card tech-locked'),art=mk('div','tech-art'),body=mk('div','tech-body'),head=mk('div','tech-head');
  art.append(techniqueImage({id:t.id,level:1}));head.append(mk('h3','',t.name),mk('span','tech-level','Zablokowana'));body.append(head);
  if(t.description){const d=mk('div','tech-line tech-desc');d.append(mk('span','','Opis'),mk('p','',t.description));body.append(d);}
  body.append(line('Udane czytania Księgi rozwoju',t.successes+'/'+t.reads),line('Szansa następnego czytania',String(t.chancePct).replace('.',',')+'%'),line('Dzisiejsze czytanie',t.readToday?'wykorzystane':'dostępne'));
  card.append(art,body);return card;
 }));
 if(!catalog.length&&!lockedList.length){const empty=document.createElement('div');empty.className='dbi-tech-empty';empty.textContent='Nie masz jeszcze odblokowanych technik bojowych';$('layoutTechniques').replaceChildren(empty);}
 // Techniki pasywne (przemiany, np. Kaioken): osobne karty z przyciskiem Użyj (PvM) i Ulepsz; w PvP wstawia się je w układ walki.
 {let passive=$('passiveTechniques');if(!passive){passive=document.createElement('div');passive.id='passiveTechniques';passive.className='dbi-passive-techniques';$('layoutTechniques').after(passive);}
  const list=techniqueCatalog?.character===id()?techniqueCatalog.transformations??[]:[];
  passive.hidden=!list.length;passive.replaceChildren(...list.map(t=>transformationCard(t,knownParticles,unsaved)));}
 const formsHost=$('techniquesFormsHost');if(id()&&formsHost.dataset.character!==id()){formsHost.replaceChildren();worldForms.panel(formsHost,id());formsHost.dataset.character=id();}
 // Technika ze Zbieraniem energii to jeden kafel i dwa ruchy.
 const actions=[...techniques.flatMap(t=>t.effects?.gather?[{id:'gather:'+t.id,name:'Zbieranie: '+t.name,short:'Zbieranie energii',tile:t},{id:'tech:'+t.id,name:t.name,short:'Użycie',tile:t}]:[{id:'tech:'+t.id,name:t.name}]),...skills.map(s=>({id:'skill:'+s.id,name:combatSkillNames[s.id]??s.id})),...(layout.tree??[]).map(s=>({id:'tree:'+s.id,name:treeSkillArt[s.id][0]}))];
 const lookup=new Map(actions.map(x=>[x.id,x]));
 if(!lookup.has(selectedCombatAction))selectedCombatAction=null;
 function markBlocked(action){
  [...$('layoutRounds').children].forEach((button,index)=>{
   const blocked=action!=null&&!canPlaceCombatMove(moves,index,action,techniques);
   button.classList.toggle('dbi-combat-blocked',blocked);
   button.setAttribute('aria-disabled',String(blocked));
  });
 }
 let draggedAction=null;
 function assign(index,action){
  if(busy||!loaded||layout.dirty||moves[index]===action||action!==null&&!lookup.has(action))return;
  if(!canPlaceCombatMove(moves,index,action,techniques)){
   $('combatFeedback').textContent='Ta zdolność nie jest jeszcze gotowa w tym ruchu.';return;
  }
  const previous=layout.moves;
  layout.moves=previous.map((move,i)=>i===index?action:move);
  layout.dirty=true;
  $('combatFeedback').textContent='Zapisywanie ruchu '+(index+1)+'…';
  void saveCombatMoves(previous);
 }
 for(const [target,skill] of [['combatTechniqueSources',false],['combatSkillSources',true]]){
  const host=$(target);host.replaceChildren();let tile=null;
  for(const action of actions.filter(a=>/^(?:skill|tree):/.test(a.id)===skill)){
   const button=document.createElement('button');button.type='button';button.className='dbi-combat-source';button.disabled=dimmed();button.draggable=!dimmed();button.setAttribute('aria-pressed',String(selectedCombatAction===action.id));
   const img=action.tile?null:combatArt(action.id);if(img)button.append(img);const span=document.createElement('span');span.textContent=action.short??action.name;button.append(span);
   if(action.short)button.setAttribute('aria-label',action.tile.name+': '+action.short);
   button.onclick=()=>{selectedCombatAction=selectedCombatAction===action.id?null:action.id;renderLayout();};
   button.ondragstart=e=>{draggedAction=action.id;markBlocked(draggedAction);e.dataTransfer.setData('application/x-dbo-combat',action.id);e.dataTransfer.effectAllowed='copy';};
   button.ondragend=()=>{draggedAction=null;markBlocked(selectedCombatAction);};
   if(!action.tile){host.append(button);continue;}
   if(tile?.dataset.technique!==action.tile.id){
    tile=document.createElement('div');tile.className='dbi-combat-tile';tile.dataset.technique=action.tile.id;
    const art=combatArt(action.id),name=document.createElement('strong');name.textContent=action.tile.name;if(art)tile.append(art);tile.append(name);host.append(tile);
   }
   tile.append(button);
  }
  if(!host.children.length)host.textContent='Brak odblokowanych zdolności.';
 }
 $('layoutRounds').replaceChildren(...moves.map((move,i)=>{
  const button=document.createElement('button'),order=document.createElement('span'),label=document.createElement('span');button.type='button';button.className='dbi-combat-slot'+(move?' filled':'');button.disabled=dimmed();order.className='dbi-combat-order';order.textContent=i+1;button.append(order);
  const img=move?combatArt(move):null;if(img)button.append(img);label.className=move?'dbi-combat-slot-label':'dbi-combat-normal';label.textContent=move?(lookup.get(move)?.name??'Niedostępna akcja'):'Atak';button.append(label);button.setAttribute('aria-label','Ruch '+(i+1)+': '+label.textContent);
  button.onclick=()=>assign(i,selectedCombatAction);
  button.ondragover=e=>{if(!busy&&draggedAction&&canPlaceCombatMove(moves,i,draggedAction,techniques))e.preventDefault();};
  button.ondrop=e=>{e.preventDefault();const action=e.dataTransfer.getData('application/x-dbo-combat');if(lookup.has(action))assign(i,action);};return button;
 }));
 markBlocked(selectedCombatAction);
}
function acceptLayout(data,character,mode){
 if(!Array.isArray(data.moves)||data.moves.length!==21||!Array.isArray(data.techniques)||!Array.isArray(data.skills))throw Error('invalid_combat_layout');
 layout={...data,character,mode,dirty:false};selectedCombatAction=null;
}
const missingPortraits=new Set();
function enemyPortrait(name,className){
 const defaultPortrait='/engine-art/ui/moby/przeciwnik-domyslny.webp';
 const label=name==='Dowódca piętra'?'Dowódca piętra 1':name;
 const key=String(label??'').toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 const image=document.createElement('img');image.className=className;image.alt='';image.decoding='async';
 // Brakujący portret zapamiętujemy, żeby kolejne przebudowy listy nie mrugały: obrazek od razu dostaje domyślny.
 if(key&&!missingPortraits.has(key)){
  image.addEventListener('error',()=>{missingPortraits.add(key);if(image.getAttribute('src')!==defaultPortrait)image.src=defaultPortrait;},{once:true});
  image.src='/engine-art/ui/moby/'+key+'.webp';
 }else image.src=defaultPortrait;
 return image;
}
const selectedEncounterSlots=new Set();
function renderEncounterSelection(){
 for(const card of $('encounterCards').children){
  const choice=card.querySelector('.world-mob-select')??card;
  const active=choice.dataset.mobSlot!==undefined?selectedEncounterSlots.has(Number(choice.dataset.mobSlot)):$('encounter').value===choice.dataset.encounterId;
  card.classList.toggle('selected',active);choice.setAttribute('aria-pressed',String(active));
 }
 $('worldEncounterCount').textContent='Wybrano: '+selectedEncounterSlots.size+' / 3';
 updateBattleStart();
}
function renderEncounterCards(encounters){
 const select=$('encounter'),host=$('encounterCards'),scroll=host.scrollTop;
 // Chodzenie po expowisku odświeża panel przy każdym kroku; przebudowa tej samej listy kasowała portrety i migały.
 const signature=JSON.stringify(encounters);
 if(host.dataset.signature===signature&&host.children.length){renderEncounterSelection();return;}
 host.dataset.signature=signature;
 host.replaceChildren();
 for(const encounter of encounters){
  // Karta przeciwnika jak w main: wybór, 🔍 statystyki (dymek) i ⓘ możliwy drop.
  const card=document.createElement('div');card.className='world-mob';
  const button=document.createElement('button');button.type='button';button.className='world-mob-select';
  button.dataset.encounterId=encounter.id;
  if(encounter.slot!==undefined)button.dataset.mobSlot=String(encounter.slot);
  const portrait=document.createElement('span');portrait.className='encounter-portrait';portrait.append(enemyPortrait(encounter.name,''));
  const name=document.createElement('span');name.className='encounter-name';name.textContent=encounter.name;
  if(encounter.requiredLevel||encounter.level){const details=document.createElement('small');details.textContent=encounter.requiredLevel?'Od poziomu '+encounter.requiredLevel+' · wejścia '+encounter.entriesRemaining+'/'+(encounter.entryLimit||1):'Poz. '+encounter.level;name.append(details);}
  button.append(portrait,name);
  button.onclick=()=>{
   if(encounter.slot===undefined)select.value=encounter.id;
   else if(selectedEncounterSlots.has(encounter.slot))selectedEncounterSlots.delete(encounter.slot);
   else if(selectedEncounterSlots.size<3)selectedEncounterSlots.add(encounter.slot);
   renderEncounterSelection();
  };
  card.append(button);
  appendEncounterTools(card,encounter);
  host.append(card);
 }
 host.scrollTop=scroll;
 renderEncounterSelection();
}
function appendEncounterTools(card,encounter){
  if(encounter.stats){
   const wrap=document.createElement('span'),trigger=document.createElement('button');wrap.className='world-mob-stats-wrap';
   trigger.type='button';trigger.className='world-mob-stats-trigger';trigger.textContent='🔍';trigger.setAttribute('aria-label','Statystyki '+encounter.name);
   const s=encounter.stats,rows=[['Siła','strength'],['Szybkość','speed'],['Wytrzymałość','endurance'],['Inteligencja','intelligence'],['KI','ki'],['Atak','attack'],['Obrona','defense'],['HP','hp']];
   // Przeciwnik z misji ma w main dodatkowo rasę, poziom i pulę KI.
   const lines=(encounter.opponent?[['Rasa','race'],['Poziom','level'],...rows,['Pula KI','maxKi']].filter(([,k])=>s[k]!=null):rows).map(([l,k])=>l+': '+s[k]);
   let floating=null;
   const hide=()=>{floating?.remove();floating=null;};
   const show=()=>{
    hide();floating=document.createElement('div');floating.className='world-mob-stats-tip';
    for(const line of lines){const row=document.createElement('div');row.textContent=line;row.style.cssText='display:block;white-space:nowrap;line-height:1.65';floating.append(row);}
    floating.style.cssText='display:block;position:fixed;z-index:2147483647;right:auto;bottom:auto;left:0;top:0;width:max-content;min-width:160px;max-width:calc(100vw - 16px);padding:10px 14px;pointer-events:none;';
    document.body.append(floating);
    const r=trigger.getBoundingClientRect(),size=floating.getBoundingClientRect();
    floating.style.left=Math.max(8,Math.min(innerWidth-size.width-8,r.left-size.width-10>=8?r.left-size.width-10:r.right+10))+'px';
    floating.style.top=Math.max(8,Math.min(innerHeight-size.height-8,r.top+(r.height-size.height)/2))+'px';
   };
   trigger.onmouseenter=show;trigger.onmouseleave=hide;trigger.onfocus=show;trigger.onblur=hide;
   trigger.onclick=e=>{e.stopPropagation();if(floating)hide();else show();};
   wrap.append(trigger);card.append(wrap);
  }
  if(encounter.drops){
   const info=document.createElement('button');info.type='button';info.className='world-mob-info';info.textContent='ⓘ';info.title='Możliwy drop';
   info.setAttribute('aria-label','Możliwy drop: '+encounter.name+', poziom '+(encounter.level??''));
   info.onclick=()=>showEncounterDrops(encounter);
   card.append(info);
  }
}
// Panel bossa jak w main (mode 'forestBoss'): otwierany klawiszem E, z licznikiem dziennych
// zwycięstw i odliczaniem odrodzenia na przycisku „Walcz”.
let bossOpen=false,bossClock=0;
function renderBossPanel(side,encounter){
 const a=encounter.availability;
 if(side.dataset.boss!==encounter.id){
  side.dataset.boss=encounter.id;side.replaceChildren();
  const panel=document.createElement('div');panel.className='dbi-quest-panel';
  const title=document.createElement('header');title.className='dbi-quest-title';title.textContent=encounter.name+' — Poziom '+(encounter.level??'');
  const story=document.createElement('section');story.className='dbi-quest-story';
  for(const text of [encounter.description,'Walka z nim jest ryzykowna, ale nagroda jest równie potężna.'].filter(Boolean)){const p=document.createElement('p');p.textContent=text;story.append(p);}
  const progress=document.createElement('div');progress.className='world-quest-progress done';
  const mobs=document.createElement('div');mobs.className='world-mobs';
  const card=document.createElement('div');card.className='world-mob selected';
  const select=document.createElement('span');select.className='world-mob-select';select.setAttribute('aria-selected','true');
  select.append(enemyPortrait(encounter.name,'encounter-portrait'),' '+encounter.name);
  const level=document.createElement('span');level.className='world-mob-level';level.textContent='Poziom '+(encounter.level??'');
  card.append(select,level);appendEncounterTools(card,encounter);mobs.append(card);progress.append(mobs);
  const attempts=document.createElement('p');attempts.id='forestBossAttempts';
  const buttons=document.createElement('div');buttons.className='dbi-quest-buttons';
  const fight=document.createElement('button');fight.type='button';fight.className='world-action';fight.id='forestBossFight';fight.textContent='⚔️ Walcz';
  const close=document.createElement('button');close.type='button';close.className='world-action secondary';close.textContent='Zamknij';
  fight.onclick=()=>{if(fight.disabled)return;$('encounter').value=encounter.id;updateBattleStart();if(!$('battleStart').disabled)$('battleStart').click();};
  close.onclick=()=>{bossOpen=false;renderWorldStation(world?.map,world?.position);};
  buttons.append(fight,close);panel.append(title,story,progress,attempts,buttons);side.append(panel);
 }
 const update=()=>{
  const fight=side.querySelector('#forestBossFight'),attempts=side.querySelector('#forestBossAttempts');
  if(!fight||!side.isConnected||side.hidden){clearInterval(bossClock);bossClock=0;return;}
  const remaining=a?.remaining??0,max=a?.maxWins??0,left=a?.respawnAt?Math.max(0,Math.ceil((a.respawnAt-Date.now())/1000)):0;
  attempts.textContent=a?'Pozostałe zwycięstwa dzisiaj: '+remaining+'/'+max+' · reset o 00:00':'';
  const label=a&&!remaining?'Dzienny limit zwycięstw wykorzystany':left?'Boss odnowi się za '+String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'):'⚔️ Walcz';
  if(fight.textContent!==label)fight.textContent=label;
  fight.disabled=dimmed()||left>0||(!!a&&remaining===0);
 };
 update();clearInterval(bossClock);bossClock=setInterval(update,1000);
}
// Okno „Możliwy drop” jak showDropInfo w main.
async function showEncounterDrops(encounter){
 const shade=document.createElement('div');shade.className='world-drop-backdrop';
 const dialog=document.createElement('section');dialog.className='world-drop-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Możliwy drop');
 const heading=document.createElement('div'),title=document.createElement('h3'),close=document.createElement('button');heading.className='world-drop-heading';
 title.textContent='ⓘ '+encounter.name+' · poziom '+(encounter.level??'');close.type='button';close.className='world-action secondary';close.textContent='✕';heading.append(title,close);
 const intro=document.createElement('p');intro.textContent='Możliwe przedmioty:';
 const list=document.createElement('div');list.className='world-drop-items';
 dialog.append(heading,intro,list);shade.append(dialog);$('worldFrame').closest('.world-grid').append(shade);
 const dismiss=()=>shade.remove();close.onclick=dismiss;shade.addEventListener('pointerdown',e=>{if(e.target===shade)dismiss();});
 const character=id();
 list.textContent='Aktualizuję szanse…';
 try{
  const {map}=await api.worldMap(character);
  if(!shade.isConnected||id()!==character)return dismiss();
  const current=map?.encounters?.find(e=>e.id===encounter.id);
  if(!current)return dismiss();
  encounter=current;
 }catch{intro.textContent='Nie udało się odświeżyć szans. Ostatnie dostępne dane';}
 list.replaceChildren();
 for(const drop of encounter.drops){
  const row=document.createElement('div');row.className='world-drop-item';
  const src=artSource(drop.image);if(src){const img=document.createElement('img');img.src=src;img.alt='';img.style.cssText='width:42px;height:42px;object-fit:contain';row.append(img);}
  const label=document.createElement('small');label.textContent=drop.name+(drop.quantity>1?' ×'+drop.quantity:'')+' — '+drop.word;row.append(label);
  list.append(row);
 }
 if(!encounter.drops.length)list.textContent='Brak przedmiotów';
}
let encounterStation=null;
function nearbyWorldInteraction(skipPickups=false){
 const p=world?.position,map=world?.map;
 if(!p||p.mapId!==map?.id)return null;
 const quests=questsInRange(world);
 const station=(map.markers??[]).find(marker=>encounterStation===map.id+':'+marker.kind);
 return worldInteraction({quests,portals:nearbyPortals(p,map),pickups:nearbyPickups(),traders:tradersInRange(world),station},skipPickups);
}
function renderWorldPrompt(){
 const at=world?.position;
 fishingPanel.world($('worldFishing'),!!at&&at.mapId===world.map?.id&&(world.map.markers??[]).some(m=>m.kind==='fishing'&&Math.hypot(m.x-at.x,m.y-at.y)<60));
 const interaction=nearbyWorldInteraction(),prompt=$('worldPrompt');
 prompt.hidden=!interaction||Boolean(worldQuestId)||traderPanel.isOpen()||forgePanel.isOpen()||hunterPanel.isOpen()||storagePanel.isOpen()||elderKaiPanel.isOpen()||world?.battle?.status==='running'||!!view?.training||view?.spirit?.session?.status==='active';
 if(!interaction)return;
 const {kind,target}=interaction;
 switch(kind){
  case 'portal':prompt.textContent='Naciśnij E, aby przejść do: '+(target.toName||'następna lokacja');break;
  case 'pickup':prompt.textContent='Naciśnij E, aby podnieść: '+target.name+' ×'+target.amount;break;
  case 'dungeon':prompt.textContent='Dungeon · E — wybór wejścia';break;
  case 'boss':prompt.textContent='Naciśnij E — '+target.label;break;
  case 'trader':
  case 'quest':prompt.textContent='Naciśnij E, aby porozmawiać: '+target.label;break;
 }
}
// Pojedynek PvP z mapy. Operacja ma stały identyfikator, więc ponowione kliknięcie tej samej walki nie liczy się dwa razy.
const pvpPending=new Map();
const pvpStatNames={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI'};
function pvpFailure(error){
 if(error.message==='pvp_cooldown'){const s=Math.max(1,Number(error.retryAfterSeconds)||0);return 'Na tego gracza możesz zaatakować ponownie za '+(s>=60?Math.ceil(s/60)+' min':s+' s')+'.';}
 return ({fishing_active:'Trwa łowienie — nie możesz teraz walczyć.',fishing_target:'Ten gracz łowi ryby i nie można go zaatakować.',pvp_not_here:'Ten gracz nie stoi już na Twoim polu.',pvp_same_account:'Nie możesz zaatakować własnej postaci.',not_found:'Nie znaleziono tego gracza.',invalid_request:'Nie można rozpocząć tej walki.',activity_busy:'Najpierw zakończ inne zajęcie (trening, lot, rozwój duchowy).',world_battle_busy:'Trwa inna walka.'})[error.message]??'Błąd: '+error.message;
}
const pvpClock=seconds=>{
 const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
 return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
};
// Zegary przy graczach: co sekundę odświeżamy napisy, a gdy cooldown się skończy, lista wraca do pięści.
setInterval(()=>{
 if(currentPage!=='world'||document.hidden)return;
 let ready=false;
 for(const timer of document.querySelectorAll('.pvp-timer')){
  const left=Math.ceil(((pvpCooldowns.get(timer.dataset.peer)??0)-performance.now())/1000);
  if(left>0)timer.textContent=pvpClock(left);else ready=true;
 }
 if(ready)renderWorldRegistry();
},1000);
async function attackPeer(peer,{instant=false}={}){
 if(busy||currentPage!=='world'||!id())return;
 const character=id(),key=character+':'+peer.id+(instant?':instant':'');
 if(!pvpPending.has(key))pvpPending.set(key,crypto.randomUUID());
 let battle=null,failure='';
 await run(async()=>{
  try{battle=await api.fightOnMap(character,peer.id,pvpPending.get(key),instant);pvpPending.delete(key);}
  catch(error){
   if(error.status===401)throw error;if(error.status!==undefined&&error.status<500)pvpPending.delete(key);
   // Cooldown pokazuje zegar przy graczu, bez napisu na górze mapy.
   if(error.message==='pvp_cooldown'){pvpCooldowns.set(peer.id,performance.now()+Math.max(1,Number(error.retryAfterSeconds)||0)*1000);failure='\u0000';}
   else failure=pvpFailure(error);
  }
 },true);
 if(id()!==character)return;
 if(failure){$('gameStatus').textContent=failure==='\u0000'?'':failure;renderWorldRegistry();return;}
 pvpCooldowns.set(peer.id,performance.now()+battle.cooldownSeconds*1000);
 await syncView();
 const extras=[];
 if(battle.war)extras.push('Wojna: '+battle.war.mine+' : '+battle.war.theirs);
 if(battle.zenkai)extras.push('Doznałeś Zenkai Boost, Twoja '+(zenkaiLabels[battle.zenkai.stat]??battle.zenkai.stat)+' rośnie o '+displayNumber(battle.zenkai.amount));
 if(instant){
  // Walka błyskawiczna: bez okna, wynik wyłania się ze sprita gracza.
  pvpFloat={text:{win:'WYGRANA',loss:'PORAŻKA',draw:'REMIS'}[battle.outcome]??battle.outcome,color:{win:'#46d89b',loss:'#ff3b3b',draw:'#f0d25e'}[battle.outcome]??'#ffffff',start:performance.now()};
  $('gameStatus').textContent=extras.join(' · ');
  renderWorldOverview();
 }else{
  $('gameStatus').textContent='';
  openDuelReplay(battle,{name:peer.name,avatar:peer.avatar,isPlayer:true});
 }
 renderWorldRegistry();
}
function renderWorldRegistry(){
 const map=world?.map,p=world?.position,players=$('worldRegistryPlayers');
 $('worldRegistryTitle').textContent=map?.name??'Mapa świata';
 players.replaceChildren();
 if(!p)return;
 const x=Math.floor(p.x/32),y=Math.floor(p.y/32);
 $('worldRegistryPosition').textContent='Gracze na polu ('+x+', '+y+')';
 renderGroupBossSide();
 // Dane z serwera: wszyscy na tym polu, także offline i z mojego konta; przy każdym jest pięść.
 const peers=visibleRegistry();
 for(const entry of [{name:(view?.profile?.name??'Postać')+' (Ty)'},...peers]){
  const row=document.createElement('li'),icon=document.createElement('span'),label=document.createElement('strong');
  icon.className='region-icon';icon.textContent='♟';icon.setAttribute('aria-hidden','true');label.textContent=entry.name;
  row.append(icon,label);
  // Po prawej: pięść (pojedynek PvP), a przy bonusie obok niej błyskawica (walka bez okna). Po ataku obie zamieniają się w zegar do końca cooldownu.
  if(entry.id){
   const actions=document.createElement('span');actions.className='pvp-actions';
   const left=Math.ceil(((pvpCooldowns.get(entry.id)??0)-performance.now())/1000);
   if(left>0){
    const timer=document.createElement('span');timer.className='pvp-timer'+(entry.war?' war':'');timer.dataset.peer=entry.id;timer.textContent=pvpClock(left);
    timer.setAttribute('role','timer');timer.setAttribute('aria-label','Do kolejnego ataku na '+entry.name);
    actions.append(timer);
   }else{
    const icon=d=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');path.setAttribute('fill','currentColor');path.setAttribute('d',d);svg.append(path);return svg;};
    const fist=document.createElement('button');fist.type='button';fist.className='pvp-fist'+(entry.war?' war':'');
    fist.append(icon('M7 10V6.5a1.5 1.5 0 0 1 3 0V9h.5V5.5a1.5 1.5 0 0 1 3 0V9h.5V6.5a1.5 1.5 0 0 1 3 0V10h.5V8.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7H12c-3 0-5-1.5-6.2-4L3.3 12.2a1.5 1.5 0 0 1 2.6-1.4L7 12.5z'));
    fist.setAttribute('aria-label','Zaatakuj gracza '+entry.name+' (PvP)'+(entry.war?' — wojna gildii':''));
    gameTip(fist,entry.war?'Walka PvP · wojna gildii':'Walka PvP',(entry.war?'Gracz z gildii, z którą prowadzisz wojnę: wygrana to punkt wojny. ':'')+'Zaatakuj gracza '+entry.name+'. Cooldown na tego samego gracza: '+(entry.war?'5 minut.':'1 godzina (5 minut przy remisie).'));
    fist.onclick=()=>void attackPeer(entry);
    actions.append(fist);
    if(presenceView?.instantFights){
     const bolt=document.createElement('button');bolt.type='button';bolt.className='pvp-fist pvp-bolt'+(entry.war?' war':'');
     bolt.append(icon('M13 2 4 14h6l-1 8 9-12h-6z'));
     bolt.setAttribute('aria-label','Walka błyskawiczna z graczem '+entry.name);
     gameTip(bolt,'Walka błyskawiczna','Wynik od razu, bez okna walki; raport trafia do poczty. Po ataku odliczany jest cooldown.');
     bolt.onclick=()=>void attackPeer(entry,{instant:true});
     actions.append(bolt);
    }
   }
   row.append(actions);
  }
  players.append(row);
 }
}
// Tytuł panelu mobów jak w main (mode 'tent').
function mobStationTitle(map,marker){
 if(map.id==='mountainLake')return 'Jaskinia';
 if(map.id==='laguna')return 'Namiot treningowy';
 if(map.id==='island')return 'Plac treningowy mistrza';
 return marker?.label==='Moby'?map.name:marker?.label||(marker?.hidden?map.name:'Namiot treningowy');
}
function renderWorldStation(map,position){
 const markers=map?.markers??[];
 const encounterMap=map?{...map,...Object.fromEntries(markers.map(marker=>[marker.kind==='mob'?'mobs':marker.kind,marker]))}:null;
 const station=['dungeon','boss','mob'].find(mode=>map?.encounters.some(e=>e.mode===mode)&&isNearWorldEncounter(encounterMap,position,mode));
 const key=station?map.id+':'+station:null;
 // Zaznaczenie mobów zostaje po zejściu z expowiska i znika po starcie walki lub zmianie postaci, jak w main.
 if(encounterStation!==key)$('encounter').value='';
 encounterStation=key;
 // Panel boczny w trakcie i po walce jak updateSide w main („⚔️ Trwa walka” / „🎒 Walka zakończona”).
 // Ręczna Wieża też: to jedyna droga powrotu do jej ukrytego okna.
 const fight=world?.battle,fightMode=fight&&!fight.lootClaimed?(fight.status==='running'?'running':fight.status==='finished'&&fight.pendingLoot?.length?'finished':null):null;
 let side=$('worldBattleSide');
 if(!side){side=document.createElement('div');side.id='worldBattleSide';side.hidden=true;$('worldInteraction').prepend(side);}
 if(side.dataset.mode!==(fightMode??'')){
  side.dataset.mode=fightMode??'';side.replaceChildren();
  if(fightMode){
   const h=document.createElement('h2'),p=document.createElement('p'),actions=document.createElement('div'),open=document.createElement('button');
   h.textContent=fightMode==='running'?'⚔️ Trwa walka':'🎒 Walka zakończona';
   if(fight.tower){
    h.textContent=fightMode==='running'?'🗼 Trwa wspinaczka':'🎒 Wspinaczka zakończona';
    p.textContent=fightMode==='running'?'Twoja postać wspina się w Wieży Mocy.':'Odbierz łup w Wieży Mocy.';
    open.textContent='Otwórz Wieżę Mocy';open.onclick=()=>{showPage('power-tower','Wieża Mocy');if(currentPage==='power-tower')void powerTower.show();};
   }else{p.textContent=fight.manualTower?'Wieża jest sterowana ręcznie. Otwórz okno walki, aby grać dalej.':fightMode==='running'?'Walka trwa również po ukryciu jej okna lub przejściu do innej zakładki. Maksymalny czas: 12 godzin.':'Odbierz zdobyte złoto i doświadczenie. Z mobów mogą wypaść Czerwona i Niebieska Fasolka Zen oraz Pył smoczych kul.';
   actions.className='world-side-actions';open.type='button';open.className='world-action';open.textContent=fightMode==='running'?'Otwórz okno walki':'Otwórz wyniki walki';
   open.onclick=()=>{hiddenBattleId=null;renderBattlePanel(world);};}
   actions.append(open);side.append(h,p,actions);
  }
 }
 side.hidden=!fightMode;
 if(station!=='boss')bossOpen=false;
 let bossSide=$('worldBossSide');
 if(!bossSide){bossSide=document.createElement('div');bossSide.id='worldBossSide';bossSide.hidden=true;$('worldInteraction').prepend(bossSide);}
 // Jak w main: przy bossie zwykły panel mapy, dopiero E otwiera okno bossa; przy wieży od razu panel dungeonu.
 const bossVisible=!fightMode&&station==='boss'&&bossOpen,dungeonVisible=!fightMode&&station==='dungeon';
 bossSide.hidden=!(bossVisible||dungeonVisible);if(!bossVisible&&!dungeonVisible){bossSide.dataset.boss='';bossSide.replaceChildren();}
 if(fightMode){$('worldRegionOverview').hidden=true;$('worldEncounterPanel').hidden=true;$('worldSide').dataset.station='';return;}
 const shown=station==='boss'?(bossOpen?'boss':null):station;
 $('worldRegionOverview').hidden=Boolean(shown);$('worldEncounterPanel').hidden=!shown||shown==='boss'||shown==='dungeon';
 $('worldSide').dataset.station=shown??'';
 if(!shown)renderWorldRegistry();
 const encounters=station?map.encounters.filter(e=>e.mode===station):[];
 $('worldEncounterCount').hidden=station!=='mob';
 preserveOptions('encounter',[['','Wybierz przeciwnika'],...(station==='mob'?[]:encounters.map(e=>[e.id,e.name]))]);
 if(station){
  const marker=markers.find(m=>m.kind===station);
  $('worldEncounterHeading').textContent=station==='mob'?mobStationTitle(map,marker):marker?.label||map.name;
  $('worldEncounterDescription').textContent=station==='dungeon'?'Wybierz tryb wspinaczki.':station==='mob'?(map.id==='mountainLake'?'Górska jaskinia, w której trenują potężni wojownicy. Zmierz się z nimi i zdobądź łupy oraz doświadczenie.':'Wybierz od jednego do trzech przeciwników do walki.'):'Wybierz przeciwnika do walki.';
 }
 const options=station==='mob'?Array.from({length:15},(_,slot)=>({...encounters[slot%encounters.length],slot})):encounters;
 renderEncounterCards(options);
 if(bossVisible&&encounters[0])renderBossPanel(bossSide,encounters[0]);
 if(dungeonVisible&&encounters.length)renderDungeonPanel(bossSide,encounters);
}
// Panel Wysokiej Wieży jak w main (mode 'dungeon'): opis, wymaganie poziomu, skrzynia, wejścia dzisiaj,
// „Wejdź” (tryb ręczny) i „Przejdź automatycznie” (przygotowanie do walki).
function renderDungeonPanel(side,encounters){
 const manual=encounters.find(e=>e.id.endsWith(':dungeon-manual')),auto=encounters.find(e=>!e.id.endsWith(':dungeon-manual'))??encounters[0];
 const required=Number(auto.requiredLevel)||0,eligible=Number(view?.profile?.level??0)>=required,left=Math.max(0,Number(auto.entriesRemaining)||0),limit=Math.max(Number(auto.entryLimit)||1,left);
 if(side.dataset.boss!=='dungeon'){
  side.dataset.boss='dungeon';side.replaceChildren();
  const panel=document.createElement('div');panel.className='dbi-quest-panel';
  const title=document.createElement('header');title.className='dbi-quest-title';title.textContent='Dungeon - Wyzwanie Wysokiej Wieży';
  const story=document.createElement('section');story.className='dbi-quest-story';story.setAttribute('aria-label','Opis');
  const p=document.createElement('p');p.textContent='Przed tobą stoi wieża, z której dobiegają dziwne odgłosy. Teraz stoisz przed wyzwaniem: zbadać to czy nie?';story.append(p);
  const goal=document.createElement('div');goal.dataset.dungeonGoal='';goal.textContent='Wymagania: Posiadaj '+required;
  const rewards=document.createElement('div');rewards.className='dbi-quest-rewards';
  const strong=document.createElement('strong');strong.textContent='Nagrody';
  const item=document.createElement('div');item.className='dbi-quest-reward-item';
  const src=artSource('assets/items/skrzynia-lesnego-wojownika.png');if(src){const img=document.createElement('img');img.className='world-quest-chest';img.src=src;img.alt='';item.append(img);}
  item.append('Skrzynia Wysokiej Wieży');rewards.append(strong,item);
  const entries=document.createElement('p');entries.dataset.dungeonLimit='';
  const buttons=document.createElement('div');buttons.className='dbi-quest-buttons';
  const start=(encounter)=>{if(!encounter)return;$('encounter').value=encounter.id;updateBattleStart();if(!$('battleStart').disabled)$('battleStart').click();};
  const enter=document.createElement('button');enter.type='button';enter.className='world-action';enter.dataset.dungeonEnter='';enter.textContent='Wejdź';enter.onclick=()=>start(manual);
  const autoButton=document.createElement('button');autoButton.type='button';autoButton.className='world-action secondary';autoButton.dataset.dungeonAuto='';autoButton.textContent='Przejdź automatycznie';autoButton.onclick=()=>start(auto);
  buttons.append(enter,autoButton);panel.append(title,story,goal,rewards,entries,buttons);side.append(panel);
 }
 const goal=side.querySelector('[data-dungeon-goal]');goal.className='npc-goal world-quest-progress '+(eligible?'done':'pending');
 side.querySelector('[data-dungeon-limit]').textContent='Wejścia dzisiaj '+left+'/'+limit+(left===0?' · odnowienie o północy':'');
 const b=world?.battle,blocked=dimmed()||!eligible||left<1||!!view?.training||view?.spirit?.session?.status==='active'||b?.status==='running'||(b?.status==='finished'&&!b.lootClaimed&&b.pendingLoot?.length>0);
 side.querySelector('[data-dungeon-enter]').disabled=blocked||!manual;side.querySelector('[data-dungeon-auto]').disabled=blocked;
}
function chosenWorldEncounter(){
 if(selectedEncounterSlots.size&&encounterStation===world?.map?.id+':mob')return world.map.id.toLowerCase()+':group:'+Array.from(selectedEncounterSlots).sort((a,b)=>a-b).join(',');
 return $('encounter').value;
}
// Grafika przedmiotu questowego; 📦, gdy przedmiot jej nie ma.
function questItemIcon(image){
 const icon=document.createElement('span');icon.className='quest-reward-icon';icon.textContent='📦';
 const src=artSource(image);
 if(src){const img=new Image();img.alt='';img.onerror=()=>{icon.textContent='📦';};img.src=src;icon.replaceChildren(img);}
 return icon;
}
// Przedmiot do oddania jak w main: grafika, „Oddaj nazwa” i (posiadane/wymagane).
function questHandIn(i,colored=false,verb='Oddaj'){
 const row=document.createElement('span');row.className='quest-hand-in';
 const count=document.createElement('strong');count.textContent='('+i.have+'/'+i.need+')';
 // Licznik jak w gm-map-editor.js (main): zielony po zebraniu, czerwony przed.
 if(colored)count.style.setProperty('color',Number(i.have)>=Number(i.need)?'#71df91':'#ff7979','important');
 row.append(questItemIcon(i.image),' '+verb+' '+(i.name??'Nieznany przedmiot ('+i.itemId+')')+' ',count);
 return row;
}
// Nagroda przedmiotowa jak w main (gm-map-editor.js, questItemMarkup): grafika, nazwa, ilość na końcu.
// {gracz} w dialogu misji (patrz podpowiedź w edytorze) zastępujemy nickiem aktualnej postaci.
const questDialogText=text=>typeof text==='string'?text.replace(/\{gracz\}/gi,()=>view?.profile?.name??'Gracz'):text;
// Dialog jak dialogMarkup w main: linie „[Imię] tekst” dostają pogrubionego mówcę, pusta linia dzieli akapity.
function questDialogParagraphs(text){
 const speaker=/^\[([^\]\n]+)\][ \t]*(.*)$/,out=[];let cur=null;
 const flush=()=>{if(cur)out.push(cur);cur=null;};
 for(const line of String(text??'').replace(/\r\n?/g,'\n').split('\n')){
  const m=line.match(speaker);
  if(m){flush();cur=document.createElement('p');const b=document.createElement('strong');b.textContent=m[1]+':';cur.append(b,' '+m[2]);}
  else if(!line.trim())flush();
  else{if(!cur)cur=document.createElement('p');else cur.append(document.createElement('br'));cur.append(line);}
 }
 flush();
 return out;
}
function renderQuestRewards(rewards,describe,editor=false){
 const host=$('questRewards'),signature=JSON.stringify(rewards);
 if(host.dataset.signature===signature)return;
 host.dataset.signature=signature;
 host.replaceChildren(...rewards.map(r=>{
  const row=document.createElement('div');row.className='dbi-quest-reward-item';
  if(r.type==='technique-unlock'){
   // Zamiast surowego ID pokazujemy grafikę techniki (poziom 1) i jej nazwę.
   const img=techniqueImage({id:r.item,formId:r.itemFormId},{level:1});img.classList.add('quest-reward-icon');img.style.cssText='width:40px;height:40px;object-fit:contain';
   const name=document.createElement('span');name.className='quest-reward-name';name.textContent='Technika: '+(r.itemName??r.item);
   // [43b] Dwie formy zastępujące tę samą: gracz wybiera jedną przed odebraniem etapu.
   if(r.replaces&&rewards.some(o=>o!==r&&o.replaces===r.replaces)){
    const pick=document.createElement('label'),radio=document.createElement('input');radio.type='radio';radio.name='questChoice';radio.value=r.item;
    pick.style.cssText='display:flex;flex-direction:row;align-items:center;gap:8px;cursor:pointer';pick.append(radio,img,name);row.append(pick);return row;
   }
   row.append(img,name);return row;
  }
  if(editor&&r.type==='premium'){const z=document.createElement('img');z.src='/engine-art/ui/zeni.png';z.alt='';z.className='dbi-zeni-icon';row.append(z,displayNumber(r.amount)+' Zeni');return row;}
  // „Losowa kula”: neutralna grafika, bo kolor losuje się dopiero przy odbiorze.
 if(r.type==='random-orb'){const art=questItemIcon('assets/items/random-orb.png');const name=document.createElement('span');name.className='quest-reward-name';name.textContent='Kula Energii KI - Słaba';row.append(art,name);return row;}
 if(r.type!=='item'){row.textContent=describe(r);return row;}
  const icon=questItemIcon(r.itemImage);
  const name=document.createElement('span');name.className='quest-reward-name';name.textContent=(r.itemName??r.item??'Przedmiot')+(r.enhancement?' +'+r.enhancement:'');
  const count=document.createElement('strong');count.textContent='×'+displayNumber(Math.max(1,Number(r.amount)||1));
  row.append(icon,name,count);return row;
 }));
}
function updateBattleStart(){
 const b=world?.battle;
 $('battleStart').disabled=dimmed()||!world?.map?.geometryApproved||!chosenWorldEncounter()||!!view?.training||view?.spirit?.session?.status==='active'||b?.status==='running'||(b?.status==='finished'&&!b.lootClaimed&&b.pendingLoot.length>0);
}
// To, co zależy od pozycji postaci: tyle przerysowuje się po kroku [L10].
function renderWorldPosition(){
 const w=world,b=w?.battle,p=w?.position,m=w?.map;
 $('worldCoords').textContent='Pozycja: '+(p?Math.floor(p.x/32)+' / '+Math.floor(p.y/32):'—');
 const fight=b?['Walka: '+b.status+' · '+b.encounterId,'HP: '+displayNumber(b.hero.hp)+'/'+displayNumber(b.hero.maxHp),'Pokonani: '+b.kills]:[];
 const loot=b?b.pendingLoot.map(i=>i.definitionId+' ×'+i.quantity):[];
 lines('worldState',m?[m.name,m.geometryApproved?'Geometria zatwierdzona':'Geometria niezatwierdzona — ruch zablokowany',...(p?[displayNumber(p.x)+' / '+displayNumber(p.y)]:[]),...m.portals.map(p=>'Portal '+p.id+' → '+p.to),...m.encounters.map(e=>e.name+' · '+e.id),...fight,...loot]
  :[w?.available?(p?(p.mapId+' · '+displayNumber(p.x)+' / '+displayNumber(p.y)):'Brak pozycji postaci'):'API świata niedostępne w tym trybie',...fight,...(b?['EXP: '+b.earnedXp+' · złoto: '+b.earnedGold]:[]),...loot]);
 traderPanel.sync(w);forgePanel.sync(w);hunterPanel.sync(w);storagePanel.sync(w);elderKaiPanel.sync(w);
 renderPickups();
 const portals=nearbyPortals(p,w?.map);
 preserveOptions('portalId',portals.map(p=>[p.id,p.to]));
 // Lista portali nie jest pokazywana: klawisz E i kliknięcie portalu na mapie korzystają z niej w ukryciu.
 renderWorldOverview();
 renderWorldStation(w?.map,p);
 renderWorldPrompt();
 const movementBlocked=dimmed()||!w?.map?.geometryApproved||b?.status==='running'||!!view?.training||view?.spirit?.session?.status==='active';
 $('worldMove').disabled=movementBlocked;
 for(const button of $('movementPad').querySelectorAll('button'))button.disabled=movementBlocked||!p;
 $('portal').disabled=movementBlocked||!$('portalId').value;
 updateBattleStart();
}
function renderWorld(){
 // Przerysowanie w trakcie kroku widzi zajętą grę i wygasza przyciski, więc po kroku trzeba je odtworzyć całe.
 if(moving)walkStale=true;
 const w=world;
 if(id()&&worldFormsOwner!==id()){
  selectedEncounterSlots.clear();
  worldFormsOwner=id();
  $('worldForms').replaceChildren(worldForms.selector(id()));
 }
 $('worldRegionTitle').textContent=w?.map?.name??'Mapa świata';
 // Jak w main (world.js): pozycja w kratkach, breadcrumb z nazwą lokacji i podpowiedź zależna od mapy.
 if(currentPage==='world')$('breadcrumb').textContent='';
 const mapId=w?.map?.id??'';
 $('worldHelp').textContent=mapId==='laguna'||mapId==='blue-lagoon'||/laguna/i.test(w?.map?.name??'')?'WASD / strzałki — ruch. Wejdź na namiot, aby wybrać potwory. Podejdź do Opiekuna Laguny i naciśnij E, aby rozpocząć misję.'
  :/wyspa genialnego/i.test(w?.map?.name??'')?'WASD / strzałki — ruch. Krillin: E — rozmowa. Domek mistrza: E — quest. Kukła treningowa — uczniowie LVL 3. Woda jest nieprzechodnia.'
  :'WASD / strzałki — ruch. Przy portalu naciśnij E, aby zmienić lokację. NPC: E — rozmowa.';
 const worldSide=$('worldSide'),art=w?.map?.art;
 worldSide.dataset.region=w?.map?.id??'';
 if(typeof art==='string'&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:png|webp|jpe?g|gif)$/i.test(art)){
  worldSide.style.setProperty('--region-art','url("/engine-art/'+art.slice(7)+'")');
 }else worldSide.style.removeProperty('--region-art');
 // Jak w main: okno NPC znika po wyjściu z zasięgu.
 if(worldQuestId&&!(worldQuestAnchor=talkAnchor(w,worldQuestAnchor)))setWorldQuest();
 renderQuestJournal(w);
 $('worldCommands').disabled=$('questCommands').disabled=dimmed()||!w?.available;
 preserveOptions('questId',(w?.catalog??[]).map(q=>[q.id,q.name+(q.started?' · etap '+(q.stepIndex+1):' · nowe')]));
 renderQuest();
 renderWorldPosition();
 renderBattleControls();
}
// Po kroku wystarcza pozycja. Całość tylko, gdy coś przerysowało się w międzyczasie albo okno NPC ma się zamknąć.
function renderWorldAfterStep(){
 if(walkStale||(worldQuestId&&!talkAnchor(world,worldQuestAnchor)))return renderWorld();
 renderWorldPosition();
}
function renderBattleControls(paint=true){
 const w=world,b=w?.battle;
 $('battleStop').disabled=dimmed()||(!w?.available&&!b?.tower)||b?.status!=='running';
 $('battleSettle').disabled=$('battleStop').disabled||!!b?.manualTower;
 // „Przedmioty aktywne” jak w main: kafelki fasolek Zen z liczbą sztuk (kliknięcie używa fasolki).
 $('battleActiveSection').hidden=b?.status!=='running'||!!b?.manualTower;
 let anyBean=false;
 for(const button of $('battleBeans').querySelectorAll('button')){
  const color=button.dataset.bean;const stock=(view?.inventory?.items??[]).filter(i=>i.definition_id==='zen-bean-'+color&&i.bag_slot!=null).reduce((n,i)=>n+BigInt(i.quantity),0n);
  const name=({red:'Czerwona',blue:'Niebieska',green:'Zielona',purple:'Fioletowa'})[color]+' Fasolka Zen';
  button.hidden=stock===0n;anyBean||=stock>0n;button.disabled=dimmed()||b?.status!=='running'||stock===0n;button.title=name+' ×'+stock;
  if(button.dataset.stock!==String(stock)){button.dataset.stock=String(stock);button.replaceChildren();const img=document.createElement('img');img.src='/engine-art/items/fasolka-zen-'+color+'.png';img.alt=name;img.style.cssText='width:100%;height:100%;object-fit:contain';const count=document.createElement('b');count.className='world-stack-count';count.textContent='×'+stock;button.append(img,count);}
 }
 $('battleBeansEmpty').hidden=anyBean;
 const recovery=lootRecovery?.character===id()?lootRecovery:null;
 $('battleClaim').disabled=dimmed()||!!recovery||!pendingLootBattle(w);
 $('lootRecover').hidden=!recovery;$('lootRecover').disabled=dimmed()||!recovery;
 const receipt=lootReceipt?.characterId===id()?lootReceipt:null;
 $('lootReceipt').textContent=recovery?'Odbiór niepotwierdzony. Sprawdź wynik tej samej operacji.':receipt?'Serwer potwierdził odbiór łupu'+(receipt.replayed?' (odzyskano potwierdzenie)':'')+'. Pozycje ekwipunku: '+receipt.items.length+'. Sprzedaż: '+displayNumber(receipt.soldGold)+' złota.':' ';
 $('battleAutoStatus').textContent=b?.status==='running'?(b.manualTower?'Sterowanie ręczne':battlePollPaused?'Automatyczna synchronizacja wstrzymana — odśwież stan walki.':'Automatyczna synchronizacja aktywna'):(b?.status==='finished'?'Wynik: '+(b.outcome??'—'):'');
 if(paint)renderBattlePanel(w);
}
const worldPrep=$('worldPreparation'),prepBeans=[
 ['red','Czerwona Fasolka Zen','HP','redAt'],['blue','Niebieska Fasolka Zen','KI','blueAt'],['green','Zielona Fasolka Zen',null,'greenMinutes']
];
let preparedBattle=null;
function prepIcon({pressed,name,image,kind}){
 const button=document.createElement('button');button.type='button';button.className='world-prep-'+kind+'-icon';
 button.setAttribute('aria-label',name);button.title=name;
 if(typeof image==='string'){const art=document.createElement('img');art.src=image;art.alt='';button.append(art);}else if(image)button.append(image);else button.textContent=name;
 setPrepToggle(button,pressed);return button;
}
function setPrepToggle(button,active){button.setAttribute('aria-pressed',String(active));button.classList.toggle('is-disabled',!active);}
function renderWorldPreparation(settings,techniques){
 const techs=$('worldPrepTechniques'),beans=$('worldPrepBeans');
 techs.replaceChildren();beans.replaceChildren();
 for(const technique of techniques){
  const button=prepIcon({pressed:settings.waveEnabled&&technique.id===(settings.techniqueId??'fala_uderzeniowa'),name:technique.name,
   image:techniqueImage(technique),kind:'tech'});
  button.dataset.technique=technique.id;
  button.onclick=()=>{
   const active=button.getAttribute('aria-pressed')!=='true';
   for(const option of techs.children)setPrepToggle(option,active&&option===button);
  };
  techs.append(button);
 }
 if(!techniques.length)techs.textContent='Nie masz jeszcze odblokowanych technik.';
 for(const [color,name,resource,key] of prepBeans){
  const row=document.createElement('div'),label=document.createElement('span'),slider=document.createElement('div');
  row.className='world-prep-bean';slider.className='world-prep-slider';
  const button=prepIcon({pressed:settings.beans[color],name,image:'/engine-art/items/fasolka-zen-'+color+'.png',kind:'bean'});
  button.dataset.bean=color;button.onclick=()=>setPrepToggle(button,button.getAttribute('aria-pressed')!=='true');
  label.textContent=resource?name+' — użyj przy '+resource+' ≤':name+' — używaj co';
  if(!resource){const bonus=document.createElement('small');bonus.textContent='+100% szybkości ataku na 10 minut';label.append(bonus);}
  const input=document.createElement('input'),output=document.createElement('output');
  input.type='range';input.min=resource?'1':'10';input.max=resource?'100':'60';input.step=resource?'1':'10';
  input.value=String(settings.beans[key]);input.dataset.key=key;
  input.setAttribute('aria-label',resource?'Próg '+resource+' w procentach':'Odstęp używania zielonej fasolki');
  const update=()=>{
   const min=Number(input.min),max=Number(input.max),value=Number(input.value);
   input.style.setProperty('--world-slider-progress',100*(value-min)/(max-min)+'%');output.textContent=value+(resource?'%':' min');
  };
  input.oninput=update;update();
  slider.append(input,output);row.append(button,label,slider);beans.append(row);
 }
}
for(const button of worldPrep.querySelectorAll('.world-prep-close'))button.onclick=()=>worldPrep.close();
worldPrep.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
worldPrep.addEventListener('close',()=>{preparedBattle=null;});
$('worldPrepStart').onclick=()=>run(async()=>{
 if(!preparedBattle||preparedBattle.character!==id()||(!preparedBattle.start&&preparedBattle.map!==world?.map?.id))return;
 const {character,encounter,start,fail}=preparedBattle,techniqueId=$('worldPrepTechniques').querySelector('[aria-pressed="true"]')?.dataset.technique;
 const beans={};
 for(const [color] of prepBeans)beans[color]=$('worldPrepBeans').querySelector('[data-bean="'+color+'"]').getAttribute('aria-pressed')==='true';
 for(const range of $('worldPrepBeans').querySelectorAll('input'))beans[range.dataset.key]=Number(range.value);
 $('worldPrepStatus').textContent='';
 try{await api.saveWorldSettings(character,{waveEnabled:!!techniqueId,beans,...(techniqueId?{techniqueId}:{})});if(start){worldPrep.close();try{await start();}catch(error){fail(error);}return;}await api.startBattle(character,encounter);if(encounter.includes(':group:'))selectedEncounterSlots.clear();}
 catch(error){
  if(['world_battle_busy','world_loot_pending'].includes(error.message)){
   worldPrep.close();hiddenBattleId=null;await refresh();return;
  }
  if(error.message==='boss_daily_limit'){$('worldPrepStatus').textContent='Dzisiejszy limit zwycięstw nad tym bossem został wykorzystany.';return;}
  $('worldPrepStatus').textContent='Błąd: '+error.message;throw error;
 }
 worldPrep.close();await refresh();
},true);
let hiddenBattleId=null,shownBattleId=null,lootSelection=new Set();
function syncWorldBattleWindow(battle){
 const dialog=$('engineBattlePanel');
 // Okno w ukrytej sekcji Świat nie jest widoczne nawet po showModal().
 const parent=document.querySelector(battle?.tower?'section[data-page="power-tower"]':'section.engine-world');
 if(parent&&parent!==dialog.parentElement){if(dialog.open)dialog.close();parent.append(dialog);}
 const visible=(battle?.tower?currentPage==='power-tower':currentPage==='world')&&!$('game').hidden&&battle&&!battle.lootClaimed&&(battle.status==='running'||!battle.tower||battle.id===shownBattleId)&&hiddenBattleId!==battle.id;
 if(visible&&!dialog.open&&!document.querySelector('dialog[open]'))dialog.showModal();
 else if(!visible&&dialog.open)dialog.close();
 $('battleShow').hidden=true; // jak w main: okno walki otwiera się z panelu bocznego
}
function battleMeter(label,value,max,kind){
 const row=document.createElement('div'),caption=document.createElement('span'),bar=document.createElement('progress');row.className='engine-battle-meter '+kind;
 caption.textContent=label+': '+displayNumber(value)+' / '+displayNumber(max);bar.max=Math.max(1,Number(max)||1);bar.value=Math.max(0,Math.min(bar.max,Number(value)||0));bar.setAttribute('aria-label',caption.textContent);row.append(caption,bar);return row;
}
// Reuse existing battle elements during polling; do not replace portrait images or progress bars.
function syncBattleChildren(parent,children){
 for(let i=0;i<children.length;i++){
  const next=children[i],current=parent.childNodes[i];
  if(!current){parent.append(next);continue;}
  if(current.nodeType!==next.nodeType||current.nodeName!==next.nodeName){current.replaceWith(next);continue;}
  if(current.nodeType===3){if(current.nodeValue!==next.nodeValue)current.nodeValue=next.nodeValue;continue;}
  for(const name of current.getAttributeNames())if(!next.hasAttribute(name))current.removeAttribute(name);
  for(const name of next.getAttributeNames()){const value=next.getAttribute(name);if(current.getAttribute(name)!==value)current.setAttribute(name,value);}
  syncBattleChildren(current,Array.from(next.childNodes));
 }
 while(parent.childNodes.length>children.length)parent.lastChild.remove();
}
let previousBattleVitals=null,battleLootSignature=null;
function battleEffects(target,effects){
 const row=document.createElement('div');row.className='engine-battle-effects';
 for(const [label,kind] of effects){const tag=document.createElement('span');tag.className='engine-effect '+kind;tag.textContent=label;row.append(tag);}
 if(row.children.length)target.append(row);
}
function battleHpChange(target,previous,current){
 if(!Number.isFinite(previous)||!Number.isFinite(current)||previous===current)return;
 const delta=current-previous,tag=document.createElement('span');tag.className='engine-hp-change '+(delta<0?'damage':'heal');
 tag.textContent=(delta>0?'+':'−')+displayNumber(Math.abs(delta));tag.title='Zmiana HP od ostatniej synchronizacji';target.append(tag);
}
// Sześć slotów efektów pod paskiem HP (statusSlots w main); aktywne efekty wypełniają kolejne sloty.
function statusSlots(container,effects){
 const key=JSON.stringify(effects);if(container.dataset.effects===key&&container.children.length===Math.max(6,effects.length))return;container.dataset.effects=key;
 container.replaceChildren(...Array.from({length:Math.max(6,effects.length)},(_,i)=>{const slot=document.createElement('span');slot.className='world-status-slot';const effect=effects[i];
  if(effect){slot.title=effect[0];if(effect[1]){const img=document.createElement('img');img.src='/engine-art/items/'+effect[1];img.alt='';img.style.cssText='width:100%;height:100%;object-fit:contain';slot.append(img);}else slot.textContent=effect[2]??'';}
  else slot.title='Pusty slot efektu';return slot;}));
}
// Liczba obrażeń na pasku HP; na karcie najwyżej trzy, najstarsza znika.
function damageNumber(layer,kind,amount){
 if(!layer||!kind||!(amount>0))return;
 layer.insertAdjacentHTML('beforeend',damageSvg(kind,'-'+displayNumber(amount)));
 const number=layer.lastElementChild;setTimeout(()=>number.remove(),damageMs(kind));
 while(layer.children.length>3)layer.firstElementChild.remove();
}
// Po powrocie do karty zaległe ciosy nie są odtwarzane.
document.addEventListener('visibilitychange',()=>{previousBattleVitals=null;});
for(const [toggle,target] of [['worldToggleLog','worldBattleLogRows'],['worldToggleLoot','battleLoot'],['worldToggleActive','battleBeans']]){
 $(toggle).onclick=()=>{const el=$(target),hidden=el.classList.toggle('collapsed');$(toggle).setAttribute('aria-expanded',String(!hidden));$(toggle).querySelector('span').textContent=hidden?'⌄':'⌃';};
}
// Pasek technik jak w main: ikona z odliczaniem odnowienia albo informacja o braku technik.
function renderBattleTechniques(b){
 const strip=$('battleTechniques');strip.hidden=b.status!=='running'||!!b.manualTower;
 const technique=b.hero?.technique,signature=technique?[id(),technique.id,technique.level].join(':'):'none';
 if(strip.dataset.signature!==signature){
  strip.dataset.signature=signature;strip.replaceChildren();
  if(!technique){const empty=document.createElement('span');empty.className='world-muted';empty.textContent='Nie wybrano technik do tej walki.';strip.append(empty);}
  else{
   const known=techniqueCatalog?.character===id()?techniqueCatalog.techniques.find(t=>t.id===technique.id):null,name=known?.name??'Technika';
   const entry=document.createElement('div');entry.className='world-technique-entry';entry.title=name;
   entry.innerHTML='<div class="world-technique-icon"><div class="world-technique-shade"></div><span class="world-technique-time"></span></div>';
   entry.firstChild.prepend(techniqueImage({id:technique.id,level:technique.level??known?.level},{alt:name}));
   strip.append(entry);
  }
 }
 if(!technique)return;
 const left=technique.remainingMs;
 strip.querySelector('.world-technique-shade').style.height=Math.min(100,left*100/Math.max(1,technique.cooldownMs??20000))+'%';
 strip.querySelector('.world-technique-time').textContent=left>0?Math.ceil(left/1000)+'s':'';
}
// [40c] Efekty technik w oknie walki na mapie.
const effectSlotLabels={shield:['Tarcza','🛡️',''],guard:['Redukcja obrażeń','🧱',' tur'],dodge:['Unik','💨',' tur'],regenHp:['Regeneracja HP','💚',' tur'],regenKi:['Regeneracja KI','💙',' tur'],counter:['Kumulacja','💢',' tur'],charge:['Ładowanie','⏳',' tur'],gathered:['Zebrana energia','✨','%'],stun:['Ogłuszenie','💫',' tur'],bleed:['Krwawienie','🩸',' tur'],candy:['Cukierek','🍬',' tur'],absorb:['Wchłonięcie','🌀',' tur']};
const effectSlots=effects=>Object.entries(effects??{}).filter(([key])=>effectSlotLabels[key]).map(([key,n])=>{const [name,icon,unit]=effectSlotLabels[key];return [name+' · '+displayNumber(n)+unit,null,icon];});
function renderBattlePanel(w){
 const b=w?.battle;
 if(currentPage==='power-tower')powerTower.sync(b);
 if(b?.id!==shownBattleId){shownBattleId=b?.id??null;hiddenBattleId=b?.tower&&b.status!=='running'?b.id:null;lootSelection.clear();}
 syncWorldBattleWindow(b);
 $('manualTower').hidden=!b?.manualTower;$('battleEnemies').hidden=!!b?.manualTower;
 if(!b){previousBattleVitals=null;battleLootSignature=null;return;}
 renderBattleTechniques(b);
 const previous=previousBattleVitals?.id===b.id?previousBattleVitals:null;
 const changed=previous&&previous.version!==b.version;
 // Nagłówek jak w main: „BŁĘKITNA LAGUNA · EXPowisko” / „DUNGEON · Piętro”.
 $('battleLocation').textContent=b.tower?'WIEŻA MOCY · Piętro '+b.tower.floor+' · '+(b.tower.group>=b.tower.groups?'Strażnik Piętra':'Grupa '+(b.tower.group+1)+' / '+b.tower.groups):b.manualTower?'DUNGEON · Piętro '+b.manualTower.floor+' / '+b.manualTower.floors:b.dungeon?'DUNGEON · Piętro '+b.dungeon.floor+' / '+b.dungeon.floors+' · fala '+b.dungeon.wave+'/'+b.dungeon.waves:(w.map?.name??'Świat').toLocaleUpperCase('pl')+(b.worldBoss?' · WORLD BOSS':b.mode==='boss'?'':' · EXPowisko');
 const outcomes={win:'Walka zakończona!',loss:'Walka zakończona!',expired:'Walka zakończona!',stopped:'Walka zakończona!'};
 $('battleTitle').textContent=b.status==='running'?(b.behindMs?'⏳ Nadrabianie walki — zostało '+Math.ceil(b.behindMs/60000)+' min':'⚔️ Trwająca walka'):outcomes[b.outcome]??'Walka zakończona!';
 const fmt=v=>displayNumber(v);
 // Bohater i przeciwnicy w markupie z main (world-hero-grid, world-health z animacją ubytku HP i sloty efektów).
 const host=$('battleHero'),vitals=b.hero;
 if(!host.querySelector('.world-hero-grid')){
  host.innerHTML='<div class="world-character-name"><strong></strong></div><div class="world-hero-grid"><div><div class="world-vital-label"><span>Twoje HP</span><span data-hp></span></div><div class="world-health hero"><span class="world-hp-trail"></span><span class="world-hp-fill"></span><div class="world-damage-layer"></div></div><div class="world-status-slots" aria-label="Statusy postaci"></div></div><div><div class="world-vital-label"><span>Twoje KI</span><span data-ki></span></div><div class="world-health ki"><span></span></div></div></div>';
 }
 host.querySelector('.world-character-name strong').textContent=view?.profile?.name??'Postać';
 const heroPct=100*Number(vitals.hp)/Math.max(1,Number(vitals.maxHp));
 host.querySelector('.world-hero-grid .hero .world-hp-fill').style.width=host.querySelector('.world-hero-grid .hero .world-hp-trail').style.width=heroPct+'%';
 host.querySelector('[data-hp]').textContent=fmt(vitals.hp)+'/'+fmt(vitals.maxHp);
 host.querySelector('.world-health.ki span').style.width=(100*Number(vitals.ki)/Math.max(1,Number(vitals.maxKi)))+'%';
 host.querySelector('[data-ki]').textContent=fmt(vitals.ki)+'/'+fmt(vitals.maxKi);
 statusSlots(host.querySelector('.world-status-slots'),b.status!=='running'?[]:[...(b.hero.greenRemainingMs>0?[['Zielona Fasolka Zen · '+Math.ceil(b.hero.greenRemainingMs/1000)+' s','fasolka-zen-green.png']]:[]),...effectSlots(b.hero.effects)]);
 const heroLayer=host.querySelector('.world-hero-grid .hero .world-damage-layer'),hits=freshHits(b,previous?.at);
 if(b.manualTower)renderManualTower(b,b.status==='running');
 const enemies=$('battleEnemies');enemies.style.setProperty('--enemy-count',String(Math.max(1,Math.min(3,b.enemies.length))));
 const signature=b.id+':'+(b.tower?b.tower.floor+':'+b.tower.group+':':'')+b.enemies.map(e=>e.slot??e.id).join(',');
 if(enemies.dataset.signature!==signature){
  enemies.dataset.signature=signature;enemies.replaceChildren();
  for(const enemy of b.enemies){
   const card=document.createElement('div');card.className='world-enemy';
   const title=document.createElement('strong');title.textContent=enemy.name??w.map?.encounters?.find(e=>e.id===enemy.id)?.name??enemy.id;
   const level=document.createElement('small');level.innerHTML='<span data-level></span> · <span data-hp-text></span> HP';
   const bar=document.createElement('div');bar.className='world-health monster';bar.innerHTML='<span class="world-hp-trail"></span><span class="world-hp-fill"></span><div class="world-damage-layer"></div>';
   const slotsBox=document.createElement('div');slotsBox.className='world-status-slots';slotsBox.setAttribute('aria-label','Statusy potwora');
   const face=enemyPortrait(title.textContent,'realm-mob-face');
   // World Boss ma własną grafikę z kreatora (także wgrany PNG).
   if(b.tower){
    const row=(b.tower.group>=b.tower.groups?2:0)+(b.tower.floor+b.tower.group)%2;
    face.src='/engine-art/ui/tower/guards.webp';
    const crop=document.createElement('span');crop.className='realm-mob-face';crop.style.overflow='hidden';crop.style.display='block';
    face.style.cssText='display:block;width:400%;height:400%;max-width:none;max-height:none;transform:translateY(-'+row*25+'%)';face.className='';crop.append(face);
    card.append(crop,title,level,bar,slotsBox);enemies.append(card);continue;
   }
   if(b.worldBoss?.image)face.src='/engine-art/'+b.worldBoss.image.slice(7);
   card.append(face,title,level,bar,slotsBox);enemies.append(card);
  }
 }
 b.enemies.forEach((enemy,i)=>{
  const card=enemies.children[i];if(!card)return;
  card.classList.toggle('defeated',enemy.hp<=0);
  card.querySelector('[data-level]').textContent='Poziom '+(enemy.level??'—');card.querySelector('[data-hp-text]').textContent=fmt(enemy.hp)+'/'+fmt(enemy.maxHp);
  const pct=100*Number(enemy.hp)/Math.max(1,Number(enemy.maxHp));card.querySelector('.world-hp-fill').style.width=card.querySelector('.world-hp-trail').style.width=pct+'%';
  const effects=[];if(b.status==='running'&&enemy.hp>0){if(enemy.stunRemainingMs>0)effects.push(['Ogłuszenie · '+Math.ceil(enemy.stunRemainingMs/1000)+' s',null,'💫']);if(enemy.bleedTicks>0)effects.push(['Krwawienie · '+enemy.bleedTicks,null,'🩸']);effects.push(...effectSlots(enemy.effects));}
  statusSlots(card.querySelector('.world-status-slots'),effects);
  const layer=card.querySelector('.world-damage-layer');
  showEnemyHits(layer,enemy.key,hits,damageNumber);
 });
 enemies.classList.toggle('world-group-defeated',b.status==='running'&&b.enemies.length>0&&b.enemies.every(e=>e.hp<=0));
 for(const hit of hits)if(hit.side==='enemy')damageNumber(heroLayer,damageKind(hit),hit.damage);
 previousBattleVitals={id:b.id,version:b.version,heroHp:vitals.hp,at:Math.max(previous?.at??0,b.processedThrough)};
 const totals=$('battleTotals'),elapsed=Math.max(1,(b.processedThrough-b.started)/1000);
 // Kafle statystyk jak w main: wielkie litery, ikona złota; po walce krótsze podpisy.
 const running=b.status==='running';
 const tiles=running?[['POKONANE POTWORY',b.kills],['ZDOBYTE ZŁOTO',b.earnedGold,true],['ZDOBYTE PRZEDMIOTY',b.lootCount??b.pendingLoot.reduce((sum,item)=>sum+item.quantity,0)],['ZADANE OBRAŻENIA',b.totalDamage],['ŚREDNIE OBRAŻENIA/S',b.totalDamage==null?null:b.totalDamage/elapsed],['ZDOBYTE DOŚWIADCZENIE',b.earnedXp]]
  :[['POKONANE POTWORY',b.kills],['ZŁOTO',b.earnedGold,true],['PRZEDMIOTY',b.lootCount??b.pendingLoot.reduce((sum,item)=>sum+item.quantity,0)],['ZADANE OBRAŻENIA',b.totalDamage],['ŚR. DPS',b.totalDamage==null?null:b.totalDamage/elapsed,false,'/s'],['ZDOBYTE EXP',b.earnedXp]];
 if(b.tower)tiles.push(['TRAFIENIA POSTACI',b.tower.hits?.hero??0]);
 totals.classList.toggle('world-live-stats',running);
 syncBattleChildren(totals,tiles.map(([label,value,gold,suffix=''])=>{
  const card=document.createElement('div'),amount=document.createElement('strong'),caption=document.createElement('small');
  if(gold){const icon=document.createElement('img');icon.className='dbi-gold-icon';icon.src='/engine-art/ui/gold.png';icon.alt='';icon.width=icon.height=16;amount.append(icon);}
  amount.append(displayNumber(value)+suffix);caption.textContent=label;card.append(amount,caption);return card;
 }));
 // Łup: w trakcie walki zwijana sekcja „Zdobyte łupy”, po walce „Zdobyty łup” ze skrótami sprzedaży.
 $('worldToggleLoot').hidden=!running;$('battleLootTitle').hidden=running;$('battleLootNote').hidden=running;
 // Po walce main pokazuje tylko podsumowanie i łup (bez pasków bohatera, przeciwników i przebiegu).
 $('battleHero').hidden=!running;
 // Ręczna Wieża ma HP i KI w swoim panelu; z karty bohatera zostają tylko sloty statusów.
 $('battleHero').classList.toggle('slots-only',!!b.manualTower);$('battleEnemies').hidden=!running||!!b.manualTower;$('worldBattleLog').hidden=!running||!!b.manualTower;
 $('battleLootSection').classList.toggle('world-loot-compact',running);
 $('worldBattleLog').hidden=!!b.manualTower||b.status!=='running';
 const log=$('worldBattleLogRows');
 if(changed||!previous){
  const actions={attack:'Atak',technique:'Technika',bleed:'Krwawienie',dodge:'Unik',gather:'Zbieranie energii',charge:'Ładowanie',intercept:'Technika przechwycona'};
  log.replaceChildren(...(b.log??[]).map(event=>{
   const line=document.createElement('div');line.className=event.side==='hero'?'battle-log-hero':'battle-log-enemy';
   line.textContent=(event.side==='hero'?'Wojownik':'Przeciwnik')+' · '+(actions[event.kind]??event.kind)+(['dodge','gather','charge','intercept'].includes(event.kind)?'':' · '+displayNumber(event.damage)+' obrażeń')+(event.critical?' · krytyczne':'');
   return line;
  }));
 }
 const loot=$('battleLoot');
 const selectable=(b.pendingLoot??[]).filter(i=>i.sellable===true);const valid=new Set(selectable.map(i=>i.index));for(const index of lootSelection)if(!valid.has(index))lootSelection.delete(index);
 const recovering=!!lootRecovery&&lootRecovery.character===id();
 $('battleSaleControls').hidden=b.status!=='finished'||b.lootClaimed||!b.pendingLoot.length;
 $('lootKeepAll').disabled=dimmed()||recovering;$('lootSellAll').disabled=dimmed()||recovering||!selectable.length;
 const saleTotal=selectable.filter(i=>lootSelection.has(i.index)).reduce((sum,i)=>sum+BigInt(i.saleGold),0n);
 const lootTotal=(b.pendingLoot??[]).reduce((n,i)=>n+Number(i.quantity),0),sellCount=selectable.filter(i=>lootSelection.has(i.index)).reduce((n,i)=>n+Number(i.quantity),0);
 $('lootSaleSummary').textContent=b.status==='finished'&&!b.lootClaimed&&lootTotal?'Do sprzedaży: '+sellCount+' przedmiotów · '+displayNumber(saleTotal.toString())+' złota. Do ekwipunku: '+(lootTotal-sellCount)+' przedmiotów.':'';
 const lootSignature=JSON.stringify([b.id,b.status,b.lootClaimed,b.pendingLoot,b.droppedLoot,Array.from(lootSelection),dimmed(),recovering]);
 if(lootSignature!==battleLootSignature){
 battleLootSignature=lootSignature;loot.replaceChildren();
 // Kafelki łupu jak lootTiles w main: kliknięcie zaznacza przedmiot do sprzedaży (zielona ramka i ✓).
 for(const item of (b.status==='running'?b.droppedLoot:b.pendingLoot)??[]){
  const known=(view.inventory.items??[]).find(i=>i.definition_id===item.definitionId)?.definition;
  const tile=lootTile(item,{known,selected:item.sellable&&lootSelection.has(item.index)});
  tile.disabled=!item.sellable||busy||recovering||b.status!=='finished';
  tile.onclick=()=>{if(!item.sellable)return;if(lootSelection.has(item.index))lootSelection.delete(item.index);else lootSelection.add(item.index);renderBattlePanel(w);};
  loot.append(tile);
 }
 if(!loot.children.length){const empty=document.createElement('span');empty.className='world-muted';empty.textContent=b.lootClaimed?'Łup odebrany.':'Brak przedmiotów z mobów.';loot.append(empty);}
 }
 $('battleStop').hidden=b.status!=='running';$('battleSettle').hidden=b.status!=='running'||!battlePollPaused;$('battleClaim').hidden=b.status!=='finished'||b.lootClaimed||!b.pendingLoot.length;
}
$('lootKeepAll').onclick=()=>{lootSelection.clear();renderBattlePanel(world);};
$('lootSellAll').onclick=()=>{lootSelection=new Set((world?.battle?.pendingLoot??[]).filter(i=>i.sellable===true).map(i=>i.index));renderBattlePanel(world);};
$('battleHide').onclick=()=>{hiddenBattleId=world?.battle?.id??null;renderBattlePanel(world);};
$('engineBattlePanel').addEventListener('cancel',event=>{event.preventDefault();$('battleHide').click();});
$('engineBattlePanel').addEventListener('click',event=>{if(event.target!==$('engineBattlePanel'))return;const rect=event.target.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)$('battleHide').click();
});
$('battleShow').onclick=()=>{hiddenBattleId=null;renderBattlePanel(world);};
const worldArtCache=new Map();
function worldImage(path){
 if(typeof path!=='string'||!/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(path))return null;
 if(!worldArtCache.has(path)){
  const image=new Image();worldArtCache.set(path,image);image.onload=()=>{if(world?.map)renderWorldOverview();};image.src='/engine-art/'+path.slice(7);
  if(worldArtCache.size>160)worldArtCache.delete(worldArtCache.keys().next().value);
 }
 const image=worldArtCache.get(path);return image?.complete&&image.naturalWidth?image:null;
}
let worldCanvasTransform=null,worldFacing=0,worldWalkUntil=0;
const reducedWorldMotion=matchMedia('(prefers-reduced-motion: reduce)');
let presenceView=null,presencePending=false,peerTracks=new Map(),peerList='';
const presenceRhythm=presencePace();
// Cooldowny ataków na graczy z listy pola: id postaci → performance.now(), od kiedy wolno znów atakować. Napis z wynikiem walki błyskawicznej unosi się nad spritem gracza.
const pvpCooldowns=new Map();
let pvpFloat=null;
const peersMoving=time=>[...peerTracks.values()].some(t=>peerPosition(t,time).moving);
function visibleRegistry(){return presenceView&&presenceView.character===id()&&presenceView.mapId===world?.map?.id&&performance.now()-presenceView.received<10000?presenceView.registry??[]:[];}
// World Bossy: serwer podaje ścieżkę i czas startu, pozycję liczymy co klatkę.
let bossContact=null;
function visibleBosses(){
 const v=presenceView;
 if(!v?.bosses?.length||v.character!==id()||v.mapId!==world?.map?.id||performance.now()-v.received>10000)return [];
 return v.bosses.flatMap(b=>{const at=bossPosition(b.path,b.since,Date.now()+v.clockOffset);return at&&!(world.battle?.status==='running'&&world.battle.worldBoss?.id===b.id)?[{...b,...at,cooldown:Math.max(0,b.cooldownMs-(performance.now()-v.received))}]:[];});
}
// Światowy boss stoi w miejscu i sam bije stojących na jego polu (32 px), więc tu tylko go pokazujemy.
function visibleGroupBosses(){
 const v=presenceView;
 return v&&v.character===id()&&v.mapId===world?.map?.id&&performance.now()-v.received<10000?v.groupBosses??[]:[];
}
function groupBossHere(){
 const p=world?.position,tile=n=>Math.floor(n/32);
 return p&&visibleGroupBosses().find(b=>tile(b.x)===tile(p.x)&&tile(b.y)===tile(p.y));
}
function renderGroupBossSide(){
 const boss=groupBossHere();
 let box=$('worldGroupBoss');
 // Usunięty przycisk 🔍 nie dostaje mouseleave, więc dymek trzeba zdjąć ręcznie.
 const hideTip=()=>box?.querySelector('.world-mob-stats-trigger')?.onmouseleave?.();
 if(!boss){hideTip();box?.remove();return;}
 const s=boss.stats,signature=JSON.stringify([boss.id,boss.name,boss.level,s]);
 if(!box){box=document.createElement('div');box.id='worldGroupBoss';$('worldRegistryPosition').before(box);}
 // Przebudowa tylko przy zmianie bossa; co rundę zmienia się samo HP, a dymek ma zostać otwarty.
 if(box.dataset.signature!==signature){
  hideTip();box.dataset.signature=signature;
  const name=document.createElement('strong');name.textContent=boss.name;box.replaceChildren(name);
  appendEncounterTools(box,{name:boss.name,opponent:true,stats:{level:boss.level,speed:s.speed,intelligence:s.intelligence,attack:s.attack,defense:s.defense,hp:s.hp}});
  box.append(document.createElement('small'));
 }
 const hp='HP '+displayNumber(boss.hp)+' / '+displayNumber(boss.maxHp)+' · boss sam atakuje co rundę';
 if(box.lastChild.textContent!==hp)box.lastChild.textContent=hp;
}
// Wpadnięcie na bossa zaczyna walkę; kolejna próba dopiero po odejściu i ponownym zetknięciu.
function checkBossContact(){
 const position=world?.position;
 const boss=position&&visibleBosses().find(b=>Math.hypot(b.x-position.x,b.y-position.y)<=bossTouchRadius);
 if(!boss){bossContact=null;return;}
 if(bossContact===boss.id||busy||boss.cooldown>0||world.battle?.status==='running'||pendingLootBattle(world)||!movementAllowed())return;
 bossContact=boss.id;
 const character=id();
 void run(async()=>{
  try{await api.startBattle(character,'worldboss:'+boss.id);}
  catch(error){
   const text={world_boss_busy:'Ktoś już walczy z tym bossem.',world_boss_gone:'Boss właśnie zniknął.',world_boss_cooldown:'Po przegranej musisz chwilę odpocząć.'}[error.message];
   if(error.message==='encounter_access_denied'){bossContact=null;return;}
   if(!text)throw error;
   $('gameStatus').textContent=text;return;
  }
  await refresh();
 },true);
}
function visiblePeers(){return presenceView&&presenceView.character===id()&&presenceView.mapId===world?.map?.id&&performance.now()-presenceView.received<10000?presenceView.peers:[];}
async function refreshPresence(){
 const character=id(),mapId=world?.map?.id;
 if(presencePending||!character||!mapId||!api.authenticated()||document.hidden||currentPage!=='world')return;
 presencePending=true;presenceRhythm.sent(performance.now());
 try{const data=await api.worldPresence(character);if(character===id()&&mapId===world?.map?.id&&data.mapId===mapId&&currentPage==='world'){
  // Nadany albo odebrany tytuł GM: sam stan (i przyciski) dociąga zwykły odczyt przemian.
  if(worldForms.devil()!==undefined&&(typeof data.devilForm==='boolean')!==(typeof worldForms.devil()==='boolean'))void refreshQuickSlots(true);
  if(presenceView?.mapId!==mapId||presenceView?.character!==character)peerTracks=new Map();
  presenceView={character,mapId,peers:data.peers,registry:data.registry??[],instantFights:data.instantFights===true,bosses:data.bosses??[],groupBosses:data.groupBosses??[],clockOffset:data.now?data.now-Date.now():0,received:performance.now()};
  for(const entry of presenceView.registry){if(entry.cooldown>0)pvpCooldowns.set(entry.id,presenceView.received+entry.cooldown*1000);else pvpCooldowns.delete(entry.id);}peerTracks=trackPeers(peerTracks,data.peers,performance.now());presenceRhythm.read(data);
 }}
 catch{presenceView=null;presenceRhythm.read(null);}
 finally{
  presencePending=false;
  if(currentPage==='world'&&world?.map){
   renderWorldOverview();
   // Listę graczy przebudowujemy tylko, gdy ktoś doszedł albo zniknął (odczyt jest dwa razy na sekundę).
   const list=JSON.stringify([visiblePeers().map(p=>[p.id,p.name,p.level]),visibleRegistry().map(p=>[p.id,p.name,p.online,p.own,p.war===true,p.cooldown>0]),presenceView?.instantFights===true,visibleGroupBosses().map(b=>[b.id,b.hp])]);
   if(list!==peerList){peerList=list;if(!encounterStation)renderWorldRegistry();}
   if(!worldAnimationFrame&&(peersMoving(performance.now())||visibleBosses().length))worldAnimationFrame=requestAnimationFrame(drawWorldStep);
  }
 }
}
// Rytm odczytów: co 1 s przy innych graczach, co 2,5 s bez nich, co 4 s, gdy nikt się nie rusza (presencePace).
// Sprawdzamy co 100 ms, żeby własny krok przywrócił szybki rytm od razu, a nie po dłuższej przerwie.
setInterval(()=>{const now=performance.now();if(presenceRhythm.due(world?.position,now,visiblePeers().length>0)){presenceRhythm.sent(now);void refreshPresence();}},100);
let worldLastPosition=null,worldStepAnimation=null,worldAnimationFrame=0,worldStepDrawnAt=0;
function displayedWorldPosition(position,time){
 const anim=worldStepAnimation;
 if(!anim||anim.to!==position||time>=anim.start+anim.duration)return position;
 const progress=Math.max(0,(time-anim.start)/anim.duration);
 return {...position,x:anim.from.x+(position.x-anim.from.x)*progress,y:anim.from.y+(position.y-anim.from.y)*progress};
}
function animateWorldStep(from,to,duration){
 if(from.mapId!==to.mapId||(from.x===to.x&&from.y===to.y))return;
 const start=performance.now();
 worldStepAnimation={from:displayedWorldPosition(from,start),to,start,duration};
 if(!worldAnimationFrame)worldAnimationFrame=requestAnimationFrame(drawWorldStep);
}
function drawWorldStep(time){
 worldAnimationFrame=0;
 if(currentPage!=='world'||document.hidden)return;
 const anim=worldStepAnimation,shown=world?.position&&displayedWorldPosition(world.position,time);
 const running=anim&&anim.to===world?.position&&time<anim.start+anim.duration||peersMoving(time)||visibleBosses().length;
 if(frameDue({ownMoved:shown?.x!==worldLastPosition?.x||shown?.y!==worldLastPosition?.y,last:!running,sinceDrawn:time-worldStepDrawnAt})){worldStepDrawnAt=time;renderWorldOverview();}
 checkBossContact();
 if(running)worldAnimationFrame=requestAnimationFrame(drawWorldStep);
}
function renderWorldOverview(){
 const canvas=$('worldOverview'),ctx=canvas.getContext('2d'),map=world?.map;
 worldCanvasTransform=null;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#152b38';ctx.fillRect(0,0,canvas.width,canvas.height);
 if(!map||!Number.isFinite(map.width)||!Number.isFinite(map.height)||map.width<=0||map.height<=0)return;
 const actualPosition=world.position,time=performance.now(),position=displayedWorldPosition(actualPosition,time);
 if(worldLastPosition?.mapId!==position?.mapId){worldFacing=0;worldWalkUntil=0;}
 else if(position&&(position.x!==worldLastPosition?.x||position.y!==worldLastPosition?.y)){worldFacing=spriteDirection(worldLastPosition,position,worldFacing);worldWalkUntil=performance.now()+220;}
 worldLastPosition=position?{...position}:null;
 worldCanvasTransform=worldCamera(map,position,canvas.width,canvas.height,canvas.clientWidth?canvas.width/canvas.clientWidth:1);
 const {scale,ox,oy}=worldCanvasTransform;
 ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);ctx.beginPath();ctx.rect(0,0,map.width,map.height);ctx.clip();ctx.imageSmoothingEnabled=false;
 const renderer=globalThis.DBIEditorTerrain,points=mapMarkers(world);
 const playerMarker=points.find(point=>point.kind==='player');
 if(playerMarker&&position){playerMarker.x=position.x;playerMarker.y=position.y;}
 drawWorldGround(ctx,map,worldImage,renderer,time);
 drawWorldScenery(ctx,map,worldImage,renderer,time);
 for(const point of [...(map.markers??[]),...points.filter(point=>point.kind!=='player'&&point.kind!=='quest'&&point.kind!=='pickup')]){
  drawWorldMarker(ctx,point,map,worldImage,point.kind==='portal'&&reducedWorldMotion.matches?0:time);
 }
 for(const boss of visibleGroupBosses()){
  ctx.fillStyle='#14241c88';ctx.beginPath();ctx.ellipse(boss.x,boss.y+20,24,8,0,0,Math.PI*2);ctx.fill();
  const art=worldImage(boss.image);
  if(art)ctx.drawImage(art,boss.x-34,boss.y-42,68,68);
  mapBadge(ctx,boss.name,boss.x,boss.y-52,{time});
 }
 for(const boss of visibleBosses()){
  ctx.fillStyle='#14241c88';ctx.beginPath();ctx.ellipse(boss.x,boss.y+20,20,7,0,0,Math.PI*2);ctx.fill();
  const art=worldImage(boss.image);
  if(art)ctx.drawImage(art,boss.x-28,boss.y-34,56,56);
  mapBadge(ctx,boss.cooldown>0?boss.name+' · odpoczynek '+Math.ceil(boss.cooldown/1000)+' s':boss.name,boss.x,boss.y-44,{time});
 }
 const characters=[...visiblePeers().map(p=>({...p,...(peerTracks.has(p.id)?peerPosition(peerTracks.get(p.id),time):{}),kind:'peer'})),...points.filter(point=>point.kind==='player')];
 for(const point of characters){
  const player=point.kind==='player';
  const devil=player?worldForms.devil():point.devilForm,gm=typeof devil==='boolean';
  const dashSprite=gm?gmSprites.walk():player?heroSprite():raceSprite(point.raceId);
  if(dashSprite.complete&&dashSprite.naturalWidth){
   const moving=player?time<worldWalkUntil:point.moving;
   const frame=moving?Math.floor(time/(gm?130:145))%4:0;
   ctx.fillStyle='#14241c88';ctx.beginPath();ctx.ellipse(point.x,point.y+13,11,4,0,0,Math.PI*2);ctx.fill();
   ctx.save();ctx.translate(Math.round(point.x),Math.round(point.y));
   const facing=player?worldFacing:point.facing??0;
   // Devil form przykrywa przemianę rasy, ale jej nie wyłącza.
   if(!(devil===true&&gmSprites.devil(ctx,{moving,facing,time,introAge:player?worldForms.introAge(moving,time):undefined}))&&(!player||!worldForms.draw(ctx,dashSprite,frame,facing,time)))ctx.drawImage(dashSprite,frame*80,facing*96,80,96,-20,-34,40,50);
   ctx.restore();
  }
  // Własna postać ma ten sam podpis co inni: nick (u administracji z fioletowym „GM”), a nad nim aktywny tytuł.
  const who=player?view?.profile:point;
  if(who?.name){
   const form=player&&devil!==true?worldForms.activeId():'';
   const labelY=point.y-(form==='beast'||form==='namek-giant'?60:form==='mystic'||form==='namek-pakt-smoka'?48:40);
   mapBadge(ctx,who.name,point.x,labelY,{gm:Boolean(who.gm),time});
   const title=who.title;if(title)titleBadge(ctx,title,player?who.title_color:who.titleColor,point.x,labelY-16);
  }
  if(player&&pvpFloat){
   const age=time-pvpFloat.start;
   if(age>2600)pvpFloat=null;
   else{
    // Napis wyłania się ze sprita, unosi się i znika.
    const rise=Math.min(1,age/700),alpha=age<250?age/250:age>1900?Math.max(0,1-(age-1900)/700):1;
    ctx.save();ctx.globalAlpha=alpha;ctx.font='800 '+Math.round(14+8*rise)+'px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#fff6dcf0';ctx.strokeText(pvpFloat.text,point.x,point.y-14-70*rise);
    ctx.fillStyle=pvpFloat.color;ctx.fillText(pvpFloat.text,point.x,point.y-14-70*rise);ctx.restore();
   }
  }
 }
 drawWorldScenery(ctx,map,worldImage,renderer,time,true);
 for(const point of points.filter(point=>point.kind==='pickup'))drawWorldMarker(ctx,point,map,worldImage,time);
 for(const point of points.filter(point=>point.kind==='quest'))drawWorldMarker(ctx,point,map,worldImage,time);

 ctx.restore();
}
globalThis.DBIEditorTerrain.onReady(()=>{if(world?.map&&currentPage==='world')renderWorldOverview();});
let lastWorldAnimation=0;
function portalInView(map){
 const t=worldCanvasTransform,canvas=$('worldOverview');
 if(reducedWorldMotion.matches||t?.mapId!==map.id)return false;
 return map.portals?.some(portal=>{
  const x=portal.x*t.scale+t.ox,y=portal.y*t.scale+t.oy;
  return x+29*t.scale>=0&&x-29*t.scale<=canvas.width&&y+10*t.scale>=0&&y-66*t.scale<=canvas.height;
 });
}
setInterval(()=>{
 const map=world?.map,now=performance.now();
 if(currentPage!=='world'||!map||document.hidden)return;
 const every=redrawEvery({
  rafRunning:Boolean(worldAnimationFrame),fastFrame:worldForms.needsFastFrame(now),portal:portalInView(map),
  moving:()=>worldWalkUntil>0||pvpFloat||worldForms.active()||worldForms.devil()===true||visiblePeers().some(p=>p.devilForm)||world.pickups?.length||map.scenery?.some(p=>p.effect),
  // Na terenie poza kaflami ruszają się tylko woda, wykrzyknik misji i napis „GM”.
  terrainMoving:()=>Boolean(map.terrain)&&(globalThis.DBIEditorTerrain.hasWater(map)||questMapMarkers(world).length>0||Boolean(view?.profile?.gm)||visiblePeers().some(p=>p.gm)),
 });
 if(now-lastWorldAnimation<every)return;
 lastWorldAnimation=now;
 renderWorldOverview();
 if(now>=worldWalkUntil)worldWalkUntil=0;
},50);
$('worldOverview').addEventListener('click',event=>{
 const map=world?.map,t=worldCanvasTransform,canvas=$('worldOverview');if(!map||!t||t.mapId!==map.id||busy)return;
 const rect=canvas.getBoundingClientRect(),x=((event.clientX-rect.left)*canvas.width/rect.width-t.ox)/t.scale,y=((event.clientY-rect.top)*canvas.height/rect.height-t.oy)/t.scale;
 const portal=nearbyPortals(world.position,map).find(p=>Math.hypot(p.x-x,p.y-y)<=32);
 if(portal){$('portalId').value=portal.id;if(!$('portal').disabled)$('portal').click();return;}
 const pickup=nearbyPickups().find(p=>Math.hypot(p.x-x,p.y-y)<=32);
 if(pickup){$('pickupId').value=pickup.id;if(!$('pickupCollect').disabled)$('pickupCollect').click();return;}
 const hit=m=>Math.hypot(m.x-x,m.y-y)<=40||(!!m.art&&x>=m.x-(m.width??34)/2&&x<=m.x+(m.width??34)/2&&y>=m.y+(m.offsetY??0)-(m.height??49)&&y<=m.y+(m.offsetY??0));
 const trader=(map.markers??[]).filter(m=>m.kind==='npc'&&(m.traderId||m.smithId||m.hunterId||m.keeperId||m.fisher||m.markTraderId||m.elderKai)&&hit(m)).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 if(trader){openTrader(trader);return;}
 const distanceToQuest=p=>{const mark=questMarkPosition(map,p);return Math.min(Math.hypot(p.x-x,p.y-y),Math.hypot(mark.x-x,mark.y-y));};
 const nearbyQuests=questMapMarkers(world).filter(p=>distanceToQuest(p)<=22).sort((a,b)=>distanceToQuest(a)-distanceToQuest(b));
 if(nearbyQuests.length){openWorldQuest(nearbyQuests[0].questId);return;}
 const matchesMarker=m=>{
  if(Math.hypot(m.x-x,m.y-y)<=40)return true;
  if(m.kind!=='npc'||!m.art)return false;
  const bottom=m.y+(m.offsetY??0);
  return x>=m.x-(m.width??34)/2&&x<=m.x+(m.width??34)/2&&y>=bottom-(m.height??49)&&y<=bottom;
 };
 const marker=(map.markers??[]).filter(matchesMarker).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
 if(marker?.kind==='npc'){
  // Miejsce rozmowy z katalogu wskazuje tego NPC, nawet gdy mapa nie przypisuje mu questa.
  const quest=(world.catalog??[]).find(q=>q.id===marker.questId||q.point&&Math.hypot(q.point.x-marker.x,q.point.y-marker.y)<2);
  if(quest)openWorldQuest(quest.id);
  else $('gameStatus').textContent=marker.label+' — brak przypisanego dostępnego zadania.';
 }
 else if(marker?.kind==='boss'&&encounterStation===map.id+':boss'){bossOpen=true;renderWorldStation(world.map,world.position);}
 else if(marker?.kind==='mob'||marker?.kind==='dungeon'){
  const choice=$('encounterCards').querySelector('button');
  if(choice&&encounterStation===map.id+':'+marker.kind)choice.focus();
 }
});
function nearbyPickups(){
 const p=world?.position;
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return [];
 return (world.pickups??[]).filter(i=>i.mapId===p.mapId&&Number.isFinite(i.x)&&Number.isFinite(i.y))
  .map(target=>({target,distance:Math.hypot(target.x-p.x,target.y-p.y)}))
  .filter(({distance})=>distance<=42).sort((a,b)=>a.distance-b.distance).map(({target})=>target);
}
function renderPickups(){
 const near=nearbyPickups();
 // Lista przedmiotów nie jest pokazywana: klawisz E i kliknięcie przedmiotu na mapie korzystają z niej w ukryciu.
 preserveOptions('pickupId',near.map(i=>[i.id,i.name+' ×'+i.amount]));
 $('pickupCollect').disabled=dimmed()||!world?.available||!$('pickupId').value||world?.battle?.status==='running'||!!view?.training;
}
// Teksty wbudowanych misji z dbiActiveMissions w main: [nazwa, lokalizacja, opis, tekst „gotowe”].
const legacyJournal=(()=>{const L='Błękitna Laguna · Opiekun Laguny',I='Wyspa Genialnego Żółwia · Wielki Mistrz',F='Dziki Las · Genialny Żółw',M='Góra Króla Lasu · Genialny Żółw',S='Stadion 1 · Genialny Żółw',C='Las Centralny · ';
 const turniej=n=>['Turniej: '+n,'Stadion 1 · Turniej','Pokonaj '+n+' w walce turniejowej.','Potwierdź zwycięstwo w centrum stadionu.'];
 return {'lagoon-training-dummies:1':['Oczyść Błękitną Lagunę',L,'Pokonaj 10 Kukieł Treningowych na EXPowisku.','Wróć do Opiekuna Laguny i odbierz Upominek Startowy.'],
 'lagoon-white-belt:1':['Próba Białego Pasa',L,'Przynieś Opiekunowi Laguny zwykły Biały Pas z inwentarza. Założony pas nie zalicza zadania.','Wróć do Opiekuna Laguny i wymień pas na Biały Pas +1.'],
 'island-master-training:1':['Trening u Wielkiego Mistrza',I,'Pokonaj 20 uczniów mistrza.','Wróć do Wielkiego Mistrza.'],
 'island-master-training:3':['Próba z Krillinem',I,'Pokonaj Krillina w pojedynku.','Wróć do Wielkiego Mistrza po nagrodę.'],
 'island-master-training:5':['Wyprawa na obóz treningowy',I,'Osiągnij poziom 5.','Wróć do Wielkiego Mistrza, aby wyruszyć.'],
 'forest-roshi:0':['Kamień Żółwia',F,'Zdobądź i oddaj Kamień Żółwia.','Oddaj kamień Genialnemu Żółwiowi.'],
 'forest-roshi:1':['Trening ducha',F,'Zdobądź jeden punkt rozwoju ducha.','Wróć do Genialnego Żółwia.'],
 'forest-roshi:2':['Dzikie zwierzęta',F,'Pokonaj 30 dzikich zwierząt.','Wróć po Magiczny Czerwony Kij +4.'],
 'forest-roshi:3':['Ratunek Góry Króla',F,'Osiągnij poziom 10.','Wróć do Genialnego Żółwia.'],
 'forest-bulma:1':['Smocze kule dla Bulmy','Dziki Las · Bulma','Zbierz 7 Małych Smoczych Kul.','Oddaj kule Bulmie.'],
 'forest-bulma:2':['Nagroda od Bulmy','Dziki Las · Bulma','Porozmawiaj z Bulmą, aby otrzymać kapsułę.','Odbierz specjalną kapsułę.'],
 'mountain-wanderer:1':['Nauczka dla zamachowców','Góra Króla Lasu · Wędrowiec','Pokonaj 50 Zamachowców Góry (każdy wariant).','Wróć do Wędrowca i odbierz +50 do wszystkich statystyk.'],
 'mountain-wanderer:3':['Fasolka dla żony Wędrowca','Góra Króla Lasu · Wędrowiec','Oddaj Czerwoną Fasolkę Zen ×1.','Wróć do Wędrowca, aby otrzymać +50 do obrony.'],
 'mountain-roshi:0':['Płonąca Góra Króla',M,'Osiągnij poziom 20.','Porozmawiaj z Genialnym Żółwiem.'],
 'mountain-roshi:1':['Kamehameha mistrza',M,'Obejrzyj technikę mistrza i odbierz +50 KI.','Wróć do Genialnego Żółwia.'],
 'mountain-roshi:2':['Podstawy Fali Uderzeniowej',M,'Poproś mistrza o naukę techniki.','Odbierz technikę Fala Uderzeniowa.'],
 'mountain-roshi:3':['Światowy turniej sztuk walk',M,'Osiągnij poziom 25 i wyrusz na Stadion 1.','Porozmawiaj z Genialnym Żółwiem, aby wyruszyć.'],
 'stadium-first-tournament:0':['Kimono szkoły żółwia',S,'Odbierz strój treningowy szkoły żółwia.','Porozmawiaj z Genialnym Żółwiem.'],
 'stadium-first-tournament:1':turniej('Giran'),'stadium-first-tournament:2':turniej('Nam'),'stadium-first-tournament:3':turniej('Jackie Chun'),
 'stadium-first-tournament:4':['Pożegnanie mistrza',S,'Porozmawiaj z mistrzem po finale.','Wróć na środek stadionu.'],
 'stadium-first-tournament:5':['Samotna podróż','Stadion 1 · Wrota','Posiadaj Pas Chwały i wyrusz w podróż.','Podejdź do wrót stadionu.'],
 'central-forest-woodcutter:1':['Pierwsza podróż',C+'Drwal','Pokonaj Żołnierza Czerwonej Wstęgi.','Kontynuuj zadanie u Drwala.'],
 'central-forest-woodcutter:2':['Pierwsza podróż',C+'Drwal','Porozmawiaj z Drwalem.','Kontynuuj zadanie u Drwala.'],
 'central-forest-woodcutter:3':['Pierwsza podróż',C+'Drwal','Porozmawiaj z Drwalem.','Kontynuuj zadanie u Drwala.'],
 'central-forest-fisherman:1':['Zagubiona pamiątka rodzinna',C+'Rybak','Pokonaj 100 Leśnych Wojowników.','Wróć do Rybaka.'],
 'central-forest-fisherman:2':['Zagubiona pamiątka rodzinna',C+'Rybak','Pokonaj Leśnego Wojownika (Boss).','Wróć do Rybaka.'],
 'central-forest-fisherman:3':['Zagubiona pamiątka rodzinna',C+'Rybak','Oddaj Starą Pamiątkę Rodzinną.','Wróć do Rybaka.'],
 'central-forest-lost-father:1':['Zaginiony Ojciec',C+'Zagubiona Kobieta','Oddaj Pierścień Ojca.','Wróć do Zagubionej Kobiety z pierścieniem.']};})();
const questRequirementLabels={none:'Rozmowa',level:'Osiągnij poziom',kill:'Pokonaj przeciwników',boss:'Pokonaj bossa',story:'Pokonaj przeciwnika fabularnego',climb:'Ukończ wspinaczkę',item:'Zdobądź przedmiot',loot:'Zdobądź przedmiot','white-belt':'Zdobądź biały pas','spirit-point':'Zdobądź punkty rozwoju ducha',quest:'Ukończ zadanie','quest-victory':'Wygraj walkę fabularną',upgrade:'Ulepsz przedmiot',training:'Trenuj','catch-monkey':'Złap małpę','hit-grasshopper':'Uderz pasikonika'};
const minigameRequirements=['climb','catch-monkey','hit-grasshopper'];
// Dziennik misji jak dbiMissionsMarkup w main: tylko aktywne zadania z paskiem postępu.
// Nowe misje przyjmuje się u NPC na mapie (znaczniki zadań), tak jak w głównej wersji.
function renderQuestJournal(w){
 const journal=$('questState'),cards=$('questCards');
 journal.replaceChildren();cards.replaceChildren();cards.hidden=true;
 const entries=[];
 const mapName=mapId=>mapId===w?.map?.id?w.map.name:(world?.maps?.find?.(m=>m.id===mapId)?.name??w?.map?.name??'');
 // Wszystkie aktywne zadania z serwera (także z innych map), opisane jak dbiActiveMissions/dbiMissionsMarkup w main.
 for(const p of w?.quests??[]){
  if(p.completed)continue;
  const c=(w.catalog??[]).find(x=>x.id===p.quest_id&&x.started);
  const st=p.step??{},idx=Number(p.step_index)||0,req=st.requirement,need=Number(st.count)||0;
  const counted=['kill','boss','story','climb','training','spirit-point','catch-monkey','hit-grasshopper'].includes(req);
  const total=(counted||req==='item'||req==='loot'||req==='level')&&need>0?need:1;
  const have=req==='none'?1:req==='level'?(view?.profile?.level??1):counted?Math.min(total,Number(c?.counter??p.counter)||0):c?.requirementReady===true?total:0;
  const legacy=legacyJournal[p.quest_id+':'+idx];
  const target=questTargetName(st.target);
  const goal={none:'Porozmawiaj w punkcie zadania.','catch-monkey':'Złap małpę.','hit-grasshopper':'Uderz pasikonika młotkiem.',training:'Trenuj '+need+' h','spirit-point':'Zdobądź punkty rozwoju ducha: '+need,level:'Osiągnij poziom '+need,kill:'Pokonaj '+target,boss:'Pokonaj '+target,story:'Pokonaj '+(c?.enemy?.name??'przeciwnika fabularnego'),item:'Oddaj '+(c?.itemRequirements?.[0]?.name??target),loot:'Zdobądź '+(c?.itemRequirements?.[0]?.name??target),quest:'Ukończ „'+(c?.requiredQuestName??'zadanie')+'”',upgrade:'Oddaj do ulepszenia: '+(c?.itemRequirements?.[0]?.name??target)}[req]??questRequirementLabels[req]??req;
  entries.push({name:legacy?.[0]??p.name??p.quest_id,location:legacy?.[1]??[p.map_name??mapName(p.map_id),st.point,'Etap '+(idx+1)+'/'+(Number(p.total_steps)||1)].filter(Boolean).join(' · '),count:have,total,description:legacy?.[2]??goal,ready:legacy?.[3]??'Wróć do punktu zadania i porozmawiaj.'});
 }
 if(!entries.length){const p=document.createElement('p');p.className='dbi-missions-empty';p.textContent='Brak aktywnych questów';journal.append(p);journal.hidden=false;return;}
 for(const m of entries){
  const pct=Math.max(0,Math.min(100,Math.round(m.count/m.total*100)));
  const article=document.createElement('article');article.className='dbi-mission-entry';
  const top=document.createElement('div'),copy=document.createElement('div'),h=document.createElement('h3'),loc=document.createElement('span'),num=document.createElement('strong');
  top.className='dbi-mission-top';h.textContent=m.name;loc.textContent=m.location;num.textContent=m.count+'/'+m.total;copy.append(h,loc);top.append(copy,num);
  const track=document.createElement('div'),fill=document.createElement('div');track.className='dbi-mission-track';track.setAttribute('role','progressbar');track.setAttribute('aria-label','Postęp: '+m.name);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(m.total));track.setAttribute('aria-valuenow',String(m.count));
  fill.className='dbi-mission-fill';fill.style.width=pct+'%';track.append(fill);
  const desc=document.createElement('p');desc.className='dbi-mission-description';desc.textContent=m.description;
  article.append(top,track,desc);
  if(m.count>=m.total&&m.ready){const ready=document.createElement('p');ready.className='dbi-mission-ready';ready.textContent='✓ '+m.ready;article.append(ready);}
  journal.append(article);
 }
 journal.hidden=false;
}
const ascensionPicker=initAscensionPicker({api,characterId:()=>id(),host:$('questAscension'),onChange:()=>renderQuest()});
$('questReturn').onclick=()=>{if(worldQuestId)setWorldQuest();else showPage('world','Mapa świata');};
function renderQuest(){
 if(moving)walkStale=true;
 const q=selectedQuest();
 if(worldQuestId&&q?.id!==worldQuestId)setWorldQuest();
 const blocked=dimmed()||!world?.available||world?.battle?.status==='running'||!!view?.training||view?.spirit?.session?.status==='active';
 // Rozmowa z NPC jak w main: „📜 Imię NPC”, ramka „Wymagania: …” i „Akceptuj questa / Odrzuć”.
 const npcName=(world?.map?.markers??[]).find(m=>m.kind==='npc'&&m.questId===q?.id)?.label??q?.point?.label;
 // Misje z edytora (gm-map-editor.js w main) mają inny panel niż ręczne rozmowy z NPC: tytuł = nazwa misji, „Zamknij”, licznik w nawiasie.
 const editorQuest=/^(nowy-quest-|pierwsza-podroz-kontynuacja$)/.test(q?.id??'');
 $('questTitle').textContent=worldQuestId&&!editorQuest?'📜 '+(npcName||q?.name||'Rozmowa')+(q?.started&&!q.id.startsWith('island-')?' — misja':''):q?.name??'Rozmowa';
 $('questStage').textContent=q?(q.started?'Etap '+(q.stepIndex+1):'Nowa misja'):'';
 $('questStage').hidden=Boolean(worldQuestId);
 const npc=(world?.map?.markers??[]).find(m=>m.kind==='npc'&&m.questId===q?.id);
 const portrait=$('questPortrait');portrait.replaceChildren();portrait.hidden=!npc||Boolean(worldQuestId);
 if(npc){const label=document.createElement('strong');label.textContent=npc.label;portrait.append(label);if(npc.art&&/^assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(png|webp|jpe?g|gif)$/i.test(npc.art)&&!npc.source){const image=document.createElement('img');image.src='/engine-art/'+npc.art.slice(7);image.alt='';image.onerror=()=>image.remove();portrait.prepend(image);}}
 // Akapity jak dialogMarkup w main: pusta linia dzieli tekst na <p>.
 $('questDialog').replaceChildren(...questDialogParagraphs(questDialogText(q?.dialog)||'Brak zadań na tej mapie'));
 const goalOf=r=>{const verb={kill:'Pokonaj',boss:'Pokonaj',story:'Pokonaj',level:'Osiągnij poziom',item:'Zdobądź',climb:'Ukończ wspinaczkę'}[r.requirement]??(questRequirementLabels[r.requirement]??r.requirement);const lvl=view?.profile?.level??1;const have=r.counterReady!=null?r.counter??0:r.requirementReady===true?r.count:0;if(r.requirement==='training')return 'Trenuj '+(r.counter??0)+'/'+r.count+' h';if(editorQuest)return r.requirement==='level'?verb+' '+r.count+' ('+lvl+'/'+r.count+')':[verb,questTargetName(r.target)].filter(Boolean).join(' ')+(Number(r.count)>0?' ('+have+'/'+r.count+')':'');return r.requirement==='level'?verb+' '+r.count:[verb,questTargetName(r.target)].filter(Boolean).join(' ')+(Number(r.count)>0&&r.requirement!=='level'?' '+have+'/'+r.count:'');};
 const goalSource=q&&q.requirement!=='none'?q:null;
 for(const t of $('questPanel').querySelectorAll('.world-mob-stats-trigger'))t.onblur?.(); // dymek wisi w body, więc zamykamy go przed usunięciem lupy
 $('questGoal')?.remove();$('questOpponent')?.remove();$('questTravel')?.remove();
 // Zatwierdzenie etapu przeniesie postać, więc mówimy o tym nad przyciskami.
 if(q?.travel?.name){const travel=document.createElement('div');travel.id='questTravel';travel.className='world-quest-travel';travel.textContent='Podróż: '+q.travel.name;$('questStart').before(travel);}
 const needed=q?.itemRequirements??[],handIn=['item','loot','white-belt'].includes(goalSource?.requirement);
 // Walki i zależności mają napisy z main.
 const special=questGoalView(q,{level:view?.profile?.level??1});
 if(special?special.text:goalSource||needed.length){
  const goal=document.createElement('div');goal.id='questGoal';goal.className='world-quest-progress '+((special?special.done:q.requirementReady===true&&(q.requirement!=='none'||q.started))?'done':'pending');
  goal.classList.toggle('hand-in',handIn);goal.textContent=special?special.text:'Wymagania: '+(goalSource&&!handIn?goalOf(goalSource):'');
  goal.append(...needed.map(i=>questHandIn(i,editorQuest,q.requirement==='loot'?'Zdobądź':'Oddaj')));$('questDialog').after(goal);
 }
 if(special?.enemy&&q.enemy)renderQuestOpponent(q,special.enemy);

 const rewardLabels={'level-exp-pct':'EXP bieżącego poziomu (%)','missing-exp-pct':'Brakujące EXP (%)','stat-defense':'Obrona','max-hp':'Maks. HP','max-ki':'Maks. KI','attack-speed-pct':'Szybkość ataku (%)','technique-damage-pct':'Obrażenia technik (%)','exp':'EXP','gold':'Złoto','dragon-coins':'Smocze monety','premium':'Zeni','stat-all':'Wszystkie statystyki','stat-strength':'Siła','stat-speed':'Szybkość','stat-endurance':'Wytrzymałość','stat-intelligence':'Inteligencja','stat-ki':'KI','divine-ki':'Boska KI','technique-ascension':'Wyniesienie techniki'};
 // Nagrody jak w main: nazwa przedmiotu (×N tylko przy wielu) i opisy typu „+10 do wszystkich statystyk.”.
 const rewardText={'level-exp-pct':n=>'+'+n+'% doświadczenia bieżącego poziomu.','stat-all':n=>'+'+n+' do wszystkich statystyk.','stat-ki':n=>'+'+n+' KI.','divine-ki':n=>'+'+n+' Boskiej KI.','stat-strength':n=>'+'+n+' Siły.','stat-speed':n=>'+'+n+' Szybkości.','stat-endurance':n=>'+'+n+' Wytrzymałości.','stat-intelligence':n=>'+'+n+' Inteligencji.','stat-defense':n=>'+'+n+' do obrony.','max-hp':n=>'+'+n+' maksymalnego HP.','max-ki':n=>'+'+n+' maksymalnego KI.','exp':n=>'+'+n+' EXP.','gold':n=>'+'+n+' złota.','dragon-coins':n=>'+'+n+' Smoczych Monet.','premium':n=>'+'+n+' Zeni.','technique-ascension':()=>'Wyniesienie wybranej techniki na Boską.'};
 // Misje z edytora: formaty z rewardMarkup w main („N EXP”, „N Złoto”, „+N · Siła”).
 const editorRewardLabels={strength:'Siła',speed:'Szybkość',endurance:'Wytrzymałość',intelligence:'Inteligencja',ki:'KI',all:'Wszystkie pięć statystyk'};
 const editorRewardText=r=>{const n=displayNumber(r.amount);if(r.type==='exp')return n+' EXP';if(r.type==='gold')return n+' Złoto';if(r.type.startsWith('stat-')&&editorRewardLabels[r.type.slice(5)])return '+'+n+' · '+editorRewardLabels[r.type.slice(5)];};
 renderQuestRewards(q?.rewards??[],r=>(editorQuest&&editorRewardText(r))||(r.type==='technique-unlock'?'Odblokowanie techniki: '+r.item:rewardText[r.type]?rewardText[r.type](displayNumber(r.amount)):(rewardLabels[r.type]??r.type)+': '+(r.amount>0?'+':'')+displayNumber(r.amount)),editorQuest);
 $('questRewardsPanel').querySelector('h3').textContent=worldQuestId?(editorQuest?((q?.rewards?.length??0)===1?'Nagroda':'Nagrody'):'Nagroda:'):'Nagrody i skutki etapu';
 $('questRewardTiming').textContent=q?.rewardOnClear?'Nagrody są przyznawane po zaliczeniu wspinaczki.':'';
 const upgrade=q?.started&&q.requirement==='upgrade',loaded=upgrade&&upgradeSelection?.character===id()&&upgradeSelection.quest===q.id&&upgradeSelection.step===q.stepIndex;
 $('questRewardsPanel').hidden=!q?.rewards?.length;
 ascensionPicker.render(q,blocked);
 $('questItemLabel').hidden=!upgrade; $('questCandidates').hidden=!upgrade;
 $('questCandidates').disabled=blocked;
 preserveOptions('questItem',loaded?upgradeSelection.items.map(i=>[i.id,i.name+' +'+i.from+' → +'+i.to]):[]);
 // Etap zaczynający się walką: w main od razu „⚔ Walcz” (bez przyjmowania) i „Zamknij”.
 const opensFight=!!q&&!q.started&&q.requirement==='story'&&!q.scriptedDefeat;
 $('questStart').textContent=opensFight?'⚔ Walcz':worldQuestId&&q?.button?q.button:'Rozpocznij';
 $('questStart').hidden=!q||q.started;$('questStart').disabled=blocked||!q||q.started||(editorQuest&&((goalSource?.requirement==='level'&&(view?.profile?.level??1)<goalSource.count)||needed.some(i=>Number(i.have)<Number(i.need))));
 $('questFight').hidden=!q?.started||q.requirement!=='story'||q.scriptedDefeat||q.counterReady===true;
 $('questFight').disabled=blocked||!q?.started||q.requirement!=='story'||q.scriptedDefeat||q.counterReady===true;
 // Jak w main: przed wspinaczką tylko przycisk wejścia, po niej w to samo miejsce wchodzi przycisk odbioru.
 const climbPending=!!q?.started&&minigameRequirements.includes(q.requirement)&&q.counterReady!==true;
 $('questClimb').hidden=!climbPending;
 $('questClimb').disabled=blocked||!climbPending;
 $('questClimb').textContent=q?.climbButton||(q&&q.requirement!=='climb'&&minigameRequirements.includes(q.requirement)?questRequirementLabels[q.requirement]:'Wspinaj się');
 // Jak w main: w walce fabularnej jest sam „Walcz”; przycisk z napisem etapu pojawia się dopiero po wygranej.
 $('questClaim').hidden=!q?.started||climbPending||storyFightPending(q);
 $('questClaim').disabled=blocked||!q?.started||q.counterReady===false||q.requirementReady===false||ascensionPicker.blocked()||(upgrade&&(!$('questItem').value||!loaded));
 $('questClaim').textContent=q&&questNoRoom===questRoomKey(q)?'Zrób miejsce w ekwipunku':q?.button||'Odbierz etap';
 if(!worldQuestId&&q?.started&&q.requirementReady===false){const note=document.createElement('p');note.textContent='Wymagania etapu nie zostały jeszcze spełnione.';$('questDialog').append(note);}
 if(worldQuestId){
  $('questReturn').textContent=q&&!q.started&&!opensFight&&!editorQuest?'Odrzuć':'Zamknij';
  // W main przycisk odbioru pojawia się dopiero po spełnieniu wymagań.
  if(q?.started&&!editorQuest&&(q.counterReady===false||q.requirementReady===false))$('questClaim').hidden=true;
 }
}
// Przeciwnik misji jak w main: karta z lupą, lupa przy wymaganiu (turniej) albo wiersz „Przeciwnik:” (Krillin).
function renderQuestOpponent(q,kind){
 const {name}=q.enemy,tools=host=>appendEncounterTools(host,{name,stats:q.enemy,opponent:true});
 if(kind==='inline'){const goal=$('questGoal');if(goal)tools(goal);return;}
 const box=document.createElement('div');box.id='questOpponent';
 const strong=document.createElement('strong');strong.textContent=name;
 if(kind==='card'){box.className='world-mob dbi-journey-opponent';box.append(enemyPortrait(name,'encounter-portrait'),strong);}
 else{box.className='world-quest-section';const label=document.createElement('strong');label.textContent='Przeciwnik:';strong.style.color='#f0646c';box.append(label,' ',strong,' ');}
 tools(box);
 // Po wygranej z Krillinem main pokazuje przeciwnika nad tekstem rozmowy.
 if(kind==='line'&&q.stepIndex>0)$('questDialog').before(box);else $('questDialog').after(box);
}
// Nazwa celu zadania:przeciwnik z mapy, przedmiot z ekwipunku albo tekst zapisany w zadaniu.
function questTargetName(target){
 if(!target)return '';
 const enemy=(world?.map?.encounters??[]).find(e=>e.id===target);if(enemy)return enemy.name;
 const item=(view?.inventory?.items??[]).find(i=>i.definition_id===target);if(item?.definition?.name)return item.definition.name;
 return target;
}
const refreshInventoryAfterStorage=bagReloader({api,
 current:()=>({character:id(),version:viewVersion,view:api.authenticated()?view:null,world}),
 apply:(inventory,catalog)=>{++viewVersion;view={...view,inventory};upgradeSelection=null;if(catalog)world={...world,catalog};render();}
});
async function refresh(){upgradeSelection=null;ascensionPicker.reset();if(!id()){view=world=null;return;}const character=id(),version=++viewVersion;const [next,nextWorld]=await api.load(character);if(id()!==character||version!==viewVersion)return;view=next;world=nextWorld;mapStale=false;lastActivityRefresh=Date.now();lastBattleDetails=lastBattleInventory=performance.now();battleOrbStale=false;travelPanel.ensure();void refreshQuickSlots();void refreshParticles();lastBattleAttempt=performance.now();openingBattlePollAt=Number.isFinite(world.battle?.openingAttackInMs)?lastBattleAttempt+world.battle.openingAttackInMs:null;battlePollPaused=false;tabStorage?.setItem(characterKey,character);}
let characterSlots=null;
function updateSlotPurchase(){
 const payer=characterSlots?.payers.find(row=>row.id===$('slotPayer').value),price=BigInt(characterSlots?.price??50);
 const affordable=payer&&BigInt(payer.zeni)>=price;
 $('buySlot').disabled=dimmed()||!affordable;
 $('slotHint').textContent=payer&&!affordable?'Wybrana postać potrzebuje co najmniej '+price+' Zeni.':'';
}
$('slotPayer').onchange=updateSlotPurchase;
$('rosterHelp').onclick=()=>$('rosterHelpDialog').showModal();
$('closeRosterHelp').onclick=()=>$('rosterHelpDialog').close();
$('slotPurchase').onsubmit=event=>{
 event.preventDefault();
 if(busy||!characterSlots||$('buySlot').disabled)return;
 const payer=$('slotPayer').value,expected=characterSlots.limit;
 void run(async()=>{
  try{
   await api.buyCharacterSlot(payer,expected);
   await roster();
   $('rosterStatus').textContent='Kupiono dodatkowe miejsce na postać.';
  }catch(error){
   if(['slot_limit_changed','slot_limit_reached','insufficient_zeni'].includes(error.message))await roster();
   $('rosterStatus').textContent=({slot_limit_changed:'Limit zmienił się w innej karcie. Sprawdź nowe dane.',slot_limit_reached:'Konto ma już 10 miejsc na postacie.',insufficient_zeni:'Wybrana postać potrzebuje co najmniej 50 Zeni.'})[error.message]??'Błąd: '+error.message;
  }
 });
};
const creatorRaceOrder=['saiyan','ziemianin','demon-mrozu','nameczanin','majin'];
let selectedCreatorRace=null;
function selectCreatorRace(raceId){
 selectedCreatorRace=raceId;
 for(const card of $('creatorRaces').children){
  const button=card.querySelector('button'),selected=button.value===raceId;
  card.classList.toggle('selected',selected);
  button.setAttribute('aria-pressed',String(selected));
  if(!button.dataset.pending)button.textContent=selected?'Wybrano':'Wybierz';
 }
}
function renderCreatorRaces(races){
 const container=$('creatorRaces');
 container.replaceChildren();
 for(const raceId of creatorRaceOrder){
  const race=races.find(entry=>entry.id===raceId);
  if(!race)continue;
  const card=document.createElement('article'),title=document.createElement('h2'),figure=document.createElement('div'),image=document.createElement('img'),button=document.createElement('button');
  card.className='race';title.textContent=race.name;figure.className='figure';
  image.src='/engine-art/races/'+race.id+'.webp';image.alt='Wojownik rasy '+race.name;image.draggable=false;
  button.type='button';button.value=race.id;button.setAttribute('aria-label',(race.creationEnabled?'Wybierz ':'Wkrótce: ')+race.name);
  if(!race.creationEnabled){button.disabled=true;button.dataset.pending='1';button.textContent='Wkrótce';}
  else card.onclick=()=>{if(!busy)selectCreatorRace(race.id);};
  figure.append(image);card.append(title,figure,button);container.append(card);
 }
 selectCreatorRace(null);
}
async function roster(){
 const previous=id(),[characters,raceCatalog,account,slots]=await Promise.all([api.characters(),api.races(),api.me(),api.characterSlots()]);
 characterSlots=slots;
 gmMailAllowed=account.roles?.some(r=>r==='gm'||r==='admin')===true;gmMailButton.hidden=!gmMailAllowed;gmCreatorAllowed=account.roles?.includes('admin')===true;$('gmStaffTitleForm').hidden=!gmCreatorAllowed;if(!gmCreatorAllowed)hideGmCreator();
 renderCreatorRaces(raceCatalog.races);
 $('creatorLimit').textContent='Postacie na koncie: '+characters.length+'/'+slots.limit;
 options('character',[['',''],...characters.map(c=>[c.id,c.name])]);
 $('character').value=characters.some(c=>c.id===previous)?previous:'';
 $('counter').textContent='Liczba aktywnych postaci '+characters.length+'/'+slots.limit;
 const payer=$('slotPayer'),previousPayer=payer.value;
 payer.replaceChildren(...slots.payers.map(row=>new Option((characters.find(character=>character.id===row.id)?.name??'Postać')+' ('+BigInt(row.zeni).toLocaleString('pl-PL')+' Zeni)',row.id)));
 const funded=slots.payers.find(row=>BigInt(row.zeni)>=BigInt(slots.price));
 if(slots.payers.some(row=>row.id===previousPayer))payer.value=previousPayer;
 else if(funded)payer.value=funded.id;
 $('slotPurchase').hidden=slots.limit>=slots.maxSlots||!slots.payers.length;
 updateSlotPurchase();
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const cards=$('cards');cards.replaceChildren();
 for(const character of characters){
  const card=el('article','character-card'),avatar=el('div','portrait','✦');
  avatar.setAttribute('aria-label','Awatar postaci');
  if(character.avatar)showAvatar(avatar,character);
  const enter=el('button','enter','Wejdź do gry');enter.type='button';
  enter.onclick=()=>run(async()=>{$('character').value=character.id;inventoryPage=1;layout=null;view=world=null;try{await refresh();}catch(error){$('character').value='';throw error;}void showTrainingPreview();void guildHeartbeat();});
  card.append(avatar,el('strong','',character.name),el('span','meta',raceCatalog.races.find(r=>r.id===character.race_id)?.name??character.race_id),el('span','meta','Poziom '+character.level),enter);
  // Potwierdzenie drugim kliknięciem (main wymaga wpisania nazwy w okienku przeglądarki).
  const remove=el('button','delete-character','Usuń postać');remove.type='button';remove.setAttribute('aria-label','Usuń postać '+character.name);
  remove.onclick=()=>{
   if(busy)return;
   if(!mustConfirm('Usunięcie postaci „'+character.name+'” jest nieodwracalne.'))return;
   void run(async()=>{
    try{await api.deleteCharacter(character.id,character.name);}
    catch(error){const reason={guild_leader:'Najpierw przekaż przywództwo gildii innemu członkowi.',holds_character_box:'Ta postać ma zapakowaną Skrzynię Postaci. Najpierw ją otwórz, sprzedaj albo odłóż do magazynu konta.',payment_pending:'Trwa płatność za Zeni dla tej postaci. Poczekaj na jej zakończenie (porzucona wygasa najpóźniej po godzinie).'}[error.message];if(!reason)throw error;$('rosterStatus').textContent=reason;return;}
    if($('character').value===character.id){$('character').value='';view=world=null;}
    await roster();$('rosterStatus').textContent='Usunięto postać „'+character.name+'”.';
   });
  };
  card.append(remove);cards.append(card);
 }
 if(characters.length<slots.limit){
  const add=el('button','add-card');add.type='button';add.append(el('span','plus','+'),el('strong','','Nowa postać'));add.onclick=()=>{$('create').reset();selectCreatorRace(null);$('createError').textContent='';$('createDialog').showModal();};cards.append(add);
 }
 await refresh();if(id()){void showTrainingPreview();void guildHeartbeat();}
}
const dimmed=()=>busy&&!quietRun;
async function run(fn,quiet=false){if(busy)return;busy=true;quietRun=quiet;render();$('status').textContent='';$('rosterStatus').textContent='';$('gameStatus').textContent=mapStale?mapStaleText:'';try{if(battlePollTask)await battlePollTask;await fn();}catch(e){$('status').textContent='Błąd: '+e.message;$('rosterStatus').textContent='Błąd: '+e.message;$('gameStatus').textContent=({quest_choice_required:'Dokonaj wyboru przed zatwierdzeniem.',cards_disabled:'Karty są teraz wyłączone.',card_unavailable:'Tej karty nie ma już na liście kart.',ascension_resource_missing:'Brakuje Ci co najmniej 1 punktu Boskiej KI.',fishing_active:'Trwa łowienie — przerwij je, żeby to zrobić.',fishing_target:'Ta postać łowi ryby i nie można jej zaatakować.',ki_store_full:'Ta karta ekwipunku energii jest pełna (60).',ki_socket_taken:'To gniazdo jest już zajęte.',ki_merge_pair:'Tych energii nie można połączyć.',ki_material_missing:'Brakuje potrzebnego przedmiotu w ekwipunku.',ki_time_full:'Czasu tej energii nie da się już wydłużyć.',ki_max_level:'Energia ma najwyższy poziom.',inventory_full:'Zrób miejsce w ekwipunku.',wrong_bag_section:bagSectionText,orb_waiting_quality:'Najpierw podnieś jakość kuli.',orb_bar_not_full:'Ten pasek nie jest jeszcze pełny.',orb_requirements:'Kula nie spełnia jeszcze wymagań jakości.',bag_slot_occupied:'Przedmiot nie mieści się w wybranym miejscu.',dungeon_level_required:'Wyzwanie Wysokiej Wieży jest dostępne od 50. poziomu.',dungeon_daily_limit:'Dzisiejsze wejście do Wysokiej Wieży zostało wykorzystane.'})[e.message]??'Błąd: '+e.message;if(!api.authenticated()){view=world=null;options('character',[]);}}finally{busy=false;quietRun=false;render();flushInteraction();}}
// Akcje ekwipunku jak w main działają od ręki: odpowiedź serwera od razu podmienia plecak (bez wygaszania ekranu),
// a statystyki, portfele i questy dociągamy w tle.
async function quietAction(send){
 let done=false;
 await run(async()=>{
  const character=id(),patch=await send(character);
  if(id()!==character)return;
  ++viewVersion;view={...view,...patch}; // starsze odświeżenie w locie nie może cofnąć tej zmiany
  done=true;
 },true);
 return done;
}
async function syncView(){
 try{await refresh();}catch(e){$('gameStatus').textContent='Błąd: '+e.message;}
 render();
}
async function inventoryAction(send,message,follow=syncView){
 let inventory=null;
 if(!await quietAction(async character=>{inventory=await send(character);return inventory?{inventory}:{};}))return;
 $('eqSelection').textContent=message(inventory);
 await follow();
}
async function spiritAction(send){
 if(await quietAction(async character=>{await send(character);return {spirit:await api.spirit(character)};}))await syncView();
}
async function trainingAction(send){
 if(!await quietAction(async character=>{await send(character);return {training:(await api.training(character)).job};}))return;
 await syncView();void showTrainingPreview();
}
let registering=false;
const rememberedLoginKey='dboidle_remembered_login';
function restoreRememberedLogin(){
 let login='';
 try{login=localStorage.getItem(rememberedLoginKey)??'';}catch{}
 $('username').value=login;
 $('remember').checked=Boolean(login);
}
function authMode(value){
 registering=value;
 $('tabLogin').classList.toggle('selected',!value);$('tabRegister').classList.toggle('selected',value);
 $('confirmGroup').hidden=!value;$('confirm').required=value;
 // Wyłączone pole nie blokuje logowania walidacją adresu.
 $('emailGroup').hidden=!value;$('email').disabled=!value;$('forgotButton').hidden=value;
 $('rememberRow').hidden=value;
 $('termsRow').hidden=!value;$('terms').required=value;$('terms').checked=false;
 $('codeGroup').hidden=true;$('code').value='';
 $('password').autocomplete=value?'new-password':'current-password';
 $('submitButton').textContent=value?'Utwórz konto':'Zaloguj';$('otherButton').textContent=value?'Wróć do logowania':'Zarejestruj';
 $('message').textContent='';$('message').classList.remove('ok');
}
restoreRememberedLogin();
initAccount(api);
const hudCharacter=()=>api.authenticated()&&view&&!$('game').hidden?id():'';
const dragonPanel=initDragonBalls({root:$('dragonBalls'),api,characterId:hudCharacter,visible:()=>currentPage==='dragon-balls',changed:()=>void run(refresh,true)});
const chat=initChat(api,hudCharacter,guildId=>void openGuildCard(guildId));
const rebirthTree=initRebirthTree({root:document.querySelector('section[data-page=skills]'),api,characterId:hudCharacter,changed:async()=>{await rebirthPanel.refresh();await run(refresh,true);}});
const rebirthPanel=initRebirth({root:document.querySelector('section[data-page=rebirth]'),api,characterId:hudCharacter,visible:()=>currentPage==='rebirth',changed:()=>void run(refresh,true),menu:data=>{
 rebirthTree.set(data);
 const entries=[...railEntries.values()].find(list=>list.some(button=>button.dataset.page==='skills'));
 if(!data){for(const button of [rebirthButton,pressureButton]){const i=entries.indexOf(button);if(i>=0)entries.splice(i,1);button.remove();}return;}
 if(!entries.includes(rebirthButton))entries.push(rebirthButton,pressureButton);
 pressureButton.textContent='Boska presja: −'+data.pressurePct+'% statystyk, −'+data.expPenaltyPct.toLocaleString('pl-PL',{maximumFractionDigits:1})+'% EXP';
}});
const cardsPanel=initCards({root:document.querySelector('section[data-page=cards]'),menuButton:cardsButton,api,characterId:hudCharacter,visible:()=>currentPage==='cards',onTab:name=>void cardTable.tab(name)});
const cardTable=initCardTable({root:document.querySelector('section[data-page=cards]'),api,characterId:hudCharacter,enabled:()=>cardsPanel.enabled(),
 open:()=>{showPage('cards','Karty DBOIdle');if(currentPage==='cards'){cardsPanel.openTab('play');void cardsPanel.show();}}});
function setChatEnabled(enabled){
 chat.setEnabled(enabled);localStorage.setItem('dbo.chat',enabled?'on':'off');
 $('hudChat').setAttribute('aria-pressed',String(enabled));$('hudChat').title=enabled?'Czat włączony — kliknij, aby wyłączyć':'Czat wyłączony — kliknij, aby włączyć';$('hudChat').setAttribute('aria-label',$('hudChat').title);
}
setChatEnabled(localStorage.getItem('dbo.chat')!=='off');
$('hudChat').onclick=()=>setChatEnabled($('hudChat').getAttribute('aria-pressed')!=='true');
initHud({api,characterId:hudCharacter,view:()=>view,world:()=>world,labels,travel:()=>travelPanel.activity(),showPage:(page,label)=>{showPage(page,label);if(page==='mail'&&currentPage==='mail')void refreshMail(null,1);if(page==='guild'&&currentPage==='guild')void refreshGuild();},
 onActivity:(kind,training)=>{
  if(busy)return;
  if(kind==='training'){
   if(training.ready||Date.parse(training.ends_at)<=Date.now())void trainingAction(character=>api.finishTraining(character,training.id));
   // Okno leży w zakładce Trening, więc najpierw ją otwieramy; inaczej byłoby niewidoczne i blokowało grę.
   else{showPage('training','Trening');$('trainingCancelDialog').showModal();}
  }else if(kind==='spirit'){
   const session=view.spirit?.session;
   if(session&&Date.parse(session.ends_at)<=Date.now())void spiritAction(async()=>{});
   else if(confirmClick('Przerwać rozwój duchowy?'))void spiritAction(character=>api.cancelSpirit(character));
  }else if(kind==='battle'){if(confirmClick('Zakończyć walkę?'))$('battleStop').click();}
  else if(kind==='travel'){if(mustConfirm('Anulować podróż?'))travelPanel.cancel();}
  else if(kind==='loot')showPage('world','Mapa świata');
 }});
$('tabLogin').onclick=()=>authMode(false);$('tabRegister').onclick=()=>authMode(true);
$('otherButton').onclick=()=>authMode(!registering);
$('showPassword').onclick=()=>{$('password').type=$('password').type==='password'?'text':'password';};
$('login').onsubmit=event=>{
 event.preventDefault();
 const {login,password,confirm,email,code}=Object.fromEntries(new FormData(event.currentTarget)),register=registering,remember=$('remember').checked;
 if(register&&password!==confirm){$('message').textContent='Hasła muszą być identyczne.';return;}
 $('message').textContent='';$('message').classList.remove('ok');
 run(async()=>{
  try{
   if(register){
    const {emailSent}=await api.register(login,password,email?.trim(),$('terms').checked);
    $('password').value='';$('confirm').value='';$('password').type='password';
    authMode(false);
    $('message').textContent=emailSent===true?'Konto utworzone. Potwierdź e-mail linkiem z wiadomości i zaloguj się.':emailSent===false?'Konto utworzone, ale nie wysłaliśmy potwierdzenia. Dodaj e-mail przyciskiem „Konto” po zalogowaniu.':'Konto utworzone. Teraz się zaloguj.';$('message').classList.add('ok');
    return;
   }
   await api.login(login,password,code.replaceAll(' ',''));
   $('codeGroup').hidden=true;$('code').value='';
   try{
    if(remember)localStorage.setItem(rememberedLoginKey,login);
    else localStorage.removeItem(rememberedLoginKey);
   }catch{}
   $('password').value='';$('password').type='password';
   await roster();
  }catch(error){
   if(error.message==='totp_required'){$('codeGroup').hidden=false;$('code').focus();$('message').textContent='Wpisz kod z aplikacji uwierzytelniającej i zaloguj się ponownie.';return;}
   $('message').textContent=({invalid_credentials:'Nieprawidłowy login lub hasło.',invalid_code:'Nieprawidłowy kod. Poczekaj na następny i spróbuj ponownie.',registration_closed:'Zakładanie nowych kont jest teraz wyłączone.',account_banned:'To konto zostało zablokowane.',terms_required:'Zaakceptuj regulamin i politykę prywatności.',registration_unavailable:'Taki login już istnieje.',rate_limited:'Zbyt wiele prób. Spróbuj później.'})[error.message]??'Błąd: '+error.message;
   throw error;
  }
 });
};
$('createCancel').onclick=()=>$('createDialog').close();
$('create').onsubmit=event=>{
 event.preventDefault();
 if(busy)return;
 const errorOutput=$('createError');
 if(!selectedCreatorRace){errorOutput.textContent='Najpierw wybierz rasę.';return;}
 const {name,childCode}=Object.fromEntries(new FormData(event.currentTarget));
 if(name.trim().length<3){errorOutput.textContent='Nazwa musi mieć co najmniej 3 znaki.';return;}
 errorOutput.textContent='';
 run(async()=>{
  try{
   await api.create(name.trim(),selectedCreatorRace,childCode.trim());
   $('createDialog').close();
   await roster();
  }catch(error){
   errorOutput.textContent=error.message==='character_unavailable'?'Nazwa zajęta lub osiągnięto limit postaci.':'Błąd: '+error.message;
   throw error;
  }
 });
};
$('switchCharacter').onclick=()=>{if(smithLocked())return;resetGuildView();resetSmith();tabStorage?.removeItem(characterKey);return run(async()=>{$('character').value='';view=world=null;layout=null;lootRecovery=lootReceipt=null;await roster();});};
$('logout').onclick=()=>{if(smithLocked())return;resetGuildView();resetSmith();hadSession=false;tabStorage?.removeItem(characterKey);return run(async()=>{try{await api.logout();}finally{layout=null;lootRecovery=lootReceipt=null;view=world=null;options('character',[]);restoreRememberedLogin();authMode(false);}});};
$('character').onchange=()=>{$('renameName').value='';$('renameMessage').textContent=$('renameCost').textContent='';renameCost=0;if(currentPage==='settings')queueMicrotask(()=>{void refreshTitles();void refreshRename();});resetGuildView();inventoryPage=1;layout=null;lootRecovery=lootReceipt=null;view=world=null;run(refresh);};
const command=fn=>()=>run(async()=>{await fn();await refresh();},true);
$('bagPrev').onclick=()=>{if(!busy&&view){inventoryPage--;renderInventory();}};
$('bagNext').onclick=()=>{if(!busy&&view){inventoryPage++;renderInventory();}};
for(const button of $('bagActions').querySelectorAll('button'))button.onclick=()=>{$('eqSelection').textContent=button.dataset.action+' — opcja do późniejszego wdrożenia.';};
for(const key of ['item','set','slot'])$(key).onchange=()=>{if(view&&!busy)renderInventory();};
$('move').onclick=command(()=>api.move(id(),$('item').value,Number($('bagSlot').value)-1));
const pendingOpenOps=new Map();
async function openInventoryItem(item,quantity=1){
 if(view?.inventory?.items.find(i=>i.id===item)?.definition_id==='zapomnienie-wyniesienia'&&!mustConfirm('Zapomnieć wyniesienie techniki?'))return null;
 const character=id(),key=character+':'+item+':'+quantity,operationId=pendingOpenOps.get(key)??crypto.randomUUID();
 pendingOpenOps.set(key,operationId);
 const result=await api.openItem(character,item,operationId,quantity>1?quantity:undefined).catch(e=>{if(e.message==='not_enough_items'){pendingOpenOps.delete(key);throw Error('w stosie nie ma już tylu sztuk.');}if(e.message==='title_owned')throw Error('masz już ten tytuł.');if(e.message==='chest_empty'){pendingOpenOps.delete(key);throw Error('ta skrzynia jest jeszcze pusta.');}if(e.message==='chest_key_missing'){pendingOpenOps.delete(key);throw Error('nie masz klucza do tej szkatułki.');}const bookError={technique_owned:'masz już tę technikę.',technique_book_missing:'najpierw przeczytaj Księgę tej techniki.',technique_read_today:'dziś już czytano o tej technice. Wróć jutro.',rewinder_no_limit:'nie ma czego cofać.'}[e.message];if(bookError){pendingOpenOps.delete(key);throw Error(bookError);}if(e.message==='ascension_missing'){pendingOpenOps.delete(key);throw Error('nie masz wyniesionej techniki.');}if(e.message==='bean_not_needed'){pendingOpenOps.delete(key);throw Error('HP lub KI jest już pełne.');}if(e.message==='no_boss_cooldown'){pendingOpenOps.delete(key);throw Error('żaden boss nie ma teraz odliczania.');}if(e.message==='zen_battle_active'){pendingOpenOps.delete(key);throw Error('podczas walki używaj fasolek z paska walki.');}throw e;});
 pendingOpenOps.delete(key);
 return result;
}
// Komunikat po otwarciu przedmiotu jak w main („Zdobyto … ×N.” / „Skrzynia była pusta.”).
const openMessages={
 'quest-starter-gift':'Otwarto Upominek Startowy: Białe Kimono +0, Magiczny Czerwony Kij +0, Biały Pas +0, Białe Skórzane Buty +0 oraz 2 Torebki Fasolek Senzu.',
 'senzu-bean-bag':'Otwarto Torebkę Fasolek Senzu: +600 czerwonych, +100 niebieskich, +50 fioletowych i +50 zielonych Fasolek Zen.',
 'skrzynia-lesnego-wojownika':'Otwarto Skrzynię Leśnego Wojownika: zdobyto George ×1.',
 'zen-bean-green':'Szybkość ataku +100% przez 10 minut.',
 'zen-bean-purple':'Szybkość ruchu +50% przez 1 godzinę.',
 'magiczna-fasolka':'Odliczanie do bossów zakończone. Możesz atakować.'
};
// Ile z zamówionych sztuk otwarto i dlaczego nie wszystkie.
function openedNote({opened,requested,stopped}){
 if(!requested)return '';
 if(!stopped)return 'Otwarto '+opened+'.';
 return 'Otwarto '+opened+' z '+requested+'. '+({inventory_full:'Zrób miejsce w ekwipunku.',ki_store_full:'Karta energii KI jest pełna.',chest_key_missing:'Zabrakło kluczy.'}[stopped])+' Reszta została w plecaku.';
}
function openReceiptMessage(receipt,row,items=view?.inventory?.items??[]){
 if(!receipt)return '';
 const book=receipt.effect?.book;
 if(book?.type==='rewind')return 'Cofnięto dzienny limit czytania ('+book.reset+').';
 if(book?.type==='unlock')return 'Poznano technikę „'+book.name+'”. Jest zablokowana, czytaj Księgi rozwoju.';
 if(book)return (book.success?'Udane czytanie':'Nieudane czytanie, postęp bez zmian')+': '+book.name+' '+book.successes+'/10.'+(book.unlocked?' Technika odblokowana!':'');
 if(receipt.title)return 'Odblokowano tytuł „'+receipt.title+'”. Wybierzesz go w Postać → Ustawienia.';
 if(receipt.effect?.forgot)return 'Wyniesienie zapomniane. Starszy Kai może wynieść technikę na nowo.';
 if(receipt.effect?.color==='red')return 'Czerwona fasolka: HP '+displayNumber(Math.round(receipt.effect.hp))+' / '+displayNumber(Math.round(receipt.effect.maxHp))+'.';
 if(receipt.effect?.color==='blue')return 'Niebieska fasolka: KI '+displayNumber(Math.round(receipt.effect.ki))+' / '+displayNumber(Math.round(receipt.effect.maxKi))+'.';
 if(receipt.requested)return openedNote(receipt)+' '+openReceiptMessage({rewards:receipt.rewards},{},items);
 if(Object.hasOwn(openMessages,row.definition_id))return openMessages[row.definition_id];
 if(receipt.effect?.end)return (row.definition?.name??'Bonus')+': aktywne do '+new Date(receipt.effect.end).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'})+'.';
 if(receipt.effect?.end)return 'Włączono '+row.definition.name+' do '+new Date(receipt.effect.end).toLocaleString('pl-PL')+'.';
 if(receipt.effect)return 'Użyto: '+(row.definition?.name??row.definition_id)+'.';
 const names=new Map(items.map(i=>[i.definition_id,i.definition?.name??i.definition_id]));
 if(receipt.cards)return 'Do albumu trafiło: '+receipt.cards.map(c=>c.name+(c.holo?' (Holo)':'')).join(', ')+'.';
 const rewards=receipt.rewards??[];
 return rewards.length?'Zdobyto '+rewards.map(r=>(names.get(r.definitionId)??r.definitionId)+' ×'+r.quantity).join(', ')+'.':'Skrzynia była pusta.';
}
// Okno z grafikami tego, co wypadło.
function showOpenedItems(receipt,items){
 $('openedSummary').textContent=openedNote(receipt);
 $('openedItems').replaceChildren(...receipt.rewards.map(reward=>{
  const row=items.find(i=>i.definition_id===reward.definitionId),figure=document.createElement('figure'),caption=document.createElement('figcaption');
  const tile=lootTile({definitionId:reward.definitionId,quantity:reward.quantity,qualityId:row?.quality_id},{known:row?.definition});
  if(row?.definition)bindTooltip(tile,row,tooltipContext);
  caption.textContent=(row?.definition?.name??reward.definitionId)+' ×'+reward.quantity;
  figure.append(tile,caption);return figure;
 }));
 $('openedDialog').showModal();
}
// Karty z otwartej Karty albo Boostera.
function showOpenedCards(receipt){
 $('openedSummary').textContent=openedNote(receipt);
 $('openedItems').replaceChildren(...receipt.cards.map(card=>cardTile(card,{holo:card.holo})));
 $('openedDialog').showModal();
}
async function openRow(row,quantity=1){
 let opened;
 await inventoryAction(async()=>opened=await openInventoryItem(row.id,quantity),result=>openReceiptMessage(result?.receipt,row,result?.items));
 if(opened?.receipt?.cards)showOpenedCards(opened.receipt);
 else if(opened?.receipt?.rewards?.length)showOpenedItems(opened.receipt,opened.items);
}
$('openItem').onclick=()=>{const row=view?.inventory?.items.find(i=>i.id===$('item').value);if(row?.definition_id===boxId)useBox(row);else if(row)void openRow(row);};
$('equip').onclick=command(()=>api.equip(id(),$('item').value,$('set').value,$('slot').value));
$('unequip').onclick=command(()=>api.unequip(id(),$('set').value,$('slot').value));
let previewSerial=0;
async function showTrainingPreview(){
 const serial=++previewSerial,character=id(),attribute=$('attribute').value,hours=Number($('hours').value),host=$('trainingPreview');
 if(view?.training)return;
 host.textContent='—';
 if(!character||!api.authenticated()||!attribute||!hours||view?.training)return;
 try{const {preview}=await api.previewTraining(character,attribute,hours);if(serial===previewSerial&&id()===character&&!view?.training)host.textContent=(labels[attribute]??attribute)+' +'+displayNumber(preview.reward);}
 catch{if(serial===previewSerial)host.textContent='Podgląd nagrody niedostępny.';}
}
$('attribute').addEventListener('change',showTrainingPreview);
$('hours').addEventListener('change',showTrainingPreview);
$('character').addEventListener('change',()=>{void showTrainingPreview();});
$('train').onclick=()=>void trainingAction(character=>api.startTraining(character,$('attribute').value,Number($('hours').value)));
$('unqueueTraining').onclick=()=>void trainingAction(character=>api.unqueueTraining(character));
$('claim').onclick=()=>void trainingAction(character=>api.finishTraining(character,view.training.id));
$('cancelTraining').onclick=()=>$('trainingCancelDialog').showModal();
$('trainingCancelBack').onclick=()=>$('trainingCancelDialog').close();
$('trainingCancelConfirm').onclick=()=>{$('trainingCancelDialog').close();if(view?.training&&!view.training.ready)void trainingAction(character=>api.finishTraining(character,view.training.id,true));};
$('learn').onclick=()=>void spiritAction(character=>api.startSpirit(character,Number($('minutes').value)));
$('cancelSpirit').onclick=()=>void spiritAction(character=>api.cancelSpirit(character));

for(const button of document.querySelectorAll('[data-layout-mode]'))button.onclick=()=>{
 const select=$('layoutMode'),mode=button.dataset.layoutMode;
 if(busy||layout?.dirty||mode===select.value)return;
 select.value=mode;
 layout=null;selectedCombatAction=null;
 void run(loadCombatAndTechniques,true);
};
$('techniqueRefresh').onclick=()=>run(loadCombatAndTechniques,true);
async function loadCombatAndTechniques(){
 const character=id(),mode=$('layoutMode').value,before=layout;
 const [data,catalog]=await Promise.all([api.combatLayout(character,mode),api.techniques(character)]);
 if(id()!==character||$('layoutMode').value!==mode)return;
 const unsaved=layout?.dirty&&layout.character===character&&layout.mode===mode?layout.moves:null;
 if(layout===before){acceptLayout(data,character,mode);if(unsaved)Object.assign(layout,{moves:unsaved,dirty:true});}techniqueCatalog={character,revisionId:catalog.revisionId,techniques:catalog.techniques,locked:catalog.locked??[],transformations:catalog.transformations??[],particles:catalog.particles??[]};
}
function saveCombatMoves(previous=null){
 return run(async()=>{
  if(!layout?.dirty||layout.character!==id()||layout.mode!==$('layoutMode').value)return;
  const {character,mode,moves}=layout;
  renderLayout(); // cicha akcja nie woła render(), a nowy ruch ma być widać od razu
  try{
   acceptLayout(await api.saveCombatLayout(character,mode,moves),character,mode);
   $('combatFeedback').textContent='Zapisano układ walki.';
  }catch(error){
   if(previous&&[400,409].includes(error.status)){layout.moves=previous;layout.dirty=false;}
   $('combatFeedback').textContent=layout.dirty?'Nie potwierdzono zapisu. Ponów zapis układu.':'Nie można ustawić tej zdolności w tym ruchu.';
   throw error;
  }
 },true);
}
$('layoutSave').onclick=()=>saveCombatMoves();
$('worldMove').onclick=command(()=>api.moveWorld(id(),Number($('worldX').value),Number($('worldY').value)));
$('portal').onclick=command(()=>api.portal(id(),$('portalId').value));
$('battleStart').onclick=()=>run(async()=>{
 const character=id(),encounter=chosenWorldEncounter(),map=world?.map?.id;
 if(!character||!encounter||!map)return;
 if(encounter.endsWith(':dungeon-manual')){await api.startBattle(character,encounter);await refresh();return;}
 const [{settings},{techniques}]=await Promise.all([api.worldSettings(character),api.techniques(character)]);
 if(currentPage!=='world'||character!==id()||map!==world?.map?.id)return;
 renderWorldPreparation(settings,techniques);
 preparedBattle={character,encounter,map};
 $('worldPrepStatus').textContent='';worldPrep.showModal();
},true);
const pendingBattleBeans=new Map();
for(const button of $('battleBeans').querySelectorAll('button'))button.onclick=()=>run(async()=>{
 const character=id(),battleId=world?.battle?.id,color=button.dataset.bean;if(!battleId)return;
 const key=character+':'+battleId+':'+color,operationId=pendingBattleBeans.get(key)??crypto.randomUUID();pendingBattleBeans.set(key,operationId);
 const result=await api.useBattleBean(character,battleId,color,operationId);
 if(result.receipt||result.reason!=='battle_catchup_pending')pendingBattleBeans.delete(key);
 await refresh();
 $('battleBeanStatus').textContent=result.receipt?'Użyto fasolki.':({battle_catchup_pending:'Rozliczono część zaległej walki. Ponów użycie fasolki.',battle_finished:'Walka zakończona.',bean_not_needed:'HP lub KI jest pełne.',bean_unavailable:'Brak fasolki.'})[result.reason]??'Nie użyto fasolki.';
},true);
$('battleSettle').onclick=command(()=>api.settleBattle(id(),world.battle.id));
$('battleStop').onclick=command(()=>api.stopBattle(id(),world.battle.id));
async function claimLoot(battleId,sell=[]){
 const character=id();
 lootRecovery={character,battleId,sell:[...sell]};lootReceipt=null;
 // Brak miejsca to odmowa serwera, nie przerwany odbiór: łup zostaje w podsumowaniu z wyborem sprzedaży.
 const receipt=await receiveBattleLoot(api,character,battleId,sell).catch(error=>{if(error.message==='inventory_full')lootRecovery=null;throw error;});
 lootReceipt=receipt;lootRecovery=null;
 await refresh();void refreshParticles(true);
}
$('battleClaim').onclick=()=>run(async()=>{const battleId=pendingLootBattle(world);if(battleId&&!lootRecovery)await claimLoot(battleId,[...lootSelection]);},true);
$('lootRecover').onclick=()=>run(async()=>{if(lootRecovery?.character===id())await claimLoot(lootRecovery.battleId,lootRecovery.sell??[]);},true);
$('pickupCollect').onclick=command(()=>api.pickup(id(),$('pickupId').value));
$('questId').onchange=()=>{upgradeSelection=null;renderQuest();};
$('questItem').onchange=renderQuest;
$('questCandidates').onclick=()=>run(async()=>{const q=selectedQuest();if(!q?.started||q.requirement!=='upgrade')return;const {items}=await api.questUpgradeCandidates(id(),q.id,q.stepIndex);upgradeSelection={character:id(),quest:q.id,step:q.stepIndex,items};},true);
// „Akceptuj questa” jak w main: przyjęcie zadania od razu przechodzi z etapu rozmowy do pierwszego celu.
$('questStart').onclick=()=>run(async()=>{
 const character=id(),picked=selectedQuest(),questId=picked.id;
 await api.startQuest(character,questId);
 if(picked.requirement==='story'&&!picked.scriptedDefeat){const {battle}=await api.fightQuest(character,questId,picked.stepIndex);openDuelReplay(battle,battle.opponent);}
 const {catalog}=await api.questCatalog(character);
 const q=catalog?.find(x=>x.id===questId);
 if(q?.started&&q.requirement==='none'&&q.requirementReady!==false&&!q.rewards?.length&&!q.additionalItems?.length)await api.claimQuest(character,q.id,q.stepIndex);
 await refresh();
 if(world?.available){const next=await api.questCatalog(character);world={...world,catalog:next.catalog};}
},true);
$('questClimb').onclick=()=>{
 const q=selectedQuest();if(busy||!q?.started||!minigameRequirements.includes(q.requirement))return;
 const characterId=id();busy=true;render();$('status').textContent='';
 const finish=async()=>{try{await refresh();}catch(e){$('status').textContent='Błąd: '+e.message;}finally{busy=false;render();}};
 // Wiersz arkusza: 1 = tył (wieża), 2 = w lewo, 3 = w prawo.
 const drawHero=(ctx,pose,time,row=1)=>{const dashSprite=heroSprite();if(dashSprite.naturalWidth&&!worldForms.draw(ctx,dashSprite,pose,row,time))ctx.drawImage(dashSprite,pose*80,row*96,80,96,-20,-34,40,50);};
 const open=q.requirement==='climb'?openTowerDialog:openKaioDialog;
 const race=['ziemianin','nameczanin','demon-mrozu','majin'].includes(view?.profile?.race_id)?view.profile.race_id:'goku';
 void open(api,{characterId,questId:q.id,expectedStep:q.stepIndex,kind:q.requirement,race,drawHero,onClose:()=>void finish()}).catch(e=>{$('status').textContent='Błąd: '+e.message;busy=false;render();});
};
$('questFight').onclick=()=>run(async()=>{
 const q=selectedQuest();if(!q?.started||q.requirement!=='story'||q.counterReady===true||q.scriptedDefeat)return;
 const {battle}=await api.fightQuest(id(),q.id,q.stepIndex);
 openDuelReplay(battle,battle.opponent);
 await refresh();
},true);
let duelReplayTimer=null;
// Dymek komiksowy z wynikiem (WYGRANA / PRZEGRANA / REMIS) nakładany na postać albo na przebieg walki.
function resultBurst(kind){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),shape=document.createElementNS(ns,'polygon');
 svg.setAttribute('viewBox','0 0 200 130');svg.setAttribute('aria-hidden','true');
 const wobble=[1,.88,.97,.84,1,.9,.95,.86,.99,.82,.96,.9,1,.85];
 const points=[];
 for(let k=0;k<28;k++){const a=k*Math.PI/14,r=k%2?.6:wobble[k/2];points.push((100+Math.cos(a)*r*97).toFixed(1)+','+(65+Math.sin(a)*r*61).toFixed(1));}
 shape.setAttribute('points',points.join(' '));svg.append(shape);
 const text=document.createElement('span');text.textContent={win:'WYGRANA',loss:'PRZEGRANA',draw:'REMIS'}[kind];
 const burst=document.createElement('div');burst.className='story-burst '+kind;burst.setAttribute('role','status');burst.append(svg,text);
 return burst;
}
const zenkaiLabels={strength:'siła',speed:'szybkość',endurance:'wytrzymałość',intelligence:'inteligencja',ki:'KI'};
function openDuelReplay(battle,opponent,attacker=null){
 const result=storyBattleView(battle),dialog=$('storyBattleDialog'),log=$('storyBattleLog'),close=$('storyBattleClose');
 const replay=Boolean(battle.start&&battle.log.every(turn=>turn.vitals));
 const start=replay?battle.start:{player:battle.player,enemy:battle.enemy};
 // Cztery liczniki obrażeń w kolejności: zwykłe, techniki, krytyczne, krytyczne techniki.
 const labels=['Fizyczne Obrażenia','Obrażenia Technik','Obrażenia Krytyczne','Krytyczne techniki'];
 const versusPlayer=Boolean(battle.fame||opponent?.isPlayer);
 function fighter(host,side,meta,state){
  const name=meta?.name??(side==='enemy'?'Przeciwnik':'Gracz');
  const portrait=document.createElement('span');portrait.className='story-avatar';
  if(side==='enemy'&&!versusPlayer)portrait.append(enemyPortrait(name,''));
  else showAvatar(portrait,{name,avatar:meta?.avatar});
  const meters=['hp','ki'].map(kind=>{
   const box=document.createElement('div'),value=document.createElement('span'),bar=document.createElement('progress');
   box.className='story-vital '+kind;bar.className=kind;bar.max=Math.max(1,start[side][kind]);box.append(value,bar);
   return {kind,box,bar,value};
  });
  const totals=[0,0,0,0];
  const values=labels.map(label=>{
   const row=document.createElement('div'),text=document.createElement('span'),value=document.createElement('strong');row.className='story-stat';
   text.textContent=label;value.textContent='0';row.append(text,value);return {row,value};
  });
  host.replaceChildren(portrait,...meters.map(m=>m.box),...values.map(entry=>entry.row));
  return {name,setVitals(current){for(const {kind,bar,value} of meters){
   const max=kind==='hp'&&current.maxHp?current.maxHp:start[side][kind];
   bar.max=Math.max(1,max);bar.value=current[kind];value.textContent=displayNumber(current[kind])+'/'+displayNumber(max);
  }},damage(event){
   const type=(event.kind==='technique'?1:0)+(event.critical?2:0);
   totals[type]+=event.damage;values[type].value.textContent=displayNumber(totals[type]);
  },end(outcome){host.querySelector('.story-burst')?.remove();if(outcome!=='draw')host.append(resultBurst(outcome));}};
 }
 // Odtwarzanie z raportu pokazuje obu graczy z raportu (atakujący po lewej), a nie bieżącą postać.
 const player=fighter($('storyPlayer'),'player',attacker??{name:view?.profile?.name,avatar:view?.profile?.avatar},battle.player);
 const enemy=fighter($('storyEnemy'),'enemy',opponent,battle.enemy);
 $('storyPlayerName').textContent=player.name;$('storyEnemyName').textContent=enemy.name;
 const fame=$('storyFame'),zenkai=$('storyZenkai');
 dialog.setAttribute('aria-label',versusPlayer?'Walka PvP':'Walka fabularna');
 log.replaceChildren();fame.hidden=true;zenkai.hidden=true;close.hidden=true;
 for(const old of dialog.querySelectorAll('.story-burst'))old.remove();
 player.setVitals(start.player);enemy.setVitals(start.enemy);
 let index=0;
 function step(){
  const turn=battle.log[index];
  const line=document.createElement('div');line.className='story-line '+turn.side;
  line.textContent=result.turns[index];log.append(line);
  for(const event of turn.events)if(Number.isFinite(event.damage)&&event.kind!=='drain'){
   const receivesCredit=event.kind==='bleedTick'?turn.side!=='player':turn.side==='player';
   (receivesCredit?player:enemy).damage(event);
  }
  if(turn.vitals){player.setVitals(turn.vitals.player);enemy.setVitals(turn.vitals.enemy);}
  index++;
 }
 function finish(){
  clearInterval(duelReplayTimer);duelReplayTimer=null;
  player.setVitals(battle.player);enemy.setVitals(battle.enemy);
  player.end(battle.outcome);enemy.end(battle.outcome==='win'?'loss':battle.outcome==='loss'?'win':'draw');
  if(battle.outcome==='draw')dialog.querySelector('.story-history').append(resultBurst('draw'));
  close.hidden=false;
  if(battle.zenkai){zenkai.hidden=false;zenkai.textContent='Doznałeś Zenkai Boost, Twoja '+(zenkaiLabels[battle.zenkai.stat]??battle.zenkai.stat)+' rośnie o '+displayNumber(battle.zenkai.amount);}
  if(battle.fame){
   const change=Number(battle.fame.player);fame.hidden=false;
   fame.className='story-pvp-reward '+(change>0?'win':change<0?'loss':'draw');
   fame.textContent=change>0?'Zdobywasz '+change+' sławy':change<0?'Tracisz '+Math.abs(change)+' sławy':'Bez zmian punktów sławy';
  }
 }
 clearInterval(duelReplayTimer);
 if(!dialog.open)dialog.showModal();
 if(!replay||!battle.log.length){while(index<battle.log.length)step();finish();return;}
 // Prędkość z ustawień dotyczy walk PvP; „błyskawiczna” rozkłada całą walkę na około sekundę.
 const delay=versusPlayer?pvpSpeed()||Math.max(1,Math.floor(1000/battle.log.length)):500;
 duelReplayTimer=setInterval(()=>{step();if(index===battle.log.length)finish();},delay);
}
$('storyBattleDialog').addEventListener('cancel',event=>{if(duelReplayTimer!==null)event.preventDefault();});
$('storyBattleDialog').addEventListener('close',()=>{clearInterval(duelReplayTimer);duelReplayTimer=null;});
// Kliknięcie poza oknem walki (w tło) zamyka je, ale dopiero gdy odtwarzanie się skończyło, tak jak Esc.
$('storyBattleDialog').addEventListener('click',event=>{
 const dialog=event.currentTarget;
 if(event.target!==dialog||duelReplayTimer!==null)return;
 const box=dialog.getBoundingClientRect();
 if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
});
$('storyBattleClose').onclick=()=>$('storyBattleDialog').close();
// Nagroda może odblokować technikę, więc po odebraniu pobieramy listę od nowa.
let questNoRoom=null;
function questRoomKey(q){return [id(),q.id,q.stepIndex,...(view?.inventory?.items??[]).map(i=>i.bag_slot+':'+i.quantity)].join();}
$('questClaim').onclick=()=>run(async()=>{const q=selectedQuest();const choices=[...$('questRewards').querySelectorAll('input[name=questChoice]')],choice=choices.find(x=>x.checked)?.value;
 if(choices.length&&!choice)throw Error('quest_choice_required');
 await api.claimQuest(id(),q.id,q.stepIndex,q.requirement==='upgrade'?$('questItem').value:undefined,choice??ascensionPicker.value())
  .catch(error=>{if(error.message==='inventory_full')questNoRoom=questRoomKey(q);throw error;});
 await refresh();await loadCombatAndTechniques();},true);

// Refresh only activity state; preserve selected quest, equipment and unsaved combat layout.
setInterval(()=>{
 if(!api.authenticated()||!view||busy||document.hidden)return;
 if(!world?.battle?.manualTower&&!battlePollPaused&&battleRefreshDue(world?.battle?.tower?{...world,available:true}:world,performance.now(),lastBattleAttempt,openingBattlePollAt)){
  if(battlePollTask)return;
  lastBattleAttempt=performance.now();
  openingBattlePollAt=null;
  const character=id(),battleId=world.battle.id;
  const poll=async()=>{
   try{
    const before=world.battle;
    const {battle}=await api.settleBattle(character,battleId);
    if(!battle||battle.id!==battleId)throw Error('invalid_battle_response');
    if(id()!==character||world?.battle?.id!==battleId)return;
    // Commands wait for this read to finish, but the polling request itself never sets global busy.
    if(battle.status!=='running'){
     const [next,nextWorld]=await api.load(character);
     if(id()!==character||world?.battle?.id!==battleId)return;
     view=next;world=nextWorld;lastActivityRefresh=Date.now();
     if(!busy)render();
     return;
    }
    world={...world,battle};
    // Paint authoritative HP/​KI, EXP and gold immediately; other player data is refreshed without rebuilding the page.
    const now=performance.now();
    const plan=battleRefreshPlan(before,battle,view.profile,{sinceFull:now-lastBattleDetails,sinceInventory:now-lastBattleInventory,onInventory:currentPage==='inventory',orbStale:battleOrbStale});
    battleOrbStale=plan.orbStale;
    if(view?.combat?.vitals)view={...view,combat:{...view.combat,vitals:{...view.combat.vitals,...battle.hero}}};
    if(plan.player)view={...view,profile:applyBattlePlayer(view.profile,plan.player)};
    if(!busy){
     renderHud(false);renderBattleControls();
     if(plan.player&&['dashboard','stats','profile'].includes(currentPage))renderCharacterPanels();
    }
    if(plan.full)lastBattleDetails=now;
    if(plan.inventory){lastBattleInventory=now;battleOrbStale=false;}
    if(!plan.profile&&!plan.inventory&&!plan.combat&&!plan.quests)return;
    const [profile,inventory,combat,questData]=await Promise.all([plan.profile?api.profile(character):null,plan.inventory?api.inventory(character):null,plan.combat?api.combatStats(character):null,plan.quests?api.questCatalog(character):null]);
    if(id()!==character||world?.battle?.id!==battleId)return;
    view={...view,...(profile?{profile}:{}),...(inventory?{inventory}:{}),...(combat?{combat}:{})};
    if(questData)world={...world,catalog:questData.catalog??[]};
    if(!busy){
     renderHud(false);renderBattleControls(false);
     // Wejście na stronę jej nie przerysowuje, więc rysujemy także niewidoczne.
     if(questData)renderQuestJournal(world);
     if(inventory||profile)renderInventory();
     if((profile||combat)&&['dashboard','stats','profile'].includes(currentPage))renderCharacterPanels();
    }
   }catch(e){
    if(id()!==character||world?.battle?.id!==battleId)return;
    battlePollPaused=true;
    $('gameStatus').textContent='Błąd synchronizacji walki: '+e.message;
    if(!busy)renderBattleControls();
   }
  };
  battlePollTask=poll().finally(()=>{battlePollTask=null;});
 }
},50);

// Poza walką HP i KI wracają z czasem (serwer liczy regenerację), więc odświeżamy je co kilkanaście sekund.
setInterval(async()=>{
 if(!api.authenticated()||!view||busy||document.hidden||world?.battle?.status==='running')return;
 const v=view.combat?.vitals;if(!v||(Number(v.hp)>=Number(v.maxHp)&&Number(v.ki)>=Number(v.maxKi)))return;
 const character=id();
 try{const combat=await api.combatStats(character);if(id()!==character||busy)return;view={...view,combat};renderHud(false);if(['dashboard','stats','profile'].includes(currentPage))renderCharacterPanels();}catch{}
},12000);
const spiritTick=spiritRefresher({api,
 current:()=>({character:id(),version:viewVersion,view:api.authenticated()?view:null,world}),
 apply:(patch,catalog,advanced)=>{view={...view,...patch};if(catalog)world={...world,catalog};if(!busy)render();if(advanced)void showTrainingPreview();},
 reload:async()=>{await refresh();if(!busy)render();void showTrainingPreview();},
 fail:e=>{if(!api.authenticated()){view=world=null;options('character',[]);render();}$('gameStatus').textContent='Błąd: '+e.message;}
});
setInterval(()=>{
 void spiritTick(busy||document.hidden);
 if(!api.authenticated()||!view||busy||document.hidden)return;
 renderActivityClock();
 if(battlePollTask||!activityRefreshDue(view,Date.now(),lastActivityRefresh))return;
 lastActivityRefresh=Date.now();
 void run(async()=>{
  const character=id();
  const spirit=await api.spirit(character);
  const [training,profile,combat]=await Promise.all([api.training(character),api.profile(character),api.combatStats(character)]);
 if(world?.available){const {catalog}=await api.questCatalog(character);world={...world,catalog};}
  if(id()===character&&view)view={...view,training:training.job,spirit,profile,combat};
 },true);
},1000);

// Keep the same-origin workstation mounted for the current character, including uncertain operation IDs.
let smithCharacter=null,smithRequests=0,smithLocalBusy=false,smithPending=false,smithMode='upgrades';
function smithLocked(){return smithRequests>0||smithLocalBusy||smithPending;}
function mountSmith(){
 if(!id()||!api.authenticated()||!view)return;
 const mode=currentLabel==='Kowalstwo'?'crafting':'upgrades';
 if(smithCharacter!==id()){
  smithCharacter=id();smithMode=mode;$('smithFrame').src='/smith?embedded=1';
 }else if(!smithLocked()){
  // Plecak mógł się zmienić poza kowalem (zakładanie/zdejmowanie), więc przy każdym wejściu dociągamy świeże dane.
  if(smithMode!==mode){smithMode=mode;$('smithFrame').contentWindow.postMessage({type:'dbo-smith-mode',mode},location.origin);}
  else $('smithFrame').contentWindow.postMessage({type:'dbo-smith-refresh'},location.origin);
 }
}
function resetSmith(){
 smithCharacter=null;smithLocalBusy=false;smithPending=false;$('smithFrame').src='about:blank';
}
window.dboSmithRequest=async(character,path,method,data)=>{
 if(!smithCharacter||character!==smithCharacter||character!==id()||!api.authenticated())throw Object.assign(Error('unauthorized'),{status:401});
 const prefix='/api/v1/characters/'+character+'/';
 if(typeof path!=='string'||!path.startsWith(prefix)||!['GET','POST'].includes(method))throw Error('invalid_smith_request');
 const resource=path.slice(prefix.length);
 const inventoryRead=method==='GET'&&resource==='inventory';
 // Kowal może tylko przesuwać przedmioty w plecaku (to samo żądanie co w Ekwipunku).
 const inventoryMove=method==='POST'&&resource==='inventory'&&data?.action==='move'&&typeof data.itemId==='string'&&Number.isSafeInteger(data.destination);
 if(!inventoryRead&&!inventoryMove&&!['upgrades','quality','crafting','plans'].includes(resource))throw Error('invalid_smith_request');
 if(method==='POST'&&(currentPage!=='smith'||busy))throw Object.assign(Error('activity_busy'),{status:409});
 smithRequests++;
 try{return await (inventoryRead?api.inventory(character):inventoryMove?api.move(character,data.itemId,data.destination):api.smith(character,resource,method,data));}finally{smithRequests--;}
};
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==$('smithFrame').contentWindow||!smithCharacter)return;
 if(event.data?.type==='dbo-smith-height'&&Number.isFinite(event.data.height))$('smithFrame').style.height=Math.max(600,Math.min(4000,Math.ceil(event.data.height)))+'px';
 if(event.data?.type==='dbo-smith-ready')event.source.postMessage({type:'dbo-smith-connect',characterId:smithCharacter,mode:smithMode,level:view?.profile?.level??1},location.origin);
 if(event.data?.type==='dbo-smith-state'){smithLocalBusy=event.data.busy===true;smithPending=event.data.pending===true;$('switchCharacter').disabled=$('logout').disabled=dimmed()||smithPending;}
 if(event.data?.type==='dbo-smith-changed'&&api.authenticated()&&!busy)void run(refresh,true);
 if(event.data?.type==='dbo-smith-expired'){resetSmith();void run(async()=>{await api.logout();view=world=null;options('character',[]);});}
});
// Postać rusza od razu (te same kolizje co na serwerze), serwer potwierdza i poprawia pozycję; najwyżej jedno zapytanie naraz.
const movementKeys=new Set(),movementPointers=new Map();
const directions={arrowup:'up',w:'up',arrowdown:'down',s:'down',arrowleft:'left',a:'left',arrowright:'right',d:'right'};
const worldStepInterval=250;
let moving=false,moveTimer=0,walkStale=false;
const pace=walkPace();
function clearMovement(){movementKeys.clear();movementPointers.clear();}
function movementAllowed({whileBusy=false}={}){return currentPage==='world'&&api.authenticated()&&view&&world?.available&&world.map?.geometryApproved&&world.position&&(whileBusy||!busy)&&!document.hidden&&!view.training&&view.spirit?.session?.status!=='active'&&world.battle?.status!=='running'&&!document.querySelector('dialog[open]');}
document.addEventListener('keydown',event=>{
 // E to tylko interakcja na mapie (NPC, portal, boss, łup); nie otwiera dziennika misji.
 if(currentPage==='world'&&isQuestShortcut(event,{allowShift:true})&&api.authenticated()&&view&&id()&&!document.querySelector('dialog[open]')){
  event.preventDefault();
  // Krok ruchu albo odświeżenie trwa tyle, co odpowiedź serwera: „E” czeka na koniec zamiast przepadać.
  if(busy)queuedInteraction={skipPickups:event.shiftKey,character:id(),until:performance.now()+3000};
  else interact(event.shiftKey);
  return;
 }
 const key=directions[event.key.toLowerCase()];
 if(!key||event.ctrlKey||event.altKey||event.metaKey||event.target.closest?.('input,select,textarea,[contenteditable]')||!movementAllowed({whileBusy:true}))return;
 event.preventDefault();
 // Powtórki przytrzymanego klawisza nie mogą wznowić ruchu po błędzie ani po wyczyszczeniu klawiszy.
 if(event.repeat)return;
 movementKeys.add(key);scheduleWorldMovement();
});
let queuedInteraction=null;
// Przycisk E na ekranie dotykowym działa jak klawisz E.
$('padInteract').onclick=()=>{
 if(currentPage!=='world'||!api.authenticated()||!view||!id()||document.querySelector('dialog[open]'))return;
 if(busy)queuedInteraction={skipPickups:false,character:id(),until:performance.now()+3000};else interact(false);
};
function flushInteraction(){
 const queued=queuedInteraction;if(!queued||busy)return;
 queuedInteraction=null;
 if(performance.now()<queued.until&&queued.character===id()&&!document.querySelector('dialog[open]'))interact(queued.skipPickups);
}
function interact(skipPickups){
  if(!movementAllowed())return;
  const interaction=nearbyWorldInteraction(skipPickups);
  if(!interaction)return;
  const {kind,target}=interaction;
  if(kind==='quest'){openWorldQuest(target.questId);return;}
  if(kind==='trader'){openTrader(target);return;}
  if(kind==='boss'){bossOpen=true;renderWorldStation(world.map,world.position);$('forestBossFight')?.focus();return;}
  if(kind==='dungeon'){$('worldBossSide')?.querySelector('[data-dungeon-enter]')?.focus();return;}
  const [select,button]=kind==='portal'?['portalId','portal']:['pickupId','pickupCollect'];
  $(select).value=target.id;
  if(!$(button).disabled)$(button).click();
}
document.addEventListener('keyup',e=>{const key=directions[e.key.toLowerCase()];if(key)movementKeys.delete(key);});
window.addEventListener('blur',clearMovement);
document.addEventListener('visibilitychange',clearMovement);
for(const button of $('movementPad').querySelectorAll('button[data-direction]')){
 button.style.touchAction='none';
 button.onpointerdown=e=>{if(!movementAllowed({whileBusy:true}))return;e.preventDefault();button.setPointerCapture(e.pointerId);movementPointers.set(e.pointerId,button.dataset.direction);scheduleWorldMovement();};
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>movementPointers.delete(e.pointerId);
}
function scheduleWorldMovement(delay=0){
 if(!moveTimer&&!moving&&(movementKeys.size||movementPointers.size))moveTimer=setTimeout(walkFromInput,delay);
}
async function walkFromInput(){
 moveTimer=0;
 if(!movementAllowed()){
  if(busy)scheduleWorldMovement(worldStepInterval);
  else clearMovement();
  return;
 }
 // Skosy (np. upleft) to dwa kierunki naraz.
 const keys=new Set([...movementKeys,...[...movementPointers.values()].flatMap(d=>d.match(/up|down|left|right/g))]);
 const dx=Number(keys.has('right'))-Number(keys.has('left')),dy=Number(keys.has('down'))-Number(keys.has('up'));
 if(!dx&&!dy){scheduleWorldMovement(worldStepInterval);return;}
 const start=performance.now(),from=world.position,character=id(),{map}=world,policy=map.movementPolicy;
 const step=pace.next(start,from,policy,worldStepInterval,map.geometry&&policy?ms=>{
  let to=null;
  try{to={...from,...stepWorldDirection(map.geometry,from,{dx,dy},policy.pixelsPerSecond*ms/1000)};}catch{}
  return to;
 }:null);
 if(!step){scheduleWorldMovement(worldStepInterval);return;}
 const {stepMs,predicted}=step;
 if(predicted){world={...world,position:predicted};animateWorldStep(from,predicted,stepMs);}
 moving=true;busy=true;walkStale=false;
 try{
  const {position}=await api.walkWorld(character,dx,dy);
  if(character!==id()||from.mapId!==world?.map?.id)return;
  pace.settled(step,from,position);
  // Animacja płynnie przechodzi od tego, co widać, do pozycji potwierdzonej przez serwer.
  const now=performance.now(),shown={...displayedWorldPosition(world.position,now)};
  world={...world,position};
  animateWorldStep(shown,position,Math.max(60,stepMs-(now-start)));
 }catch(error){
  if(predicted&&character===id()&&world?.position===predicted)world={...world,position:from};
  if(!['world_movement_too_soon','world_publication_busy'].includes(error.message)){
   clearMovement();
   $('status').textContent='Ruch: '+error.message;
   // Odpowiedź sprzed dotarcia po podróży nie może nadpisać nowszej mapy.
   const version=viewVersion;
   try{const [{position},{map}]=await Promise.all([api.position(character),api.worldMap(character)]);if(character===id()&&version===viewVersion){world={...world,position,map};walkStale=true;}}catch{}
  }
 }finally{
  moving=false;busy=false;
  if(currentPage==='world'&&world?.map)renderWorldAfterStep();
  flushInteraction();
  scheduleWorldMovement(Math.max(0,worldStepInterval-(performance.now()-start)));
 }
}

let dailyRequest=0,dailyPending=false,dailyShown=null;const pendingShopOps=new Map();
// Progi serii muszą zgadzać się ze streakStats i dragonReward (src/character/streak.mjs).
const streakMilestones=[[7,'+10% obrażeń przeciw bossom i +1% wartości ataku'],[14,'+1 p.p. szansy na ulepszenie i +1% obrony'],[21,'Próg pośredni, bez dodatkowego bonusu'],[30,'+1 SM do każdej nagrody w Smoczych Monetach']];
function renderDragonShop(data){
 const {offers,streak,effects,enabled}=data.shop;
 const node=(tag,text='',className='')=>{const el=document.createElement(tag);el.textContent=text;if(className)el.className=className;return el;};
 const art=(path,size,className='')=>{const image=new Image(size,size);image.alt='';image.className=className;image.src=artSource(path)??'';return image;};
 const max=streakMilestones.at(-1)[0];
 $('dailySummary').textContent='Seria: '+streak.days+' / '+max+' dni · Punkty aktywności: '+data.points;
 $('dailyProgress').style.width=Math.min(100,streak.days/max*100)+'%';
 const track=$('dailyProgress').parentElement;
 for(const old of track.querySelectorAll('.dbi-daily-milestone'))old.remove();
 for(const [days,bonus] of streakMilestones){
  const reached=streak.days>=days;
  const milestone=node('span',String(days),'dbi-daily-milestone'+(reached?' reached':''));milestone.tabIndex=0;milestone.style.left=days/max*100+'%';
  const tip=node('span','','dbi-daily-tip');tip.id='dailyTip'+days;tip.setAttribute('role','tooltip');
  tip.append(node('strong',days+' dni · '+(reached?'aktywny':'brakuje '+(days-streak.days))),node('span',bonus));
  milestone.setAttribute('aria-describedby',tip.id);milestone.append(tip);track.append(milestone);
 }
 const buy=offer=>{
  if(dailyPending||dailyShown!==id())return;
  if(offer.price>=20&&!mustConfirm('Kupić „'+offer.name+'” za '+offer.price+' SM? Pozostanie '+(BigInt(data.coins)-BigInt(offer.price))+' SM.'))return;
  void refreshDaily({buy:true,offer});
 };
 const unavailable=offer=>!enabled||!offer.available||offer.remaining===0||BigInt(data.coins)<BigInt(offer.price);
 // render() ustawia disabled z dataset.pending, więc sam atrybut disabled nie przetrwa odświeżenia widoku.
 const lock=(button,off)=>{button.disabled=off;button.dataset.pending=off?'1':'0';};
 const shield=offers.find(o=>o.key==='tarcza-serii');
 const slots=node('div','','dbi-daily-shield-slots');
 for(let slot=0;slot<shield.limit;slot++){
  const owned=slot<streak.shields;
  const button=node('button','','dbi-daily-shield'+(owned?' owned':''));button.type='button';
  button.append(art(shield.image,28),node('span',owned?'Tarcza aktywna':'Kup tarczę · '+shield.price+' SM'));
  lock(button,owned||unavailable(shield));button.onclick=()=>buy(shield);slots.append(button);
 }
 $('dailyShields').replaceChildren(slots,node('small','Komplet trzech nagród w ciągu dnia przedłuża serię. Tarcza chroni ją przez jeden opuszczony dzień.'));
 const ends=new Map();
 for(const e of effects)ends.set(e.name,Math.max(ends.get(e.name)??0,Date.parse(e.end)));
 $('dailyStreak').replaceChildren(...[...ends].map(([name,end])=>node('div',name+' do '+new Date(end).toLocaleString('pl-PL'))));
 const list=$('dragonOffers');list.replaceChildren();
 const period={week:'w tygodniu',month:'w miesiącu',stock:'do zapasu',total:'na postać'};
 for(const offer of offers){
  if(offer===shield)continue;
  const card=node('article','','dbi-daily-shop-item dbi-senzu-bag-offer');
  card.append(art(offer.image,80,'dbi-senzu-bag-main'),node('strong',offer.name));
  if(offer.description)card.append(node('div',offer.description,'dbi-senzu-bag-description'));
  const meta=node('div','','dbi-senzu-bag-meta');
  const cost=node('span','Koszt: ');cost.append(node('b',compactNumber(offer.price)+' Smoczych Monet'));
  const limit=node('span','Limit: ');limit.append(node('b',offer.limit?'Pozostało '+offer.remaining+'/'+offer.limit+' '+period[offer.period]:'Bez limitu'));
  meta.append(cost,limit);card.append(meta);
  if(offer.contents.length){
   const contents=node('div','','dbi-senzu-bag-contents');
   if(offer.contents.length>4){contents.classList.add('long');contents.tabIndex=0;}
   for(const item of offer.contents){
    const row=node('div','','dbi-senzu-bag-row');row.append(art(item.image,24),node('span',item.name+' ×'+item.quantity));contents.append(row);
   }
   card.append(contents);
  }
  const button=node('button','Zapłać');button.type='button';lock(button,unavailable(offer));button.onclick=()=>buy(offer);
  card.append(button);list.append(card);
 }
}

async function refreshDaily(claim=null){
 const character=id();if(!character||!api.authenticated()||currentPage!=='daily'||dailyPending)return;
 const seq=++dailyRequest,current=()=>seq===dailyRequest&&character===id()&&currentPage==='daily'&&api.authenticated();
 dailyPending=true; $('dragonOffers').inert=true;
 // Czyścimy tylko cudzą listę; własna zostaje na ekranie do czasu pobrania nowej.
 if(dailyShown!==character){$('dailyTasks').replaceChildren();$('dragonOffers').replaceChildren();$('dailyStreak').replaceChildren();$('dailyShields').replaceChildren();$('shopFeedback').textContent='';$('dailyStatus').textContent='Pobieranie aktywności…';}
 try{
  const buying=claim?.buy===true;
  const pending=buying?(pendingShopOps.get(character+claim.offer.key)??{id:crypto.randomUUID(),price:claim.offer.price}):null;
  if(buying)pendingShopOps.set(character+claim.offer.key,pending);
  const data=buying?await api.buySenzu(character,pending.id,pending.price,claim.offer.key):claim?await api.claimDaily(character,claim.day,claim.taskId):await api.daily(character);
  if(buying)pendingShopOps.delete(character+claim.offer.key);
  if(!current())return;
  $('dailyCount').textContent='Licznik dziennych aktywności: '+data.tasks.filter(task=>task.claimed).length+' / '+data.tasks.length+' · Reset o 00:00';
  $('dailyCoins').textContent=BigInt(data.coins).toLocaleString('pl-PL');
  const names={kills:'Pokonane potwory',bosses:'Pokonani bossowie',quests:'Wykonane zadania'};
  $('dailyTasks').replaceChildren();dailyShown=character;
  for(const task of data.tasks){
   const section=$('dailyTaskTemplate').content.firstElementChild.cloneNode(true);
   section.querySelector('h3').textContent=task.title;
   const conditions=section.querySelector('.dbi-daily-conditions');
   for(const goal of task.conditions){
    const row=$('dailyConditionTemplate').content.firstElementChild.cloneNode(true);
    row.querySelector('span').textContent=names[goal.key]??goal.key;
    row.querySelector('b').textContent=Math.min(goal.value,goal.goal)+' / '+goal.goal;
    row.querySelector('.dbi-daily-bar>div').style.width=Math.min(100,goal.value/goal.goal*100)+'%';
    conditions.append(row);
   }
   section.querySelector('.dbi-daily-reward').textContent='Nagroda: '+[...(task.reward.coins?[task.reward.coins+' Smoczych Monet']:[]),...task.reward.items.map(i=>i.name+' ×'+i.quantity)].join(' + ');
   const button=section.querySelector('button');
   button.disabled=task.claimed||!task.ready;button.dataset.pending=button.disabled?'1':'0';
   button.textContent=task.claimed?'Odebrano':'Odbierz';button.onclick=()=>void refreshDaily({day:data.day,taskId:task.id});
   $('dailyTasks').append(section);
  }
  renderDragonShop(data);
  // Tarczę kupuje się pod paskiem serii, więc komunikat o niej też jest na górze.
  const atTop=claim?.offer?.key==='tarcza-serii',bought=buying?'Kupiono „'+claim.offer.name+'” za '+data.receipt.price+' SM.':'';
  $('shopFeedback').textContent=atTop?'':bought;
  $('dailyStatus').textContent=atTop?bought:!buying&&claim?'Nagroda rozliczona.':'';
  if(claim)await syncView();
 }catch(e){
  const errors={shop_limit:'Wyczerpano limit tej oferty.',shop_price_conflict:'Cena uległa zmianie. Odśwież oferty.',shop_unavailable:'Oferta niedostępna.',insufficient_funds:'Za mało Smoczych Monet.',inventory_full:'Zrób miejsce w ekwipunku.'};
  if(claim?.buy&&errors[e.message])pendingShopOps.delete(character+claim.offer.key);
  if(current())$(claim?.buy&&claim.offer.key!=='tarcza-serii'?'shopFeedback':'dailyStatus').textContent=errors[e.message]??'Nie udało się rozliczyć aktywności. '+e.message;
 }
 finally{dailyPending=false; $('dragonOffers').inert=false;}
}
$('dailyRefresh').onclick=()=>void refreshDaily();


const manualBits={walk:1,attack:2,dodge:4,s0:8,s1:16,s2:32,s3:64,form:128},manualKeys={w:'walk',arrowup:'walk',j:'attack',k:'dodge',' ':'dodge',1:'s0',2:'s1',3:'s2',4:'s3',5:'form'};
// Wybór technik przed walką; po pierwszym kroku trzyma go serwer.
let manualLoadout=null,manualSetupBattle=null,manualFetchAt=0;
const manualHeld=new Map(),manualPending=new Map();
function resetManualControls(){manualHeld.clear();manualPending.clear();}
async function fillManualSetup(battleId){
 const character=id(),{techniques,transformations}=await api.techniques(character);
 if(id()!==character||manualSetupBattle!==battleId)return;
 // Lista daje też poziomy do ikon na przyciskach.
 manualKnown=[...techniques,...transformations];
 let saved={};try{saved=JSON.parse(localStorage.getItem('dbi.tower.'+character))??{};}catch{/* brak pamięci przeglądarki: wybór domyślny */}
 // Ta sama technika nie może stać w dwóch slotach (serwer to odrzuca).
 const taken=new Set(),fill=(select,list,value)=>{select.replaceChildren(new Option('— brak —',''),...list.map(t=>new Option(t.name,t.id)));select.value=!taken.has(value)&&list.some(t=>t.id===value)?value:'';if(select.value)taken.add(select.value);};
 document.querySelectorAll('[data-tower-slot]').forEach((select,i)=>fill(select,techniques,saved.techniques?saved.techniques[i]:techniques[i]?.id));
 fill($('manualTowerForm'),transformations,saved.form===undefined?transformations[0]?.id:saved.form);
 $('manualTowerStart').disabled=false;
}
for(const select of document.querySelectorAll('[data-tower-slot]'))select.onchange=()=>{
 for(const other of document.querySelectorAll('[data-tower-slot]'))if(other!==select&&other.value===select.value)other.value='';
};
$('manualTowerStart').onclick=()=>{
 manualLoadout={techniques:[...document.querySelectorAll('[data-tower-slot]')].map(select=>select.value||null),form:$('manualTowerForm').value||null};
 try{localStorage.setItem('dbi.tower.'+id(),JSON.stringify(manualLoadout));}catch{/* brak pamięci przeglądarki: wybór domyślny */}
 $('manualTowerSetup').hidden=true;manualClock.reset(performance.now());
};
const towerScene=createTowerScene($('manualTowerScene'),{walkSprite:()=>heroSprite(),format:v=>displayNumber(v)});
const towerHud=createTowerHud($('manualTower'),{format:v=>displayNumber(v),techniqueImage});
let manualKnown=[];
function renderManualTower(battle,running){
 const tower=battle.manualTower;
 if(manualSetupBattle!==battle.id){
  manualSetupBattle=battle.id;manualLoadout=null;manualKnown=[];towerScene.reset();towerHud.reset();resetManualControls();manualFetchAt=0;
  // Start dopiero z wczytanymi technikami; po błędzie następne odświeżenie próbuje jeszcze raz.
  $('manualTowerStart').disabled=true;
 }
 // Po błędzie ponawiamy samo pobranie (bez czyszczenia sterowania w trakcie walki), nie częściej niż co 5 s.
 if(running&&performance.now()>=manualFetchAt){
  manualFetchAt=Infinity;
  void fillManualSetup(battle.id).catch(error=>{if(manualSetupBattle===battle.id)manualFetchAt=performance.now()+5000;$('gameStatus').textContent='Wysoka Wieża: '+error.message;});
 }
 $('manualTowerSetup').hidden=!running||!!tower.slots||!!manualLoadout;
 towerScene.update(tower,battle.hero.hp,view?.profile?.race_id,running);
 towerHud.update({tower,hero:battle.hero,name:view?.profile?.name??'Postać',running,known:manualKnown});
}

const manualClock=createManualTowerClock();
let manualBattleId=null;
function manualBattleVisible(){return currentPage==='world'&&world?.battle?.manualTower&&world.battle.status==='running'&&hiddenBattleId!==world.battle.id&&$('engineBattlePanel').open&&!document.hidden;}
// Naciśnięcie czeka do 0,7 s na gotowość postaci, a przytrzymanie powtarza akcję.
const manualPress=action=>manualPending.set(action,performance.now()+700);
document.addEventListener('keydown',event=>{
 if(!manualBattleVisible()||event.target?.closest?.('input,select,textarea,[contenteditable]')||event.target?.closest?.('dialog:not(#engineBattlePanel)'))return;
 const key=event.key.toLowerCase(),action=manualKeys[key];
 // Enter i spacja na przycisku naciskają ten przycisk, zamiast robić odskok.
 if(!action||(key===' '||key==='enter')&&event.target?.closest?.('button'))return;
 event.preventDefault();manualHeld.set(key,action);
 if(!event.repeat)manualPress(action);
});
document.addEventListener('keyup',event=>{manualHeld.delete(event.key.toLowerCase());});
window.addEventListener('blur',resetManualControls);
document.addEventListener('visibilitychange',resetManualControls);
for(const button of document.querySelectorAll('[data-tower]')){
 const action=button.dataset.tower;
 // Klik bez wskaźnika (detail 0) to klawiatura; preventDefault nie zostawia fokusu po dotyku i myszy.
 button.onclick=event=>{if(event.detail===0)manualPress(action);};
 button.onpointerdown=event=>{event.preventDefault();button.setPointerCapture(event.pointerId);manualHeld.set(event.pointerId,action);manualPress(action);};
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=event=>{manualHeld.delete(event.pointerId);};
}
runManualTowerPulse(async()=>{
 if(!manualBattleVisible()){manualBattleId=null;resetManualControls();return;}
 const battle=world.battle;
 if(manualBattleId!==battle.id){manualBattleId=battle.id;manualClock.reset(performance.now());return;}
 for(const [action,until] of manualPending)if(until<performance.now())manualPending.delete(action);
 const bits=[...manualHeld.values(),...manualPending.keys()].reduce((mask,action)=>mask|manualBits[action],0);
 const inputs=manualClock.take(performance.now(),bits,busy||battlePollTask||!battle.manualTower.slots&&!manualLoadout,battle.manualTower);
 if(!inputs)return;
 const ticks=inputs.length,character=id(),loadout=battle.manualTower.slots?null:manualLoadout;
 const step=async()=>{
  try{
   const data=await api.stepManualTower(character,battle.id,battle.manualTower.tick,inputs,loadout);
   if(id()!==character||world?.battle?.id!==battle.id)return;
   manualClock.accept(ticks);world={...world,battle:data.battle};
   // Przyjęty odskok albo technika nie czekają już na wykonanie.
   const view=data.battle.manualTower;
   if(view?.dodgeMs>0)manualPending.delete('dodge');
   if(view?.heroMs>0){manualPending.delete('attack');view.slots?.forEach((slot,i)=>{if(slot.readyMs>0)manualPending.delete('s'+i);});if(view.form?.turns)manualPending.delete('form');}
   if(data.battle.status==='finished'){await refresh();if(!busy)render();}
   else if(!busy)renderBattleControls();
  }catch(error){
   if(id()!==character||world?.battle?.id!==battle.id)return;
   try{await refresh();}catch{}
   if(error.message!=='dungeon_tick_conflict')$('gameStatus').textContent='Wysoka Wieża: '+error.message;
   manualClock.reset(performance.now());
   if(!busy)render();
  }
 };
 battlePollTask=step().finally(()=>{battlePollTask=null;manualClock.done();});
});

const rail=$('nav'),railFlyout=$('dbiNavFlyout');
const railEntries=new Map();
let openRailButton=null;
const navIcons={ 'ŚWIAT':'map','POSTAĆ':'hero','AKTYWNOŚCI':'training','WZMOCNIENIA':'battle','SPOŁECZNOŚĆ':'♟','GILDIA':'guild','POCZTA':'✉','BAZA WIEDZY':'quests','GM':'⚙' };
function updateRailSelection(){
 for(const [button,entries] of railEntries){
  const active=entries.some(entry=>entry.dataset.page===currentPage&&entry.textContent===currentLabel);
  button.classList.toggle('rail-current',active);
  for(const entry of entries)entry.toggleAttribute('data-active',entry.dataset.page===currentPage&&entry.textContent===currentLabel);
 }
 for(const button of rail.querySelectorAll('button[data-page]')){
  if(button.dataset.page===currentPage)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 }
 for(const entry of railFlyout.querySelectorAll('button')){
  if(entry.hasAttribute('data-active'))entry.setAttribute('aria-current','page');
  else entry.removeAttribute('aria-current');
 }
}
function closeRailFlyout(restoreFocus=false){
 if(!openRailButton)return;
 const button=openRailButton;
 openRailButton=null;
 railFlyout.hidden=true;railFlyout.replaceChildren();
 button.setAttribute('aria-expanded','false');
 if(restoreFocus)button.focus();
}
function positionRailFlyout(){
 if(!openRailButton)return;
 const anchor=openRailButton.getBoundingClientRect(),menu=rail.parentElement.getBoundingClientRect();
 if(anchor.bottom<=menu.top||anchor.top>=menu.bottom){closeRailFlyout();return;}
 const width=Math.min(246,window.innerWidth-16),maxHeight=window.innerHeight-16;
 const right=menu.right+6+width<=window.innerWidth-8;
 Object.assign(railFlyout.style,{width:width+'px',maxHeight:maxHeight+'px',left:(right?menu.right+6:Math.max(8,Math.min(anchor.left,window.innerWidth-width-8)))+'px'});
 const top=right?anchor.top:anchor.bottom+6;
 railFlyout.style.top=Math.max(8,Math.min(top,window.innerHeight-railFlyout.offsetHeight-8))+'px';
 railFlyout.classList.toggle('dbi-nav-flyout-below',!right);
}
function openRailFlyout(button,label){
 const same=openRailButton===button;closeRailFlyout();
 if(same)return;
 openRailButton=button;button.setAttribute('aria-expanded','true');
 railFlyout.setAttribute('aria-label','Podkategorie: '+label);
 railFlyout.append(...railEntries.get(button));railFlyout.hidden=false;
 updateRailSelection();positionRailFlyout();
}
function decorateRailButton(button,label){
 const icon=navIcons[label],isGraphic=/^[a-z]+$/.test(icon??'');
 const art=document.createElement(isGraphic?'img':'span'),caption=document.createElement('span');
 art.className=isGraphic?'rail-icon':'rail-symbol';
 art.setAttribute('aria-hidden','true');
 if(isGraphic){art.alt='';art.src='/engine-art/ui/dojo-controls/'+icon+'.png';}
 else art.textContent=icon??'';
 caption.className='rail-caption';
 const title=label==='GM'?label:label[0]+label.slice(1).toLocaleLowerCase('pl');
 caption.textContent=title;
 button.setAttribute('aria-label',title);
 button.replaceChildren(art,caption);
}
for(const item of [...rail.children]){
 if(item.tagName!=='DETAILS'){decorateRailButton(item,item.textContent);continue;}
 const label=item.querySelector('summary').textContent,entries=[...item.querySelectorAll('button')];
 const button=document.createElement('button');button.type='button';
 decorateRailButton(button,label);button.setAttribute('aria-controls',railFlyout.id);button.setAttribute('aria-expanded','false');button.setAttribute('aria-haspopup','true');
 railEntries.set(button,entries);
 for(const entry of entries){
  const choose=entry.onclick;
  entry.onclick=()=>{closeRailFlyout(true);choose();};
 }
 button.onclick=()=>openRailFlyout(button,label);
 item.replaceWith(button);
}
rail.insertBefore([...railEntries.keys()].at(-1),guildButton);
rail.append(gmMailButton);
updateRailSelection();
document.addEventListener('pointerdown',event=>{
 if(!railFlyout.contains(event.target)&&!rail.contains(event.target))closeRailFlyout();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&openRailButton){event.preventDefault();closeRailFlyout(true);}
});
rail.addEventListener('scroll',positionRailFlyout,{passive:true});
window.addEventListener('scroll',positionRailFlyout,{passive:true,capture:true});
window.addEventListener('resize',positionRailFlyout,{passive:true});

const worldFrame=$('worldFrame'),worldCanvas=$('worldOverview');
new ResizeObserver(()=>{
 if(currentPage!=='world'||!worldFrame.clientWidth||!worldFrame.clientHeight)return;
 const scale=Math.min(window.devicePixelRatio||1,2);
 const width=Math.round(worldFrame.clientWidth*scale),height=Math.round(worldFrame.clientHeight*scale);
 if(worldCanvas.width===width&&worldCanvas.height===height)return;
 worldCanvas.width=width;worldCanvas.height=height;renderWorldOverview();
}).observe(worldFrame);

// Sesja: po godzinie bez akcji gracza wylogowanie; ramka kowala też liczą się jako akcja.
let hadSession=api.authenticated();
const watchActivity=target=>{for(const type of ['pointerdown','keydown','wheel'])target?.addEventListener(type,()=>void api.activity(),{capture:true,passive:true});};
watchActivity(document);
$('smithFrame').addEventListener('load',()=>watchActivity($('smithFrame').contentDocument));
setInterval(()=>{
 if(api.authenticated()&&!api.expired()){hadSession=true;return;}
 if(!hadSession||busy)return;
 hadSession=false;tabStorage?.removeItem(characterKey);
 for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
 resetGuildView();resetSmith();
 void run(async()=>{try{await api.logout();}catch{}finally{layout=null;lootRecovery=lootReceipt=null;view=world=null;options('character',[]);restoreRememberedLogin();authMode(false);$('message').textContent='Sesja wygasła. Zaloguj się ponownie.';}});
},5000);

render();
// Po F5 wracamy od razu do gry tą samą postacią, bez migania logowaniem i wyborem postaci.
if(api.authenticated()){
 const saved=tabStorage?.getItem(characterKey);
 restoring=!!saved;
 void run(async()=>{
  try{
   if(restoring)$('status').textContent='Wczytywanie gry…';
   await roster();
   if(saved&&[...$('character').options].some(option=>option.value===saved)){$('character').value=saved;await refresh();void showTrainingPreview();}
   $('status').textContent='';
   // Powrót ze Stripe: pokazujemy sklep. Zeni dopisuje webhook, nie ten adres.
   const back=new URLSearchParams(location.search).get('platnosc');
   if(back&&id()){
    window.history.replaceState(null,'',location.pathname);
    void premiumShop.open(back==='ok'?'Dziękujemy. Zeni pojawią się, gdy Stripe potwierdzi płatność (zwykle w kilka sekund). Status zobaczysz w Historii.':'Płatność anulowana. Nic nie zostało pobrane.');
   }
  }finally{restoring=false;}
 });
}
