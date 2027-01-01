// Ile pracy i żądań robi interfejs po jednym zdarzeniu. Wołane z online-process-db.integration.mjs.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {AuthService} from '../src/auth/service.mjs';
import {isolatedPage} from './browser-page.mjs';

// Nowe konto i postać w osobnej karcie, już po „Wejdź do gry”.
async function enterGame(browser,base,pool,login,name,prepare){
 const auth=new AuthService(pool),password='private-test-only';
 await auth.register(login,password);
 const token=await auth.login(login,password,{game:true});
 const created=await fetch(base+'/api/v1/characters',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name,raceId:'saiyan'})});
 assert.equal(created.status,201);
 const page=await isolatedPage(browser);
 await page.setViewportSize({width:1400,height:1000});
 page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(session=>sessionStorage.setItem('dboidle_session',session),JSON.stringify({token,activeAt:Date.now()}));
 const get=async path=>(await fetch(base+'/api/v1/'+path,{headers:{Authorization:'Bearer '+token}})).json();
 await prepare?.({page,get,characterId:(await created.json()).id});
 await page.goto(base+'/play');
 await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
 return {page,errors};
}

// [L10] Krok przerysowuje to, co zależy od pozycji, a nie dziennik i okno misji.
export async function checkWalkRedraw(browser,base,pool){
 const {page,errors}=await enterGame(browser,base,pool,'walk_redraw_check','Walk Redraw');
 await page.getByRole('button',{name:'Świat',exact:true}).click();
 await page.locator('#worldOverview').waitFor({state:'visible'});
 await page.locator('#movementPad button[data-direction="left"]:enabled').waitFor({state:'attached'});
 await sleep(1500);
 await page.evaluate(()=>{
  window.rebuilds={};
  for(const id of ['questState','questDialog','worldState']){
   window.rebuilds[id]=0;
   new MutationObserver(records=>{window.rebuilds[id]+=records.length;}).observe(document.getElementById(id),{childList:true});
  }
 });
 const position=()=>page.locator('#worldState').textContent();
 const before=await position();
 let steps=0;
 const count=response=>{if(response.url().endsWith('/world-position/move')&&response.ok())steps++;};
 page.on('response',count);
 await page.keyboard.down('ArrowLeft');
 for(let i=0;i<100&&steps<4;i++)await sleep(50);
 await page.keyboard.up('ArrowLeft');
 await sleep(800);
 page.off('response',count);
 const rebuilds=await page.evaluate(()=>window.rebuilds);
 console.log('WALK_REDRAW '+JSON.stringify({steps,...rebuilds}));
 assert.ok(steps>=4,'The character did not walk');
 assert.notEqual(await position(),before,'The position must follow the steps');
 assert.equal(rebuilds.worldState,steps,'One diagnostics rebuild per step');
 // Zapas na jedno pełne odświeżenie z tła.
 assert.ok(rebuilds.questDialog<=1&&rebuilds.questState<=2,'Walking must not rebuild the quest journal and window: '+JSON.stringify(rebuilds));

 // Przerysowanie w trakcie kroku wygasza przyciski (gra jest zajęta), więc po kroku muszą wrócić.
 let release;const held=new Promise(resolve=>{release=resolve;});
 await page.route('**/world-position/move',async route=>{await held;await route.continue();},{times:1});
 const sent=page.waitForRequest(request=>request.url().endsWith('/world-position/move'));
 await page.keyboard.down('ArrowRight');
 await sent;
 await page.keyboard.up('ArrowRight');
 await page.locator('#questId').dispatchEvent('change');
 assert.equal(await page.locator('#questStart').isDisabled(),true,'The redraw in the middle of a step sees a busy game');
 release();
 await page.locator('#questStart:enabled').waitFor({state:'attached'});

 // Okno NPC otwarte przy Opiekunie nadal zamyka się po wyjściu z zasięgu.
 const hold=async(key,done)=>{await page.keyboard.down(key);try{for(let i=0;i<200&&!await done();i++)await sleep(50);}finally{await page.keyboard.up(key);}await sleep(600);};
 const talk=page.locator('#worldInteraction'),window_=page.locator('#worldSide #questPanel');
 await hold('ArrowRight',async()=>await talk.isVisible()&&/porozmawiać|rozmaw|misj|quest/i.test(await talk.textContent()));
 await page.keyboard.press('e');
 await window_.waitFor({state:'visible'});
 await hold('ArrowLeft',async()=>!await window_.isVisible());
 assert.equal(await window_.count(),0,'The talk window must close after walking away');
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [L33] Opłacenie magazynu to jedno pełne odświeżenie gry. Bulmy nie ma na mapie testowej, więc dokładamy
// ją do odpowiedzi o mapie i udajemy jej dwa adresy; odświeżenie po opłacie idzie do prawdziwego serwera.
export async function checkWarehouseUnlock(browser,base,pool){
 const {page,errors}=await enterGame(browser,base,pool,'warehouse_refresh_check','Warehouse Refresh',async({page,get,characterId})=>{
  const root='characters/'+characterId,{position}=await get(root+'/world-position');
  await page.route('**/world-map',async route=>{
   const response=await route.fetch(),body=await response.json();
   body.map.markers.push({kind:'npc',keeperId:'test-bulma',label:'Bulma',x:position.x,y:position.y,art:''});
   await route.fulfill({response,json:body});
  });
 });
 const view=paid=>({gold:'100000000',keeper:{id:'test-bulma',name:'Bulma',greeting:'Cześć!'},
  warehouse:{paid,price:1000000,text:'Magazyn',items:[],pages:6,openPages:4},capsule:{level:null,slots:60,buyPrice:1,text:'Kapsuła',ingredient:{name:'Kapsuła',owned:'0',image:''}}});
 await page.route('**/storage/test-bulma**',route=>route.fulfill({json:view(route.request().method()==='POST')}));
 await page.getByRole('button',{name:'Świat',exact:true}).click();
 await page.locator('#worldPrompt').filter({hasText:'Bulma'}).waitFor();
 await page.keyboard.press('e');
 const bulma=page.locator('#worldSide .trader-panel');
 await bulma.getByRole('button',{name:'Otwórz magazyn',exact:true}).click();
 await sleep(1000);
 const reads=[];
 page.on('request',request=>{if(request.method()==='GET'&&request.url().includes('/api/'))reads.push(new URL(request.url()).pathname.replace(/[0-9a-f-]{36}/,':id'));});
 await bulma.getByRole('button',{name:/^Zapłać/}).click();
 await page.getByRole('group',{name:'Magazyn'}).waitFor();
 await sleep(2000);
 const inventory=reads.filter(path=>path.endsWith('/inventory')).length;
 console.log('WAREHOUSE_UNLOCK '+JSON.stringify({reads:reads.length,inventory}));
 assert.equal(inventory,1,'Paying for the warehouse must refresh the game once: '+reads.join(' '));
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [L39] Gdy licznik dojdzie do zera, karta czeka na odpowiedź zamiast pytać co sekundę,
// a po błędzie próbuje znowu po przerwie.
export async function checkDragonBallTimer(browser,base,pool){
 const state={dormantSeconds:1,cooldownSeconds:0,history:[],balls:[],canWish:false,wishes:[],mini:{quantity:0,sets:0,wishes:[]}};
 let mode='ok',reads=0;
 const {page,errors}=await enterGame(browser,base,pool,'dragon_timer_check','Dragon Timer',({page})=>page.route('**/dragon-balls',async route=>{
  reads++;
  if(mode==='slow')await sleep(2500);
  await (mode==='error'?route.fulfill({status:500,json:{error:'test'}}):route.fulfill({json:{...state,dormantSeconds:mode==='slow'?0:1}}));
 }));
 const dormant=page.locator('[data-dragon-clock="dormant"]'),asked=async ms=>{const before=reads;await sleep(ms);return reads-before;};
 await page.getByRole('button',{name:'Wzmocnienia',exact:true}).click();
 await page.locator('#dbiNavFlyout').getByRole('button',{name:'Smocze kule',exact:true}).click();
 await dormant.waitFor();

 mode='slow';
 // Odpowiedź po 2,5 s musi dojść: uśpienie się skończyło, więc licznik znika.
 const slowStart=reads;
 await dormant.waitFor({state:'detached',timeout:8000});
 const slow=reads-slowStart;

 mode='ok';
 await page.getByRole('button',{name:'Postać',exact:true}).click();
 await page.locator('#dbiNavFlyout').getByRole('button',{name:'Pulpit',exact:true}).click();
 await page.getByRole('button',{name:'Wzmocnienia',exact:true}).click();
 await page.locator('#dbiNavFlyout').getByRole('button',{name:'Smocze kule',exact:true}).click();
 await dormant.waitFor();
 mode='error';
 await page.getByText('Nie udało się wczytać Smoczych Kul.').waitFor();
 const failing=await asked(4000),retried=await asked(5000);
 // Po udanej próbie znika komunikat o błędzie.
 mode='ok';
 await page.getByText('Nie udało się wczytać Smoczych Kul.').waitFor({state:'detached',timeout:8000});
 console.log('DRAGON_TIMER '+JSON.stringify({slow,readsIn4sAfterError:failing,readsIn5sLater:retried}));
 assert.equal(slow,1,'One request while the answer is on its way');
 assert.equal(failing,0,'No retry every second after an error');
 assert.equal(retried,1,'One retry after the pause');
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [T-076] Gdy ruszają się tylko inni (tu: World Boss), pętla rAF rysuje mapę co ok. 30 ms, a nie w każdej klatce.
// Klatki podajemy ręcznie co 8 ms, więc wynik nie zależy od szybkości komputera.
export async function checkOthersFrameLimit(browser,base,pool){
 const {page,errors}=await enterGame(browser,base,pool,'frame_limit_check','Frame Limit',async({page,get,characterId})=>{
  const {position}=await get('characters/'+characterId+'/world-position');
  await page.addInitScript(()=>{
   const real=window.requestAnimationFrame.bind(window);
   window.mapDraws=0;window.heldFrames=null;
   window.requestAnimationFrame=callback=>window.heldFrames?window.heldFrames.push(callback):real(callback);
   const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){
    if(this.canvas.id==='worldOverview')window.mapDraws++;
    return clear.apply(this,args);
   };
  });
  await page.route('**/world-presence',async route=>{
   const response=await route.fetch(),body=await response.json();
   body.bosses=[{id:'test-boss',name:'Boss testowy',image:'',path:[[position.x+300,position.y]],since:0,cooldownMs:0}];
   await route.fulfill({response,json:body});
  });
 });
 await page.getByRole('button',{name:'Świat',exact:true}).click();
 await page.locator('#worldOverview').waitFor({state:'visible'});
 await page.waitForResponse(response=>response.url().endsWith('/world-presence'));
 await sleep(500);
 await page.evaluate(()=>{window.heldFrames=[];});
 // Odpytywanie co 50 ms: domyślne szłoby przez podmienione requestAnimationFrame.
 await page.waitForFunction(()=>window.heldFrames.length>0,null,{polling:50});
 const result=await page.evaluate(()=>{
  const start=performance.now(),before=window.mapDraws;
  let frames=0;
  for(;frames<24&&window.heldFrames.length;frames++)for(const callback of window.heldFrames.splice(0))callback(start+frames*8);
  return {frames,draws:window.mapDraws-before};
 });
 console.log('OTHERS_FRAME_LIMIT '+JSON.stringify(result));
 assert.equal(result.frames,24,'The animation loop must keep running while a boss is on the map');
 assert.ok(result.draws>=5&&result.draws<=6,'192 ms of 8 ms frames must draw the map 5-6 times: '+result.draws);
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [L9] Po potwierdzonym kroku klient liczy długość następnego od czasu tego kroku (pace.settled),
// a powtórki przytrzymanego klawisza nie wznawiają ruchu po błędzie (event.repeat).
export async function checkWalkPaceAndRepeat(browser,base,pool){
 let start;
 const {page,errors}=await enterGame(browser,base,pool,'walk_pace_check','Walk Pace',async({page,get,characterId})=>{
  ({position:start}=await get('characters/'+characterId+'/world-position'));
  // Elipsa 11×4 to cień postaci; własną rysujemy na końcu, więc zostaje jej narysowane x.
  await page.addInitScript(()=>{
   const ellipse=CanvasRenderingContext2D.prototype.ellipse;
   CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
    if(this.canvas.id==='worldOverview'&&rx===11&&ry===4)window.heroX=x;
    return ellipse.call(this,x,y,rx,ry,...args);
   };
  });
 });
 await page.getByRole('button',{name:'Świat',exact:true}).click();
 await page.locator('#worldOverview').waitFor({state:'visible'});
 await page.locator('#movementPad button[data-direction="left"]:enabled').waitFor({state:'attached'});
 await sleep(1500);

 // Serwer potwierdza pierwszy krok (tap 150 ms = 21,75 px) po 260 ms; drugi czeka, aż odczytamy przewidywanie.
 const movePath='**/world-position/move',confirmed=start.x-21.75;
 let moves=0,secondSent,release;
 const second=new Promise(resolve=>{secondSent=resolve;}),held=new Promise(resolve=>{release=resolve;});
 await page.route(movePath,async route=>{
  if(++moves===1)await sleep(260);else{secondSent();await held;}
  await route.fulfill({json:{position:{...start,x:confirmed}}});
 });
 await page.keyboard.down('ArrowLeft');
 await second;
 await sleep(600);
 const predicted=confirmed-await page.evaluate(()=>window.heroX);
 await page.keyboard.up('ArrowLeft');
 release();
 await sleep(800);
 await page.unroute(movePath);
 console.log('WALK_PACE '+JSON.stringify({predictedSecondStep:predicted}));
 // Bez pace.settled każdy krok liczy się jak pierwszy (21,75 px); z nim od ok. 260 ms, czyli co najmniej 37 px.
 assert.ok(predicted>30,'The second step must be predicted from the confirmed one: '+predicted);

 let refused=0;
 await page.route(movePath,route=>{refused++;return route.fulfill({status:409,json:{error:'world_movement_busy'}});});
 await page.keyboard.down('ArrowLeft');
 await page.locator('#status').filter({hasText:'Ruch: world_movement_busy'}).waitFor({state:'attached'});
 await sleep(800);
 // Drugie down bez up to w przeglądarce powtórka (event.repeat) wciąż trzymanego klawisza.
 await page.keyboard.down('ArrowLeft');
 await sleep(800);
 assert.equal(refused,1,'A repeated keydown must not resume walking after an error');
 // Dopiero nowe naciśnięcie rusza.
 await page.keyboard.up('ArrowLeft');
 await page.keyboard.down('ArrowLeft');
 await sleep(800);
 await page.keyboard.up('ArrowLeft');
 assert.equal(refused,2,'A new press must try to walk again');
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [L32] Ruch w kapsule nie odświeża całej gry: przeniesienie między kapsułą a plecakiem pobiera plecak
// i katalog misji po razie, a przestawienie w kapsule nie pobiera nic. Widok po ruchu jest aktualny.
export async function checkCapsuleMove(browser,base,pool){
 const {page,errors}=await enterGame(browser,base,pool,'capsule_move_check','Capsule Move',async({characterId})=>{
  await pool.query('INSERT INTO character_storage(character_id,capsule_level) VALUES($1,0)',[characterId]);
  await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'kapsula-cc','common',1,0),($1,'white-ring','common',1,1)",[characterId]);
 });
 await page.getByRole('button',{name:'Postać',exact:true}).click();
 await page.getByRole('button',{name:'Ekwipunek',exact:true}).click();
 const bag=page.locator('#items'),box=page.locator('.capsule-window'),capsuleCells=box.locator('.inv-grid .has-item');
 const id=async definition=>(await pool.query("SELECT i.id FROM inventory_items i JOIN characters c ON c.id=i.character_id WHERE c.name='Capsule Move' AND i.definition_id=$1",[definition])).rows[0].id;
 const ring=await id('white-ring');
 await bag.locator('[data-item="'+await id('kapsula-cc')+'"]').dblclick();
 await box.waitFor();
 await sleep(1000);
 const count=async(name,act,done)=>{
  const reads=[],record=request=>{const path=new URL(request.url()).pathname;if(request.method()==='GET'&&path.startsWith('/api/'))reads.push(path.replace(/[0-9a-f-]{36}/,':id'));};
  page.on('request',record);
  await act();await done();await sleep(1500);
  page.off('request',record);
  const ends=suffix=>reads.filter(path=>path.endsWith(suffix)).length;
  const result={reads:reads.length,inventory:ends('/inventory'),catalog:ends('/quests/catalog'),profile:ends('/characters/:id')};
  console.log('CAPSULE_MOVE '+name+' '+JSON.stringify(result));
  return result;
 };
 const inBag=bag.locator('[data-item="'+ring+'"]');
 const deposit=await count('bag->capsule',()=>inBag.dblclick(),async()=>{await capsuleCells.first().waitFor();await inBag.waitFor({state:'detached'});});
 const moved=box.locator('.inv-grid [data-cell="7"]');
 const inside=await count('capsule->capsule',()=>capsuleCells.first().dragTo(moved),()=>moved.waitFor({state:'detached'}));
 const withdraw=await count('capsule->bag',()=>capsuleCells.first().dblclick(),async()=>{await inBag.waitFor();assert.equal(await capsuleCells.count(),0);});
 for(const move of [deposit,withdraw])assert.deepEqual([move.inventory,move.catalog,move.profile],[1,1,0],'A move between bag and capsule reads the bag and the quests only');
 assert.deepEqual([inside.inventory,inside.profile],[0,0],'Rearranging the capsule reads nothing of the game');
 const {rows}=await pool.query('SELECT count(*)::int AS stored FROM stored_items WHERE id=$1',[ring]);
 assert.equal(rows[0].stored,0);
 assert.deepEqual(errors,[]);
 await page.context().close();
}

// [L29] Udane podniesienie jakości świeci kolorem uzyskanej jakości; klasę koloru smith.mjs składa dopiero
// z wyniku próby, więc czyszczenie arkusza łatwo ją gubi. Los zastępujemy odpowiedzią o udanej próbie.
export async function checkQualityGlow(browser,base,pool){
 let itemId,quality='common';
 const {page,errors}=await enterGame(browser,base,pool,'quality_glow_check','Quality Glow',async({page,characterId})=>{
  ({rows:[{id:itemId}]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'white-ring','common',1,0) RETURNING id",[characterId]));
  await page.route('**/characters/*/quality',route=>route.fulfill({json:route.request().method()==='POST'
   ?{success:true,qualityId:quality}
   :{gold:'0',smithRank:1,items:[{id:itemId,name:'Pierścień',qualityId:'common',level:0,quoteKey:'q',materials:[],quote:{qualityId:'uncommon',gold:'0',chance:'100'}}]}}));
 });
 await page.getByRole('button',{name:'Wzmocnienia',exact:true}).click();
 await page.locator('#dbiNavFlyout').getByRole('button',{name:'Kowalstwo',exact:true}).click();
 const forge=page.frameLocator('iframe[src*="/smith"]');
 await forge.locator('[data-forge-tab="quality"]').click();
 await forge.locator('.dbi-forge-inventory [data-item="'+itemId+'"]').dblclick();
 const colours={common:'159, 173, 183',uncommon:'230, 223, 208',rare:'88, 186, 255',epic:'255, 85, 85',legendary:'255, 205, 102'};
 for(const [id,rgb] of Object.entries(colours)){
  quality=id;
  await forge.locator('#forgeAction:enabled').click();
  const aura=forge.locator('.dbi-forge-result-tier-'+Object.keys(colours).indexOf(id)+' .dbi-forge-quality-aura');
  await aura.waitFor({state:'attached'});
  // Jeden odczyt ze stałego węzła: po próbie kapsuła rysuje się jeszcze raz.
  const [glow,flash]=await forge.locator('#forgeView').evaluate(host=>[getComputedStyle(host.querySelector('.dbi-forge-quality-aura')).boxShadow,
   getComputedStyle(host.querySelector('.dbi-forge-stage'),'::after').backgroundImage]);
  assert.ok(glow.includes('rgba('+rgb+', 0.63)'),'Aura of a successful '+id+' upgrade: '+glow);
  assert.ok(flash.includes('rgba('+rgb),'Flash of a successful '+id+' upgrade: '+flash);
 }
 assert.deepEqual(errors,[]);
 await page.context().close();
}
