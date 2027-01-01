import test from 'node:test';import assert from 'node:assert/strict';
import {spawn,execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {promisify} from 'node:util';
import {setTimeout as sleep} from 'node:timers/promises';
import {createServer} from 'node:net';
import {once} from 'node:events';
import pg from 'pg';
import {PNG} from 'pngjs';
import {AuthService} from '../src/auth/service.mjs';
import {WorldEditorRepository} from '../src/battle/world-editor-repository.mjs';
import {WorldEditorPublication} from '../src/battle/world-editor-publication.mjs';
import {createWorldRuntime} from '../src/battle/world-runtime.mjs';
import {onlineWorldReady} from '../src/online-runtime.mjs';
import {isolatedPage} from './browser-page.mjs';
import {checkRebirthTree} from './rebirth-tree-browser.mjs';
import {checkWishDrag} from './wish-drag-browser.mjs';
import {checkWalkRedraw,checkWarehouseUnlock,checkDragonBallTimer,checkOthersFrameLimit,checkWalkPaceAndRepeat,checkCapsuleMove,checkQualityGlow} from './ui-refresh-browser.mjs';
import {checkKaioRetry,checkRequirementSwitch} from './kaio-browser.mjs';
// Nieodwracalne czynności potwierdza drugie kliknięcie w ten sam element, bez okienek przeglądarki.
async function confirmTwice(locator){
 let element=await locator.elementHandle();
 // Lista (np. areny) odświeża się sama i może wymienić przycisk w trakcie kliknięcia: wtedy bierzemy go od nowa.
 await element.click({timeout:3000}).catch(async()=>{element=await locator.elementHandle();await element.click();});
 assert.equal(await locator.page().locator('#confirmNotice').count(),1);
 await locator.page().waitForTimeout(800);
 // Lista (np. areny) mogła się w międzyczasie przerysować; liczy się nowy przycisk.
 await element.click({timeout:2000}).catch(()=>locator.click());
}
// Zegar areny zmienia tylko przycisk z cooldownem: wiersze i przyciski zostają te same, więc klik nie ginie.
async function checkArenaCountdown(page,opponent){
 const view={self:{rank:1,fame:'500'},refreshes:5,refreshLimit:5,fights:0,fightLimit:10,
  opponents:[{...opponent,cooldown_seconds:3},{...opponent,id:randomUUID(),name:'Rywal gotowy'}]};
 await page.route('**/arena',route=>route.fulfill({json:view}));
 await page.locator('#arenaReload').click();
 await page.locator('#arenaOpponents').getByText('Rywal gotowy',{exact:false}).waitFor();
 const buttons=page.locator('#arenaOpponents .dbi-arena-fight');
 const [waiting,ready]=[await buttons.nth(0).elementHandle(),await buttons.nth(1).elementHandle()];
 assert.equal(await waiting.isDisabled(),true);
 const first=await waiting.textContent();
 await page.waitForFunction(([button,text])=>button.textContent!==text,[waiting,first]);
 await page.waitForFunction(button=>!button.disabled&&button.textContent==='Walcz',waiting,{timeout:8000});
 assert.equal(await waiting.evaluate(button=>button.isConnected),true,'countdown must not replace the button');
 assert.equal(await ready.evaluate(button=>button.isConnected),true,'ready row must not be rebuilt');
 // Limit losowań trzyma się także po tym, jak wspólny render() włączy wszystkie przyciski.
 await page.locator('#arenaDraw').evaluate(button=>{button.disabled=false;});
 await page.waitForFunction(()=>document.getElementById('arenaDraw').disabled);
 await page.unroute('**/arena');
}
// Rozstrzygnięty turniej udajemy na poziomie odpowiedzi HTTP: liczy się to, co strona robi ze spóźnioną i nieudaną odpowiedzią.
async function checkTournamentLateResponses(page){
 const a={id:'00000000-0000-4000-8000-000000000001',name:'Pierwszy',level:1},b={id:'00000000-0000-4000-8000-000000000002',name:'Drugi',level:1};
 const vitals={player:{hp:100,ki:100},enemy:{hp:0,ki:100}};
 const match={a,b,winnerId:a.id,draw:false,start:{player:{hp:100,ki:100},enemy:{hp:100,ki:100}},log:[{round:1,side:'player',events:[{kind:'hit',damage:100}],vitals}]};
 const gate=()=>{let release;const held=new Promise(resolve=>{release=resolve;});return {held,release};};
 const result={start:[a,b],winner:a,rounds:[[{a,b,winnerId:a.id,draw:false}]]};
 const drawn=(label,id)=>({category:label,id,day:'2000-01-01',result:{...result,winner:{...a,name:'Mistrz '+label}},avatars:{},reward:null});
 let matchGate=gate(),bracketGate=null,failing='21-50',midnight=false;
 const answer=async route=>{
  const query=new URL(route.request().url()).searchParams;
  if(route.request().url().includes('/results/'))return route.fulfill({json:{id:'past',day:'1999-12-31',category:'1-20',result:{...result,rounds:[[{...match}]]},avatars:{},reward:null}});
  if(query.has('tournament')){await matchGate.held;return route.fulfill({json:{match}});}
  const label=query.get('category');
  if(label===failing)return route.fulfill({status:500,json:{error:'internal_error'}});
  if(label){
   if(midnight)return route.fulfill({json:{category:label,id:null,result:null}});
   if(label==='1-20')await bracketGate?.held;
   return route.fulfill({json:drawn(label,label==='1-20'?'first':'second')});
  }
  const response=await route.fetch(),data=await response.json();
  data.history=[{id:'past',day:'1999-12-31',category:'1-20',winner:a}];
  if(!midnight)for(const [name,id] of [['1-20','first'],['21-50','second']])Object.assign(data.categories.find(c=>c.category===name),{id,finished:true,winner:a});
  return route.fulfill({response,json:data});
 };
 await page.route(/\/tournament(\?|\/results\/|$)/,answer);
 const category=page.locator('#tournamentCategory'),bracket=page.locator('#tournamentBracket'),status=page.locator('#tournamentStatus');
 const round=bracket.getByText('1/16 finału',{exact:true}),watch=bracket.getByRole('button',{name:'Zobacz walkę',exact:true});
 const failed=status.getByText('Błąd: internal_error',{exact:true});
 // Puszcza wstrzymaną odpowiedź i daje stronie czas, żeby zdążyła na nią (źle) zareagować.
 async function deliver({release},part){
  const answered=page.waitForResponse(response=>response.url().includes(part));
  release();await (await answered).finished();await sleep(300);
 }
 async function startWatching(){
  matchGate=gate();
  if(!await watch.isVisible())await round.click();
  const requested=page.waitForRequest(request=>request.url().includes('tournament=first'));
  await watch.click();await requested;
 }
 const noLateLog=async message=>assert.equal(await page.locator('#storyBattleDialog').isVisible(),false,message);
 await category.selectOption('1-20');
 await page.locator('#tournamentReload').click();
 await startWatching();
 await category.selectOption('21-50');
 await failed.waitFor();
 assert.equal(await bracket.textContent(),'','Loading placeholder stays next to the error');
 await deliver(matchGate,'tournament=first');
 await noLateLog('Late match log opened after category change');
 // Udane pobranie zdejmuje błąd po nieudanym.
 await category.selectOption('1-20');
 await bracket.getByText('Mistrz 1-20',{exact:true}).waitFor();
 // Zapamiętana drabinka pokazuje się od razu, więc na zdjęcie błędu trzeba poczekać do odpowiedzi.
 await failed.waitFor({state:'hidden'});
 assert.equal(await status.textContent(),'','Stale error stays after a successful fetch');
 // Otwarcie historii porzuca log, na który gracz jeszcze czeka.
 await startWatching();
 await page.locator('#tournamentHistory button').click();
 await bracket.getByText('Turniej z 1999-12-31 · 1-20 LVL',{exact:true}).waitFor();
 await deliver(matchGate,'tournament=first');
 await noLateLog('Late match log opened over the history bracket');
 // Spóźniona drabinka poprzedniej kategorii nie zastępuje bieżącej.
 failing='';bracketGate=gate();
 await bracket.getByRole('button',{name:'← Dzisiejsza drabinka',exact:true}).click();
 await category.selectOption('21-50');
 await bracket.getByText('Mistrz 21-50',{exact:true}).waitFor();
 await category.selectOption('1-20');
 await category.selectOption('21-50');
 await bracket.getByText('Mistrz 21-50',{exact:true}).waitFor();
 await deliver(bracketGate,'category=1-20');
 assert.equal(await bracket.getByText('Mistrz 21-50',{exact:true}).count(),1,'Late bracket of another category replaced the current one');
 // Po północy lista jest wczorajsza: strona odświeża ją zamiast czekać z „Wczytywaniem”.
 midnight=true;
 await category.selectOption('1-20');
 await bracket.filter({hasText:'Drabinka po zakończeniu zapisów.'}).waitFor({timeout:5000});
 await page.unroute(/\/tournament(\?|\/results\/|$)/);
 await page.locator('#tournamentReload').click();
 await page.locator('.dbi-tournament-table tbody tr').first().waitFor({state:'visible'});
}
// Otwarta karta turnieju odpytuje serwer tylko wtedy, gdy coś może się zmienić. Czas przeglądarki jest sztuczny,
// odpowiedź listy udaje dzień i fazę; liczymy pobrania listy.
async function checkTournamentPolling(browser,base,pool){
 const page=await isolatedPage(browser);
 page.setDefaultTimeout(12000);
 const warsawDay=time=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw'}).format(time);
 // Dziesięć minut przed najbliższą północą w Warszawie (z dokładnością do minuty).
 let start=Math.ceil(Date.now()/60000)*60000;
 while(warsawDay(start+600000)===warsawDay(start))start+=60000;
 const midnight=start+600000;
 let day=warsawDay(start),phase='closed',settled=false,reads=0;
 await page.clock.install({time:start});
 await page.route(/\/tournament(\?|$)/,async route=>{
  const category=new URL(route.request().url()).searchParams.get('category');
  const winner={id:'00000000-0000-4000-8000-000000000001',name:'Pierwszy',level:1};
  if(category)return route.fulfill({json:{category,id:'first',day,result:{start:[winner],winner,rounds:[]},avatars:{},reward:null}});
  reads++;
  const response=await route.fetch(),data=await response.json();
  Object.assign(data,{day,phase,enrollment:null});
  for(const c of data.categories)Object.assign(c,{entrants:[],finished:false,winner:null,id:null,canEnroll:false});
  Object.assign(data.categories[0],{entrants:[winner],id:'first',finished:settled,winner:settled?winner:null});
  return route.fulfill({response,json:data});
 });
 // Krokami, żeby odpowiedzi innych pobrań zdążyły wrócić między tyknięciami.
 const pass=async seconds=>{for(let i=0;i<seconds;i+=10){await page.clock.fastForward(10000);await sleep(150);}await sleep(500);};
 const readsDuring=async seconds=>{const before=reads;await pass(seconds);return reads-before;};
 const setHidden=hidden=>page.evaluate(value=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>value});document.dispatchEvent(new Event('visibilitychange'));},hidden);
 // Konto i sesja prosto z serwisu: logowanie przez stronę zużywałoby limit prób z jednego adresu.
 const auth=new AuthService(pool);
 await auth.register('online_poll_check','private-test-only');
 const token=await auth.login('online_poll_check','private-test-only',{game:true});
 const created=await fetch(base+'/api/v1/characters',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'Poll Check',raceId:'saiyan'})});
 assert.equal(created.status,201);
 await page.addInitScript(session=>sessionStorage.setItem('dboidle_session',session),JSON.stringify({token,activeAt:start}));
 await page.goto(base+'/play');
 await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
 await page.getByRole('button',{name:'Aktywności',exact:true}).click();
 await page.locator('#dbiNavFlyout').getByRole('button',{name:'Turniej',exact:true}).click();
 await page.locator('.dbi-tournament-table tbody tr').first().waitFor({state:'visible'});
 // Po 18:00, ale bez wyniku: karta czeka na rozstrzygnięcie.
 assert.ok(await readsDuring(70)>=1,'An unsettled tournament must keep refreshing');
 settled=true;await pass(70);
 assert.equal(await readsDuring(130),0,'A settled tournament must stop refreshing');
 // Północ: nowy dzień pobiera się sam, a przed zapisami odświeżanie działa dalej.
 day=warsawDay(midnight+60000);phase='before';settled=false;
 await pass(360);
 await page.locator('#tournamentStats').getByText(day,{exact:false}).waitFor();
 assert.ok(await readsDuring(70)>=1,'The new day must keep refreshing');
 await setHidden(true);
 assert.equal(await readsDuring(70),0,'A hidden tab must not refresh');
 let before=reads;await setHidden(false);await sleep(500);
 assert.equal(reads-before,1,'Returning to the tab must refresh at once');
 // Powrót na kartę następnego dnia, po rozstrzygniętym turnieju.
 phase='closed';settled=true;await pass(70);
 await setHidden(true);
 day=warsawDay(midnight+24*3600000+60000);phase='before';settled=false;
 // Przesuwamy sam zegar, bez odpalania tyknięć: pobranie może wywołać tylko powrót na kartę.
 await page.clock.setSystemTime(midnight+24*3600000+60000);
 before=reads;await setHidden(false);await sleep(500);
 assert.equal(reads-before,1,'Returning on a new day must refresh the list');
 await page.context().close();
}
async function checkBrowser(base,snapshot,pool,playerId){
 await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,'starter-red-staff','common',1,53)",[playerId]);
 const {chromium}=await import('playwright');
 const browser=await chromium.launch();
 const errors=[];
 try{
  const failedStartup=await isolatedPage(browser);
  const startupErrors=[];
  failedStartup.on('console',message=>{if(message.text().startsWith('DBOidle startup failed'))startupErrors.push(message.text());});
  try{
   await failedStartup.route('**/player-api.mjs',route=>route.abort());
   await failedStartup.goto(base+'/play');
   await failedStartup.getByText('Nie udało się uruchomić gry. Odśwież stronę, aby spróbować ponownie.',{exact:true}).waitFor();
   assert.equal(await failedStartup.locator('#login').isVisible(),false);
   await failedStartup.unroute('**/player-api.mjs');
   startupErrors.length=0;
   await failedStartup.reload();
   // Ekran logowania jest domyślnie ukryty, więc czekamy na formularz, nie na zniknięcie komunikatu.
   try{await failedStartup.locator('#login').waitFor({state:'visible',timeout:8000});}
   catch(error){throw new Error('Game startup failed after reload: '+startupErrors.join(' / '),{cause:error});}
   assert.equal(await failedStartup.locator('#login').isVisible(),true);
   await failedStartup.getByRole('button',{name:'Rejestracja',exact:true}).click();
   await failedStartup.getByLabel('Login',{exact:true}).fill('online_creator_check');
   await failedStartup.locator('#password').fill('private-test-only');
   await failedStartup.locator('#confirm').fill('private-test-only');
   await failedStartup.locator('#terms').check();
   await failedStartup.getByRole('button',{name:'Utwórz konto',exact:true}).click();
   await failedStartup.getByText('Konto utworzone. Teraz się zaloguj.',{exact:true}).waitFor();
   assert.equal(await failedStartup.locator('#password').inputValue(),'');
   assert.equal(await failedStartup.locator('#roster').isVisible(),false);
   await failedStartup.locator('#password').fill('private-test-only');
   await failedStartup.getByRole('button',{name:'Zaloguj',exact:true}).click();
   await failedStartup.getByRole('button',{name:'Nowa postać',exact:false}).click();
   const newCharacter=failedStartup.getByRole('dialog',{name:'Wybierz rasę wojownika'});
   await newCharacter.getByRole('button',{name:'Wybierz Ziemianin',exact:true}).click();
   await newCharacter.getByLabel('Nazwa postaci').fill('Twórca testowy');
   await newCharacter.getByLabel('Kod dziecka').fill('test-kodu');
   await newCharacter.getByRole('button',{name:'Rozpocznij',exact:true}).click();
   await failedStartup.locator('#cards').getByText('Twórca testowy',{exact:true}).waitFor();
   const {rows:[created]}=await pool.query("SELECT name,race_id,child_code FROM characters WHERE name='Twórca testowy'");
   assert.deepEqual(created,{name:'Twórca testowy',race_id:'ziemianin',child_code:'test-kodu'});

  }finally{await failedStartup.close();}
  const page=await isolatedPage(browser);
  page.setDefaultTimeout(12000);
  await page.addInitScript(()=>{
   const original=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(this.canvas.id==='worldOverview'&&image.src?.endsWith('/engine-art/npc/opiekun-laguny.png')){
     window.lagoonGuardianDraw=args;
     const transform=this.getTransform();
     window.lagoonGuardianClick={x:transform.e*this.canvas.clientWidth/this.canvas.width,y:transform.f*this.canvas.clientHeight/this.canvas.height};
    }
    return original.call(this,image,...args);
   };
  });
  page.on('pageerror',error=>errors.push(error.message));
  // Żadnych okienek przeglądarki (poza ostrzeżeniem przy zamykaniu karty z niezapisaną pracą).
  const noDialogs=dialog=>{if(dialog.type()==='beforeunload')return void dialog.accept();errors.push('dialog: '+dialog.message());void dialog.dismiss();};
  page.on('dialog',noDialogs);
  async function logInPlayer(login='online_player_1'){
   await page.locator('#login').waitFor({state:'visible'});
   await page.locator('#username').fill(login);
   await page.locator('#password').fill('private-test-only');
   const loginResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/v1/auth/login');
   await page.locator('#submitButton').click();
   const response=await loginResponse;
   assert.equal(response.status(),200, 'Player login returned HTTP '+response.status());
  }
  await page.goto(base+'/play');
  assert.ok(await page.locator('link[href="/engine-atlas.css"]').evaluate(link=>Boolean(link.sheet)),'Game styles must load under the document CSP');
  for(const art of ['dojo-controls/nav.webp','dojo-controls/inventory-bag.svg','equipment-stage-v3.webp','mapa/ornament.webp','profile-gold-silhouette.webp','guild/orbital-guild-banner.webp','guild/deposit/deposit-vault.webp','planets/ziemia.webp','forge/forge-laboratory.webp','forge/forge-capsule.webp','forge/quality-hammer.webp','forge/button-craft-premium.svg','forge/button-quality-premium.svg','upgrade/astral-capsule-premium.webp','upgrade/upgrade-laboratory.webp','mapa/jaskinia.webp','moby/kukla-treningowa.webp','moby/przeciwnik-domyslny.webp']){
   const artwork=await page.request.get(base+'/engine-art/ui/'+art);
   assert.equal(artwork.status(),200,art);
   if(art.endsWith('.svg'))assert.equal(artwork.headers()['content-type'],'image/svg+xml');
  }
  assert.deepEqual(errors,[],'Game startup raised a browser error');
  await page.getByRole('button',{name:'Rejestracja',exact:true}).click();
  assert.equal(await page.getByLabel('Zapamiętaj mnie').isVisible(),false);
  await page.getByRole('button',{name:'Utwórz konto',exact:true}).waitFor();
  await page.getByRole('button',{name:'Wróć do logowania',exact:true}).click();
  await page.getByLabel('Zapamiętaj mnie').check();
  // Błąd po złym haśle nie może zostać na ekranie wyboru postaci po udanym logowaniu.
  // Odpowiedź podstawiona, żeby nie zużywać limitu logowań z jednego adresu.
  await page.route('**/api/v1/auth/login',route=>route.fulfill({status:401,json:{error:'invalid_credentials'}}),{times:1});
  await page.locator('#username').fill('online_player_1');
  await page.locator('#password').fill('zle-haslo-testowe');
  await page.locator('#submitButton').click();
  await page.getByText('Nieprawidłowy login lub hasło.',{exact:true}).waitFor();
  await logInPlayer();
  await page.locator('#counter').getByText('Liczba aktywnych postaci 1/5',{exact:true}).waitFor();
  assert.equal(await page.locator('#rosterStatus').textContent(),'');
  await page.getByRole('button',{name:'Nowa postać',exact:false}).click();
  const creator=page.getByRole('dialog',{name:'Wybierz rasę wojownika'});
  await creator.waitFor();
  assert.deepEqual(await creator.locator('.race img').evaluateAll(images=>images.map(img=>new URL(img.src).pathname)),['/engine-art/races/saiyan.webp','/engine-art/races/ziemianin.webp','/engine-art/races/demon-mrozu.webp','/engine-art/races/nameczanin.webp','/engine-art/races/majin.webp']);
  await page.waitForFunction(()=>[...document.querySelectorAll('#creatorRaces img')].every(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await creator.locator('.race button:disabled').count(),3);
  assert.equal(await creator.locator('#creatorName').getAttribute('maxlength'),'20');
  await creator.getByRole('button',{name:'Wybierz Saiyan',exact:true}).click();
  assert.equal(await creator.getByRole('button',{name:'Wybierz Saiyan',exact:true}).getAttribute('aria-pressed'),'true');
  await creator.getByRole('button',{name:'Anuluj',exact:true}).click();
  await creator.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>localStorage.getItem('dboidle_remembered_login')),'online_player_1');
  const enter=page.getByRole('button',{name:'Wejdź do gry',exact:true});
  await page.route('**/world-map',async route=>{
   try{
    assert.equal(await page.locator('#roster').isVisible(),true,'Roster remains visible while game data loads');
    await route.fulfill({status:503,json:{error:'test_unavailable'}});
   }catch(error){
    await route.abort();
    errors.push(error.message);
   }
  },{times:1});
  await enter.click();
  await page.locator('#rosterStatus').getByText('Błąd: test_unavailable',{exact:true}).waitFor();
  await enter.click();
  await page.locator('#game').waitFor({state:'visible'});
  assert.deepEqual(await page.locator('#nav > button:visible').evaluateAll(buttons=>buttons.map(button=>button.getAttribute('aria-label'))),['Świat','Postać','Aktywności','Wzmocnienia','Społeczność','Gildia','Poczta','Baza wiedzy']);
  assert.ok(await page.getByRole('button',{name:'Baza wiedzy',exact:true}).isEnabled());
  await page.getByRole('button',{name:'Aktywności',exact:true}).click();
  assert.deepEqual(await page.locator('#dbiNavFlyout button').allTextContents(),['Turniej','Event','Pole bitwy','Trening','Rozwój Duchowy','Szybka podróż','Łowiectwo','World Bossy','Wieża Mocy']);
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Event',exact:true}).click();
  await page.getByText('Aktualnie nie trwa żadne wydarzenie specjalne',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Wzmocnienia',exact:true}).click();
  assert.deepEqual(await page.locator('#dbiNavFlyout button').allTextContents(),['Techniki','Umiejętności','Smocze kule','Ulepszanie','Kowalstwo']);
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Smocze kule',exact:true}).click();
  await page.getByRole('heading',{name:'Smocze Kule',exact:true}).waitFor();
  assert.match(await page.locator('.dbi-dash-figure').evaluate(el=>getComputedStyle(el).borderImageSource),/planner-frame-clean/);
  await checkRebirthTree(page);
  await checkKaioRetry(page);
  const worldButton=page.getByRole('button',{name:'Świat',exact:true});
  await worldButton.click();
  await page.locator('#worldOverview').waitFor({state:'visible'});
  assert.equal(await worldButton.getAttribute('aria-current'),'page');
  assert.equal(await page.locator('#dbiNavFlyout').isVisible(),false,'Świat opens the current map directly');
  assert.equal(await page.locator('section[data-page="pickups"]').count(),0);
  assert.equal(await page.locator('#worldPickupControls').isVisible(),false);
  await page.waitForFunction(()=>Array.isArray(window.lagoonGuardianDraw));
  assert.deepEqual(await page.evaluate(()=>window.lagoonGuardianDraw),[-23,-31,46,62],'Original guardian artwork is drawn at the original size');
  // Rozmowa działa tylko w zasięgu: podchodzimy w prawo, aż kliknięcie otworzy panel.
  for(let step=0;step<20;step++){
   await page.locator('#worldOverview').click({position:await page.evaluate(()=>window.lagoonGuardianClick)});
   if(await page.locator('#worldSide #questPanel').isVisible())break;
   const approached=page.waitForResponse(response=>response.url().endsWith('/world-position/move')&&response.ok());
   await page.keyboard.down('ArrowRight');
   try{await approached;}finally{await page.keyboard.up('ArrowRight');}
   await sleep(300);
  }
  await page.locator('#worldSide #questPanel').waitFor({state:'visible'});
  // Dziennik pokazuje tylko przyjęte misje, więc przyjmujemy ją u Opiekuna.
  await page.locator('#worldSide #questStart').click();
  await page.locator('#worldSide #questStage').filter({hasText:/^Etap/}).waitFor({state:'attached'});
  await page.locator('#worldSide #questReturn').click();
  await page.locator('#worldRegionOverview').waitFor({state:'visible'});
  assert.match(await page.locator('#worldRegistryTitle').textContent(),/Błękitna Laguna/);
  assert.match(await page.locator('#worldRegistryPlayers').textContent(),/\(Ty\)/);
  assert.equal(await page.locator('#worldEncounterPanel').isVisible(),false,'The mob list belongs at the encounter site');
  assert.equal(await page.locator('#worldPreparation').isVisible(),false);
  // Bez posiadanej przemiany nie ma przycisków pod mapą.
  assert.equal(await page.getByRole('group',{name:'Przemiana postaci'}).count(),0);
  await page.locator('#worldInteraction').waitFor({state:'visible'});
  const movePath='**/world-position/move';
  await page.route(movePath,route=>route.fulfill({status:409,json:{error:'world_movement_too_soon'}}),{times:1});
  const resumed=page.waitForResponse(response=>response.url().endsWith('/world-position/move')&&response.ok());
  await page.keyboard.down('ArrowLeft');
  try{
   const response=await resumed;
   assert.deepEqual(response.request().postDataJSON(),{dx:-1,dy:0});
  }finally{await page.keyboard.up('ArrowLeft');}
  // Inny błąd ruchu (np. blokada w podróży) przerywa trzymanie kierunku i nie ściąga mapy co krok.
  let busyMoves=0,busyMaps=0;
  await page.route(movePath,route=>{busyMoves++;return route.fulfill({status:409,json:{error:'world_movement_busy'}});});
  await page.route('**/world-map',route=>{busyMaps++;return route.continue();});
  await page.keyboard.down('ArrowLeft');
  try{
   await page.waitForFunction(()=>document.querySelector('#status')?.textContent==='Ruch: world_movement_busy');
   await sleep(1200);
   assert.equal(busyMoves,1,'błąd ruchu nie zatrzymał trzymanego kierunku');
   assert.equal(busyMaps,1,'błąd ruchu ściąga mapę więcej niż raz');
  }finally{await page.keyboard.up('ArrowLeft');}
  await page.unroute(movePath);
  await page.unroute('**/world-map');
  const retried=page.waitForResponse(response=>response.url().endsWith('/world-position/move')&&response.ok());
  await page.keyboard.down('ArrowLeft');
  try{await retried;}finally{await page.keyboard.up('ArrowLeft');}

  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Pulpit',exact:true}).click();
  const hp=page.locator('#atlasHp');
  assert.equal(await hp.evaluate(meter=>getComputedStyle(meter).appearance),'none');
  const pixels=PNG.sync.read(await hp.screenshot());
  const center=(Math.floor(pixels.height/2)*pixels.width+Math.floor(pixels.width/2))*4;
  assert.ok(pixels.data[center]>150&&pixels.data[center]>pixels.data[center+1]*1.6,'HP is rendered red');
  assert.equal(await page.locator('#balls .ball').count(),10);
  const wallet=page.locator('.sk-wallet');
  const [walletBox,hudBox]=await Promise.all([wallet.boundingBox(),page.locator('.sketch-hud').boundingBox()]);
  assert.ok(walletBox.x>hudBox.x+hudBox.width/2,'Currencies sit on the right');
  assert.equal(await wallet.locator('.wallet-detail:visible').count(),0,'Full balances stay hidden until opened');
  await wallet.getByRole('button',{name:/Złoto/}).click();
  await wallet.locator('#balance-dbiHeaderGold').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await wallet.locator('#balance-dbiHeaderGold').waitFor({state:'hidden'});
  const activity=page.getByRole('button',{name:'Aktywności',exact:true});
  await activity.click();
  await page.locator('#dbiNavFlyout').waitFor({state:'visible'});
  const [railBox,flyoutBox]=await Promise.all([page.locator('.atlas-rail').boundingBox(),page.locator('#dbiNavFlyout').boundingBox()]);
  assert.ok(flyoutBox.x>=railBox.x+railBox.width,`Desktop submenu overlaps the rail (${flyoutBox.x} < ${railBox.x+railBox.width})`);
  await page.keyboard.press('Escape');
  await page.locator('#dbiNavFlyout').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.getByRole('button',{name:'Ekwipunek',exact:true}).click();
  await page.locator('#equippedItems .eq-slot[data-slot="bron"]').waitFor({state:'visible'});
  assert.equal(await page.locator('#items .inv-cell').count(),59);
  assert.equal(await page.locator('#items .inv-tall').evaluate(cell=>cell.style.gridRow),'9 / span 2');
  assert.equal(await page.locator('#items .inv-tall').evaluate(cell=>cell.style.gridColumn),'6');
  assert.equal(await page.locator('#inventoryActions').evaluate(panel=>panel.open),false);
  assert.match(await page.locator('section[data-page="inventory"] .eq-doll').evaluate(el=>getComputedStyle(el).backgroundImage),/equipment-stage-v3/);
  await page.getByRole('button',{name:'Ekwipunek (PvP)',exact:true}).click();
  assert.equal(await page.locator('#set').inputValue(),'pvp');
  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.getByRole('button',{name:'Statystyki',exact:true}).click();
  await page.locator('#statsBase .dbi-stat-row').first().waitFor({state:'visible'});
  await page.getByRole('button',{name:'Postać',exact:true}).click();
  // Znajomi własnego profilu przychodzą z profilem publicznym; drugie zapytanie o nich liczyło ich od nowa.
  const profileRequests=[],recordProfile=request=>{if(/\/community\/profile\/|\/friends$/.test(request.url()))profileRequests.push(request.url().endsWith('/friends')?'friends':'profile');};
  page.on('request',recordProfile);
  const profileLoaded=page.waitForResponse(response=>response.url().includes('/community/profile/'));
  await page.getByRole('button',{name:'Profil Postaci',exact:true}).click();
  await profileLoaded;
  page.off('request',recordProfile);
  assert.deepEqual([...new Set(profileRequests)],['profile']);
  await page.locator('#profileEquipment .profile-eq-slot').first().waitFor({state:'visible'});
  // Profil przerysowuje się po dociągnięciu danych z serwera, więc pytamy o element z aktualnej strony.
  await page.waitForFunction(()=>/profile-gold-silhouette/.test(getComputedStyle(document.querySelector('.profile-worn .eq-doll')).backgroundImage));
  await page.getByRole('button',{name:'Gildia',exact:true}).click();
  await page.locator('#guildCreate').waitFor({state:'visible'});
  assert.equal(await page.locator('#guildTabs').isVisible(),false);
  assert.match(await page.locator('.dbi-guild-top').evaluate(el=>getComputedStyle(el).backgroundImage),/orbital-guild-banner/);
  // E działa tylko na mapie; dziennik misji otwiera się z menu.
  await page.keyboard.press('e');
  assert.equal(await page.locator('section[data-page="quests"]').isVisible(),false);
  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Misje',exact:true}).click();
  await page.locator('section[data-page="quests"]').waitFor({state:'visible'});
  // Jak w main: dziennik to lista przyjętych misji z postępem, bez panelu szczegółów.
  await page.locator('#questState .dbi-mission-entry [role="progressbar"]').first().waitFor({state:'attached'});
  assert.equal(await page.locator('#questPanelHost').isVisible(),false);
  assert.deepEqual(errors,[],'Game raised a browser error after login');
  await page.getByRole('button',{name:'Aktywności',exact:true}).click();
  await page.getByRole('button',{name:'Szybka podróż',exact:true}).click();
  const travel=page.locator('section[data-page="fast-travel"]');
  await travel.waitFor({state:'visible'});
  await page.locator('#dbiNavFlyout').waitFor({state:'hidden'});
  assert.equal(await travel.getByRole('button',{name:/Rozpocznij podróż/}).isDisabled(),true);
  assert.match(await travel.locator('.dbi-ft-map-panel').evaluate(panel=>getComputedStyle(panel).borderImageSource),/planner-frame-clean/);

  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Aktywności',exact:true}).click();
  const daily=page.locator('section[data-page="daily"]');
  await daily.locator('.dbi-daily-card').first().waitFor({state:'visible'});
  assert.equal(await daily.locator('.dbi-daily-card').count(),3);
  assert.match(await daily.locator('.dbi-daily-card').first().evaluate(panel=>getComputedStyle(panel).borderImageSource),/planner-frame-clean/);
  await page.getByRole('button',{name:'Aktywności',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Pole bitwy',exact:true}).click();
  await page.locator('.dbi-arena-table tbody tr').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.dbi-arena-table th').count(),4);
  const duelOpponent={id:'ab028926-1d3d-4c42-895d-28152c39fae1',name:'Rywal testowy',level:10,rank:2,fame:'500',cost:'0',cooldown_seconds:0};
  await page.route('**/arena',route=>route.fulfill({json:{self:{rank:1,fame:'500'},refreshes:0,refreshLimit:5,fights:0,fightLimit:10,opponents:[duelOpponent]}}));
  await page.route('**/arena/fight',route=>route.fulfill({json:{
   outcome:'win',rounds:2,maxRounds:21,fame:{player:'5',opponent:'-5'},
   start:{player:{hp:300,ki:500},enemy:{hp:200,ki:300}},
   player:{hp:250,ki:480},enemy:{hp:0,ki:300},
   log:[
    {round:1,side:'enemy',events:[{kind:'hit',damage:50}],vitals:{player:{hp:250,ki:500},enemy:{hp:200,ki:300}}},
    {round:2,side:'player',events:[{kind:'technique',damage:200}],vitals:{player:{hp:250,ki:480},enemy:{hp:0,ki:300}}}
   ]
  }}),{times:1});
  await page.locator('#arenaReload').click();
  await page.locator('#arenaOpponents').getByText('Rywal testowy',{exact:false}).waitFor();
  await page.locator('#arenaOpponents').getByRole('button',{name:'Walcz',exact:true}).click();
  const match=page.getByRole('dialog',{name:'Walka PvP'});
  await match.waitFor({state:'visible'});
  assert.equal(await match.locator('.story-fighter').count(),2);
  await match.getByRole('button',{name:'Zamknij',exact:true}).waitFor({state:'visible'});
  assert.equal(await match.locator('.story-line').count(),2);
  assert.match(await match.locator('#storyPlayer').textContent(),/250\/300/);
  assert.match(await match.locator('#storyFame').textContent(),/5 sławy/);
  await match.getByRole('button',{name:'Zamknij',exact:true}).click();
  await page.unroute('**/arena');
  await checkArenaCountdown(page,duelOpponent);
  await page.getByRole('button',{name:'Aktywności',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Turniej',exact:true}).click();
  await page.locator('.dbi-tournament-table tbody tr').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.dbi-tournament-table tbody tr').count(),12); // kategorie z migracji 141
  await checkTournamentLateResponses(page);

  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Walka',exact:true}).click();
  await page.locator('#layoutRounds button').first().waitFor({state:'visible'});
  assert.equal(await page.locator('#layoutRounds button').count(),21);
  let layoutReads=0;const countLayoutRead=request=>{if(request.url().includes('/combat-layout/'))layoutReads++;};
  page.on('request',countLayoutRead);await sleep(1500);page.off('request',countLayoutRead);
  assert.ok(layoutReads<=1,'Combat layout must not be refetched in a loop, got '+layoutReads);
  await pool.query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'bron',1) ON CONFLICT DO NOTHING",[playerId]);
  const pvpLayout=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/combat-layout/pvp')&&response.ok());
  await page.locator('.dbi-combat-tabs').getByRole('button',{name:'PvP',exact:true}).click();
  await pvpLayout;
  await page.locator('#layoutRounds button').first().waitFor({state:'visible'});
  await page.locator('[data-layout-mode="pvp"][aria-pressed="true"]').waitFor();
  await page.locator('#combatSkillSources').getByRole('button',{name:'Mistrz obrony',exact:true}).click();
  const savedLayout=page.waitForResponse(response=>response.request().method()==='POST'&&new URL(response.url()).pathname.endsWith('/combat-layout/pvp')&&response.ok());
  await page.locator('#layoutRounds button').first().click();
  const storedMoves=await (await savedLayout).json();
  assert.equal(storedMoves.moves[0],'skill:bron');
  await page.locator('#layoutRounds').getByRole('button',{name:'Ruch 1: Mistrz obrony',exact:true}).waitFor();
  await page.locator('#combatSkillSources').getByRole('button',{name:'Mistrz obrony',exact:true}).click();
  assert.equal(await page.locator('#layoutRounds button').nth(1).getAttribute('aria-disabled'),'true');
  assert.equal(await page.locator('#layoutRounds button').nth(2).getAttribute('aria-disabled'),'false');
  await page.getByRole('button',{name:'Społeczność',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Ranking',exact:true}).click();
  await page.locator('.dbi-ranking-table tbody tr').first().waitFor({state:'visible'});
  await page.getByRole('button',{name:'Społeczność',exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Handel',exact:true}).click();
  await page.locator('.market-tabs').getByRole('button',{name:'Wystaw przedmiot',exact:true}).click();
  await page.locator('#marketListForm').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Wybierz przedmiot',exact:true}).click();
  await page.locator('#marketInventory').waitFor({state:'visible'});
  assert.equal(await page.locator('#marketBagGrid').evaluate(grid=>grid.childElementCount),59);
  assert.equal(await page.locator('#marketBagGrid .inv-tall').count(),1);
  await page.locator('#marketPickerCancel').click();
  await page.locator('#marketInventory').waitFor({state:'hidden'});
  await page.locator('.market-tabs').getByRole('button',{name:'Moje oferty i historia',exact:true}).click();
  await page.locator('#marketHistory').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Poczta',exact:true}).click();
  await page.locator('#mailTitle').waitFor({state:'visible'});

  await page.getByRole('button',{name:'Wzmocnienia',exact:true}).click();
  const forgeInventory=page.waitForResponse(response=>response.request().method()==='GET'&&new URL(response.url()).pathname.endsWith('/inventory'));
  await page.locator('#dbiNavFlyout').getByRole('button',{name:'Kowalstwo',exact:true}).click();
  assert.equal((await forgeInventory).status(),200,'The embedded forge reads the actual player inventory');
  const forge=page.frameLocator('iframe[src*="/smith"]');
  await forge.locator('.dbi-forge-header h2').getByText('Kowalstwo',{exact:true}).waitFor();
  assert.match(await forge.locator('.dbi-forge-capsule').evaluate(panel=>getComputedStyle(panel).backgroundImage),/forge-capsule/);
  assert.match(await forge.locator('.dbi-forge-v2').evaluate(panel=>getComputedStyle(panel).backgroundImage),/forge-laboratory/);
  assert.equal(await forge.locator('.dbi-forge-inventory h3').textContent(),'▣ Ekwipunek');
  assert.equal(await forge.locator('.dbi-forge-inventory .inv-grid .inv-cell').count(),59);
  assert.equal(await forge.locator('.dbi-forge-inventory .inv-grid .inv-tall').count(),1);

  await page.getByRole('button',{name:'Postać',exact:true}).click();
  await page.getByRole('button',{name:'Ekwipunek',exact:true}).click();
  // Broń PvM zakłada się do zestawu PvM; test wcześniej przełączył widok na PvP.
  await page.getByRole('button',{name:'Wyposażenie (PvM)',exact:true}).click();
  await page.locator('#items .inv-tall').click();
  const weapon=page.locator('#equippedItems [data-slot="bron"].occupied');
  await weapon.waitFor({state:'visible'});
  assert.match(await page.locator('#eqSelection').textContent(),/Założono/);
  await weapon.click();
  await page.locator('#items .inv-tall').waitFor({state:'visible'});
  assert.match(await page.locator('#eqSelection').textContent(),/Zdjęto/);

  const tent=snapshot.maps.find(m=>m.id==='laguna').mobs;
  await pool.query("UPDATE character_world_location SET map_id='laguna',position_x=$2,position_y=$3 WHERE character_id=$1",[playerId,tent.x,tent.y]);
  await page.getByRole('button',{name:'Zmień postać',exact:true}).click();
  await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
  await page.getByRole('button',{name:'Świat',exact:true}).click();
  await page.locator('#worldEncounterHeading').getByText('Namiot treningowy',{exact:true}).waitFor();
  const tentCards=page.locator('#encounterCards [data-mob-slot]');
  assert.equal(await tentCards.count(),15);
  for(const slot of [0,1,2,3])await tentCards.nth(slot).click();
  assert.equal(await page.locator('#encounterCards [aria-pressed="true"]').count(),3);
  assert.equal(await page.locator('#worldEncounterCount').textContent(),'Wybrano: 3 / 3');
  assert.equal(await page.locator('#battleStart').isEnabled(),true);
  await page.locator('#battleStart').click();
  const preparation=page.getByRole('dialog',{name:/Przygotowanie do walki/});
  await preparation.waitFor({state:'visible'});
  assert.equal(await preparation.getByRole('slider',{name:'Próg HP w procentach'}).inputValue(),'50');
  const red=preparation.getByRole('button',{name:'Czerwona Fasolka Zen'});
  assert.equal(await red.getAttribute('aria-pressed'),'true');
  await red.click();
  assert.equal(await red.getAttribute('aria-pressed'),'false');
  await preparation.getByRole('button',{name:'Anuluj'}).click();
  await preparation.waitFor({state:'hidden'});
  await page.locator('#battleStart').click();
  await preparation.waitFor({state:'visible'});
  assert.equal(await red.getAttribute('aria-pressed'),'true','Cancel preserves saved preferences');
  // Delay actual settlement to simulate a slow server without changing combat rules.
  let releaseSettlement,signalSettlement;
  const settlementStarted=new Promise(resolve=>{signalSettlement=resolve;});
  const settlementGate=new Promise(resolve=>{releaseSettlement=resolve;});
  const settlePath='**/world-battle/settle';
  await page.route(settlePath,async route=>{signalSettlement();await settlementGate;await route.continue();},{times:1});
  try{
   await page.locator('#worldPrepStart').click();
   await page.locator('#engineBattlePanel').waitFor({state:'visible'});
   await page.locator('#battleStop').waitFor({state:'visible'});
   await page.evaluate(()=>{window.regressionHudNode=document.querySelector('#balls span');window.regressionHeroNode=document.querySelector('#battleHero progress');});
   await Promise.race([settlementStarted,sleep(10000).then(()=>{throw Error('Automatic world settlement did not start');})]);
   assert.equal(await page.locator('#battleStop').isEnabled(),true,'Automatic combat settlement must never disable Stop');
   assert.equal(await page.evaluate(()=>window.regressionHudNode===document.querySelector('#balls span')&&window.regressionHeroNode===document.querySelector('#battleHero progress')),true,'Polling must retain HUD and battle meter nodes');
   const stopResponse=page.waitForResponse(response=>response.url().endsWith('/world-battle/stop')&&response.ok());
   await page.locator('#battleStop').click();
   releaseSettlement();
   const stopped=await (await stopResponse).json();
   assert.equal(stopped.battle.status,'finished','A stop requested during polling must reach the server');
   await page.locator('#battleStop').waitFor({state:'hidden'});
   if(await page.locator('#battleClaim').isVisible()){await page.locator('#battleClaim').click();await page.locator('#battleClaim').waitFor({state:'hidden'});}
   if(await page.locator('#battleHide').isVisible())await page.locator('#battleHide').click();
  }finally{releaseSettlement();await page.unroute(settlePath);}

  const tower=snapshot.maps.find(m=>m.id==='mountainLake').dungeon;
  await pool.query('UPDATE characters SET level=50 WHERE id=$1',[playerId]);
  await pool.query("UPDATE character_world_location SET map_id='mountainLake',position_x=$2,position_y=$3 WHERE character_id=$1",[playerId,tower.x,tower.y]);
  await page.getByRole('button',{name:'Zmień postać',exact:true}).click();
  await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
  await page.getByRole('button',{name:'Świat',exact:true}).click();
  await page.locator('.world-frame #worldOverview').waitFor({state:'visible'});
  const [mapBox,sideBox]=await Promise.all([page.locator('.world-shell').boundingBox(),page.locator('.world-side').boundingBox()]);
  assert.ok(sideBox.x>=mapBox.x+mapBox.width,'World interaction panel belongs beside the map');
  assert.equal(await page.locator('.world-diagnostics').getAttribute('open'),null);
  assert.equal(await page.locator('#worldRegionOverview').isVisible(),false);
  assert.equal(await page.locator('#battleStart').isDisabled(),true,'First select an encounter');
  await page.locator('#worldPrompt').getByText('Dungeon · E — wybór wejścia',{exact:true}).waitFor();
  await page.keyboard.press('e');
  assert.equal(await page.locator('#worldBossSide [data-dungeon-enter]:focus').count(),1,'E focuses the dungeon entry');
  await page.locator('#worldBossSide [data-dungeon-enter]').click();
  assert.equal(await page.locator('#encounter').inputValue(),'mountainlake:dungeon-manual');
  await page.locator('#manualTowerScene').waitFor({state:'visible'});
  assert.equal(await page.locator('#engineBattlePanel').evaluate(dialog=>dialog.open),true);
  await page.locator('#battleHide').click();
  assert.equal(await page.locator('#engineBattlePanel').isVisible(),false);
  await page.locator('#worldBattleSide').getByRole('button',{name:'Otwórz okno walki'}).click();
  await page.locator('#manualTowerScene').waitFor({state:'visible'});
  const moving=page.waitForResponse(async response=>response.url().endsWith('/world-battle/dungeon-step')&&response.ok()&&(await response.json()).battle.manualTower.position>0);
  // [52a] Walka rusza po wyborze technik.
  await page.locator('#manualTowerStart').click();
  await page.keyboard.down('w');
  try{await moving;}finally{await page.keyboard.up('w');}
  // [T-056] Przy wolnym łączu paczka ma 16 ticków, a gdy stan z serwera pokazuje zamach bossa, 10. Zamach dopisujemy do odpowiedzi.
  const stepPath='**/world-battle/dungeon-step',batches=[];let windup=false;
  await page.route(stepPath,async route=>{
   const response=await route.fetch(),body=await response.json(),marked=windup;
   batches.push({ticks:route.request().postDataJSON().inputs.length,marked});
   if(marked)body.battle.manualTower.foes.find(foe=>foe.boss).windupMs=500;
   await sleep(500);await route.fulfill({response,json:body});
  });
  const until=async done=>{for(let i=0;i<150&&!done();i++)await sleep(100);assert.ok(done(),'paczki: '+JSON.stringify(batches));};
  await until(()=>batches.some(b=>b.ticks===16));
  windup=true;
  // Pierwsza oznaczona paczka poszła jeszcze po odpowiedzi bez zamachu; kolejne są już skrócone.
  await until(()=>batches.filter(b=>b.marked).length>=4);
  assert.deepEqual(batches.filter(b=>b.marked).slice(1,4).map(b=>b.ticks),[10,10,10]);
  // Czekamy na opóźnioną paczkę: zdjęcie trasy w jej trakcie kończy ją dwa razy.
  await page.unrouteAll({behavior:'wait'});
  await page.locator('#battleStop').click();

  await page.goto(base+'/world-editor-lab');
  await page.locator('#user').fill('online_admin');
  await page.locator('#password').fill('private-test-only');
  await page.getByRole('button',{name:'Zaloguj',exact:true}).click();
  await page.locator('#workspace').waitFor({state:'visible'});
  assert.equal(await page.locator('#maps option').count(),snapshot.maps.length);
  // Prawy przycisk usuwa element od razu, bez pytania.
  const npcCount=async()=>JSON.parse(await page.locator('#definition').inputValue()).npc?.length??0,npcBefore=await npcCount();
  await page.locator('[data-tool=npc]').click();
  await page.locator('#mapCanvas').click({position:{x:60,y:90}});
  assert.equal(await npcCount(),npcBefore+1);
  await page.locator('#mapCanvas').click({button:'right',position:{x:60,y:80}});
  assert.equal(await npcCount(),npcBefore);
  assert.equal(await page.locator('#confirmNotice').count(),0);
  await page.getByText('Definicja JSON',{exact:true}).click();
  const definition=page.locator('#definition');
  const map=JSON.parse(await definition.inputValue());
  await definition.fill(JSON.stringify({...map,npc:[null]}));
  await page.locator('#apply').click();
  assert.match(await page.locator('#status').textContent(),/pozycje w granicach mapy/);
  await definition.fill(JSON.stringify({...map,name:map.name+' — szkic testowy'}));
  await page.locator('#apply').click();
  const saved=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/v1/gm/world-editor/save');
  await page.locator('#save').click();
  const response=await saved;
  assert.equal(response.status(),200);
  const draft=await response.json();
  assert.equal(draft.snapshot.maps.find(m=>m.id===map.id).name,map.name+' — szkic testowy');
  await page.locator('#status').getByText('Zapisano szkic.',{exact:true}).waitFor({state:'visible'});
  // Konflikt wersji przy zapisie (szkic zmieniony gdzie indziej) nie blokuje już zapisu: zmiany są dołączane i zapisywane ponownie.
  await page.route('**/api/v1/gm/world-editor/save',route=>route.fulfill({status:409,contentType:'application/json',body:'{"error":"editor_revision_conflict"}'}),{times:1});
  await definition.fill(JSON.stringify({...map,name:map.name+' — po konflikcie'}));
  await page.locator('#apply').click();
  await page.locator('#save').click();
  await page.locator('#status').getByText('Zapisano szkic. Był zmieniony gdzie indziej, więc Twoje mapy dołączyłem do najnowszej wersji.',{exact:true}).waitFor();
  await page.locator('[data-tab=publish]').click();
  await confirmTwice(page.locator('#publish'));
  await page.locator('#status').getByText('Zapisano kandydata. Aktywny świat pozostaje bez zmian.',{exact:true}).waitFor();
  await page.locator('#geometryReview').click();
  const approval=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/geometry-approve'));
  await confirmTwice(page.locator('#geometryApprove'));
  const approvalResponse=await approval;
  const approved=await approvalResponse.json();
  assert.equal(approvalResponse.status(),200,JSON.stringify(approved));
  assert.deepEqual(approved.approvedMapIds,snapshot.maps.map(map=>map.id));
  await page.locator('#status').getByText('Aktywowano zatwierdzoną wersję map.',{exact:true}).waitFor();
  assert.deepEqual(errors,[],'Map editor raised a browser error');

  await page.goto(base+'/content-studio');
  await page.locator('#username').fill('online_admin');
  await page.locator('#password').fill('private-test-only');
  await page.locator('#login button[type="submit"], #login button:not([type])').click();
  await page.locator('#workspace').waitFor({state:'visible'});
  // Szkic otwiera się sam; zapis i publikacja idą przez przyciski u góry.
  await page.locator('#draftState.editing').waitFor();
  // Formularz misji leży w zwiniętej grupie dla zaawansowanych.
  await page.locator('#studioTabs').getByText('Dla zaawansowanych',{exact:true}).click();
  await page.locator('#studioTabs').getByRole('button',{name:'Questy jako formularz',exact:true}).click();
  await page.locator('#newId').fill('online-quest-fixture');
  await page.locator('#newName').fill('Misja sprawdzająca publikację');
  await page.locator('#newMap').fill('laguna');
  await page.locator('#createQuest').click();
  await page.locator('#status').getByText('Dodano misję do szkicu.',{exact:true}).waitFor();
  await checkRequirementSwitch(page);
  await page.locator('#dialog').fill('Witaj w Lagunie.');
  await page.locator('#saveAll').click();
  await page.locator('#status').getByText(/Zapisano wszystko: misja/).waitFor();
  await page.locator('#goRelease').click();
  await page.locator('#releaseReport').getByText('Brak błędów — można publikować').waitFor();
  await confirmTwice(page.locator('#releasePublish'));
  await page.locator('#releaseReport').getByText(/Opublikowano wydanie/).waitFor();
  assert.deepEqual(errors,[],'Content Studio raised a browser error');

  // /play keeps the tab session across reloads; drop the player session before the admin logs in.
  await page.evaluate(()=>sessionStorage.clear());
  await page.goto(base+'/play');
  await logInPlayer('online_admin');
  await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
  // Avatar: zły rozmiar odrzucony, dobry zostaje po przeładowaniu strony, a usunięcie go zdejmuje.
  const avatarFile=size=>{const image=new PNG({width:size,height:size});for(let i=0;i<image.data.length;i+=4){image.data[i]=230;image.data[i+1]=120;image.data[i+2]=(i/4)%size;image.data[i+3]=255;}return {name:'avatar.png',mimeType:'image/png',buffer:PNG.sync.write(image)};};
  const loaded=selector=>page.waitForFunction(s=>document.querySelector(s)?.naturalWidth===170,selector);
  await page.locator('#avatarFile').setInputFiles(avatarFile(100));
  await page.getByText('Avatar musi mieć dokładnie 170×170 pikseli.',{exact:true}).waitFor();
  assert.equal(await page.locator('#hudAvatar img').count(),0);
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.locator('#hudAvatar').click()]);
  await chooser.setFiles(avatarFile(170));
  await page.getByText('Zapisano avatar.',{exact:true}).waitFor();
  await loaded('#hudAvatar img');
  await page.reload();
  // Po przeładowaniu gra sama wraca do tej postaci; avatar przychodzi z serwera.
  await page.locator('#hudAvatar img').waitFor();
  await loaded('#hudAvatar img');
  await page.locator('#switchCharacter').click();
  await page.locator('#cards .portrait img').waitFor();
  await loaded('#cards .portrait img');
  // Na liście postaci grafika wypełnia kwadratową ramkę i nie jest powiększana ponad 170 px.
  const rosterSize=page.viewportSize();
  for(const [width,height] of [[rosterSize.width,rosterSize.height],[390,844],[900,800]]){
   await page.setViewportSize({width,height});
   const [frame,image]=await Promise.all(['#cards .portrait:has(img)','#cards .portrait img'].map(s=>page.locator(s).first().boundingBox()));
   assert.ok(image.width>=frame.width-3&&image.height>=frame.height-3&&Math.abs(frame.width-frame.height)<1&&image.width<=170.5,JSON.stringify({width,frame,image}));
  }
  await page.setViewportSize(rosterSize);
  await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
  await page.locator('#hudAvatar img').waitFor();
  await page.locator('#nav').getByText('Postać',{exact:true}).click();
  await page.getByRole('button',{name:'Profil Postaci'}).click();
  await loaded('#profileAvatar img');
  // Avatar ma wypełniać swoją ramkę na szerokim i wąskim ekranie, bez powiększania ponad 170 px.
  const size=page.viewportSize();
  for(const [width,height] of [[size.width,size.height],[390,844],[900,800]]){
   await page.setViewportSize({width,height});
   // Profil przerysowuje się po dociągnięciu danych, więc warunek sprawdzamy aż się spełni, zawsze na aktualnych elementach.
   await page.waitForFunction(()=>{
    const frame=document.querySelector('.character-portrait-frame:has(#profileAvatar)')?.getBoundingClientRect(),image=document.querySelector('#profileAvatar img')?.getBoundingClientRect();
    return !!frame&&!!image&&image.width>=frame.width-4&&image.height>=frame.height-4&&Math.abs(image.width-image.height)<2&&image.width<=170.5;
   });
  }
  await page.setViewportSize(size);
  // Wgrywanie i usuwanie avatara jest w Ustawieniach.
  await page.locator('#nav').getByText('Postać',{exact:true}).click();
  await page.getByRole('button',{name:'Ustawienia',exact:true}).click();
  await page.locator('#avatarRemove').click();
  await page.getByText('Usunięto avatar.',{exact:true}).waitFor();
  assert.equal(await page.locator('#hudAvatar img,#profileAvatar img').count(),0);
  await page.getByRole('button',{name:'GM',exact:true}).click();
  // Content is created outside the game: the GM page only links to the creator in a new tab.
  const creatorLink=page.getByRole('link',{name:'Kreator zawartości gry ↗',exact:true});
  await creatorLink.waitFor({state:'visible'});
  assert.equal(await page.locator('iframe#gmStudioFrame').count(),0);
  const [creatorTab]=await Promise.all([page.waitForEvent('popup'),creatorLink.click()]);
  creatorTab.on('pageerror',error=>errors.push(error.message));creatorTab.on('dialog',noDialogs);
  await creatorTab.waitForLoadState('load'); // formularz jest widoczny, zanim moduły podepną logowanie
  await creatorTab.locator('#login').waitFor({state:'visible'});
  assert.equal(new URL(creatorTab.url()).pathname,'/creator');
  const signIn=async login=>{await creatorTab.locator('#username').fill(login);await creatorTab.locator('#password').fill('private-test-only');await creatorTab.locator('#login button').click();};
  // A GM without the admin role is turned away. Stubbed so it does not use up the per-address login limit;
  // the server-side refusal is covered by the authorization unit tests.
  const stubs={login:{token:'x'.repeat(43)},me:{roles:['gm']},logout:{}};
  await creatorTab.route('**/api/v1/auth/*',route=>route.fulfill({json:stubs[route.request().url().split('/').pop()]??{}}));
  await signIn('some_gm');
  await creatorTab.locator('#status').getByText('Błąd: panel jest tylko dla konta administratora',{exact:true}).waitFor();
  assert.equal(await creatorTab.locator('#workspace').isVisible(),false);
  await creatorTab.unroute('**/api/v1/auth/*');
  await signIn('online_admin');
  await creatorTab.locator('#itemSelect option').first().waitFor({state:'attached'});
  // Galerie obrazków sterują tymi samymi polami co listy.
  // Szkic jest otwarty do edycji od razu po zalogowaniu: nie ma osobnego „Rozpocznij edycję”.
  await creatorTab.locator('#draftState.editing').waitFor();
  assert.equal(await creatorTab.locator('#draft').isVisible(),false);
  assert.equal(await creatorTab.locator('#saveAll').isDisabled(),true);
  await creatorTab.locator('#startTiles button').getByText('Dodaj przedmiot').click();
  const secondItem=creatorTab.locator('#itemSelectPictures button').nth(1);
  await secondItem.click();
  assert.equal(await creatorTab.locator('#itemSelect').inputValue(),await secondItem.getAttribute('data-value'));
  // Ponowny klik zaznaczonego kafla nie pyta o odrzucenie i nie kasuje edycji.
  await creatorTab.locator('#editItemName').fill('Nazwa w trakcie edycji');
  await secondItem.click();
  assert.equal(await creatorTab.locator('#editItemName').inputValue(),'Nazwa w trakcie edycji');
  assert.equal(await creatorTab.locator('#confirmNotice').count(),0);
  await creatorTab.locator('#itemDiscard').click();
  await creatorTab.locator('#studioTabs').getByText('Dla zaawansowanych',{exact:true}).click();
  await creatorTab.locator('#studioTabs').getByRole('button',{name:'Questy jako formularz',exact:true}).click();
  await creatorTab.locator('#questEditor').waitFor({state:'visible'});
  await creatorTab.locator('#studioTabs').getByRole('button',{name:'Mapy',exact:true}).click();
  const maps=creatorTab.frameLocator('#mapsFrame');
  await maps.locator('#maps option').first().waitFor({state:'attached'});
  await maps.locator('#mapsPictures button').nth(1).click();
  assert.equal(await maps.locator('#mapId').inputValue(),await maps.locator('#maps').inputValue());
  await creatorTab.locator('#studioTabs').getByRole('button',{name:'Questy i dialogi',exact:true}).click();
  await maps.locator('[data-pane=quests] .gme-list-pic').first().waitFor();
  const tab=name=>creatorTab.locator('#studioTabs').getByRole('button',{name,exact:true}).click();
  const releaseText=text=>creatorTab.locator('#releaseReport').getByText(text).first().waitFor();
  const allSaved=creatorTab.locator('#saveState').filter({hasText:'Wszystko zapisane'});
  await tab('Mapy');
  await maps.locator('[data-tool=npc]').click();
  await maps.locator('#mapCanvas').click({position:{x:60,y:90}});
  // Pasek u góry mówi, co czeka na zapis, a jeden przycisk zapisuje wszystko (mapy, questy, formularze).
  await creatorTab.locator('#saveState').filter({hasText:/Niezapisane: mapy/}).waitFor();
  await creatorTab.locator('#saveAll').click();
  await allSaved.waitFor();
  assert.equal(await creatorTab.locator('#saveAll').isDisabled(),true);
  // Niezapisana mapa nie zatrzymuje publikacji: „Opublikuj” zapisuje ją sam, sprawdza i pokazuje zmiany.
  await maps.locator('[data-tool=npc]').click();
  await maps.locator('#mapCanvas').click({position:{x:120,y:150}});
  await creatorTab.locator('#saveState').filter({hasText:/Niezapisane: mapy/}).waitFor();
  await creatorTab.locator('#goRelease').click();
  await releaseText('Zmiany map: 1');
  await allSaved.waitFor();
  await confirmTwice(creatorTab.locator('#releasePublish'));
  await releaseText(/Opublikowano wydanie/);
  // Po publikacji szkic roboczy otwiera się sam, więc edycja działa bez dodatkowych kliknięć.
  await creatorTab.locator('#draftState.editing').waitFor();
  // Kreator map przeładowuje szkic w tle; klik w tym czasie musi poczekać, a nie przepaść.
  await creatorTab.route('**/content-studio/revision/*',async route=>{await sleep(1000);await route.continue();},{times:1});
  await creatorTab.evaluate(()=>window.dboCreatorContentChanged(document.getElementById('revision').textContent.split(' · ')[2]));
  await creatorTab.locator('#releaseReview').click();
  await releaseText(/Nic nie różni się/);
  // Dwuklik w „Przywróć” przy wolnym sprawdzeniu: drugi klik nie może stać się potwierdzeniem.
  const sent=[],record=request=>sent.push(new URL(request.url()).pathname.split('/').pop());
  creatorTab.on('request',record);
  await creatorTab.route('**/content-studio/release-review',async route=>{await sleep(1000);await route.continue();});
  await creatorTab.locator('#releaseHistory').selectOption({index:1});
  await creatorTab.locator('#releaseRestore').dblclick();
  await creatorTab.locator('#confirmNotice').waitFor();
  await creatorTab.waitForTimeout(2000); // tyle zajęłoby drugie, zakolejkowane sprawdzenie
  assert.deepEqual(sent.filter(name=>name==='release-review'||name==='restore'),['release-review']);
  creatorTab.off('request',record);await creatorTab.unroute('**/content-studio/release-review');
  // Przeładowanie w tle nie przestawia wybranej misji, bo czekający klik objąłby inną.
  const picked=await creatorTab.evaluate(()=>{const list=document.getElementById('quests');list.value=list.options[1].value;list.dispatchEvent(new Event('change'));return list.value;});
  const reloaded=creatorTab.waitForResponse(/content-studio\/revision\//);
  await creatorTab.evaluate(()=>window.dboCreatorContentChanged(document.getElementById('revision').textContent.split(' · ')[2]));
  await reloaded;await creatorTab.waitForTimeout(500);
  assert.equal(await creatorTab.locator('#quests').inputValue(),picked);
  await creatorTab.close();
  await page.locator('#gmTools').waitFor({state:'visible'});
  assert.equal(await page.locator('.gm-layout .gm-column').count(),2);
  await page.locator('#gmMailCharacterQuery').fill('Online player 2');
  await page.locator('#gmMailCharacterSearch').click();
  const target=page.locator('#gmMailRecipient');
  const recipient=target.locator('option').filter({hasText:'Online player 2'});
  await recipient.waitFor({state:'attached'});
  await target.selectOption({value:await recipient.getAttribute('value')});
  await page.locator('#gmLevelCount').fill('2');
  await page.getByRole('button',{name:'Dodaj poziomy',exact:true}).click();
  await page.locator('#gmCharacterStatus').getByText('Dodano poziomy: 2 · Poziom postaci: 7',{exact:true}).waitFor();
  assert.deepEqual(errors,[],'GM panel raised a browser error');
  await checkTournamentPolling(browser,base,pool);
  await checkWishDrag(browser,base,pool);
  await checkWalkRedraw(browser,base,pool);
  await checkWarehouseUnlock(browser,base,pool);
  await checkDragonBallTimer(browser,base,pool);
  await checkOthersFrameLimit(browser,base,pool);
  await checkWalkPaceAndRepeat(browser,base,pool);
  await checkCapsuleMove(browser,base,pool);
  await checkQualityGlow(browser,base,pool);
 }finally{await browser.close();}
}
test('actual online process boots with original published world and supports two accounts',{timeout:300000},async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});let child;
 try{
  assert.equal((await pool.query('SELECT current_database() AS name')).rows[0].name,'dboidle_online_lab');
  assert.equal(await onlineWorldReady(pool),false);
  const runtime=await createWorldRuntime(pool),snapshot=await runtime.initialSnapshot();
  assert.ok(snapshot.maps.length>=15,'Use full original world, not test subset');
  const auth=new AuthService(pool),admin=await auth.register('online_admin','private-test-only');
  const runCli=promisify(execFile);
  const grant=()=>runCli(process.execPath,['tools/grant-admin.mjs','online_admin'],{timeout:15000});
  assert.match((await grant()).stdout,/Administrator role granted/);
  assert.match((await grant()).stdout,/Already administrator/);
  const {rows:[audit]}=await pool.query("SELECT actor_id,target_id FROM admin_audit WHERE actor_id=$1 AND action='local_admin_bootstrap'",[admin.id]);
  assert.deepEqual(audit,{actor_id:admin.id,target_id:admin.id});
  const editor=new WorldEditorRepository(pool),pub=new WorldEditorPublication(pool);
  const ordinary=await auth.register('online_ordinary','private-test-only');
  assert.ok(ordinary.id);
  await assert.rejects(pub.prepareInitial({snapshot,login:'online_ordinary'}),/Existing administrator account required/);
  assert.equal(await editor.current(),null);
  // A conflicting gameplay transaction prevents candidate publication. The initial draft must roll back too.
  const blocker=await pool.connect();
  try{
   await blocker.query('BEGIN');
   await blocker.query('LOCK TABLE character_world_location IN ROW EXCLUSIVE MODE');
   await assert.rejects(pub.prepareInitial({snapshot,login:'online_admin'}),/editor_runtime_busy/);
   assert.equal(await editor.current(),null);
   assert.equal(await pub.current(),null);
   assert.equal((await pool.query('SELECT count(*)::int AS n FROM world_editor_revisions')).rows[0].n,0);
  }finally{await blocker.query('ROLLBACK');blocker.release();}
  const cli=await runCli(process.execPath,['tools/prepare-world.mjs','prepare','online_admin'],{timeout:90000,maxBuffer:8*1024*1024});
  const receipt=JSON.parse(cli.stdout.split('\n')[0]);
  const draft=await editor.current(),candidate=await pub.current();
  assert.equal(receipt.revisionId,draft.id);assert.equal(receipt.candidate,candidate.id);
  assert.equal(receipt.approved,false);
  assert.equal(await onlineWorldReady(pool),false);
  await assert.rejects(runCli(process.execPath,['tools/prepare-world.mjs','prepare','online_admin'],{timeout:90000,maxBuffer:8*1024*1024}),/Existing world found/);
  assert.equal((await editor.current()).id,draft.id);
  assert.equal((await pub.current()).id,candidate.id);
  const result=await pub.approveGeometry({publicationId:candidate.id,actorAccountId:admin.id});
  console.log('ONLINE_WORLD_APPROVAL '+JSON.stringify({maps:snapshot.maps.length,approved:result.approvedMapIds,blocked:result.review.maps.filter(m=>!m.ok)}));
  assert.deepEqual(result.approvedMapIds,snapshot.maps.map(m=>m.id),'Every repository map must pass geometry review');
  assert.equal(await onlineWorldReady(pool),true);
  const probe=createServer().listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
  const env={...process.env,PORT:String(port),DBO_WORLD_RUNTIME:'online',DBO_BIND_HOST:'127.0.0.1',DBO_WORLD_LAB:'0',DBO_LOCAL_DOCKER:'0',DBO_ADMIN_EDITORS:'1',DBO_TRUST_PROXY:'0'};
  child=spawn(process.execPath,['src/server.mjs'],{env,stdio:['ignore','pipe','pipe']});let log='';
  child.stdout.on('data',b=>log=(log+b).slice(-10000));child.stderr.on('data',b=>log=(log+b).slice(-10000));
  const base='http://127.0.0.1:'+port;let ready=false;
  for(let i=0;i<100;i++){if(child.exitCode!==null)break;try{ready=(await fetch(base+'/api/v1/ready')).ok;if(ready)break;}catch{}await sleep(100);}
  assert.ok(ready,'Online process failed to start: '+log);
  async function req(path,body,token,status=200){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});assert.equal(r.status,status,path+' '+await r.clone().text());return r.json();}
  const manifest=await req('/api/v1/runtime');assert.equal(manifest.mode,'online');assert.equal(manifest.modules.worldPresence,'enabled');assert.equal(manifest.modules.contentStudio,'enabled');
  const adminSession=await req('/api/v1/auth/login',{login:'online_admin',password:'private-test-only'});
  await req('/api/v1/gm/content-studio',undefined,adminSession.token);
  const image=new PNG({width:3,height:2});image.data.fill(255);
  const {asset}=await req('/api/v1/gm/assets',{name:'Recovery fixture',base64:PNG.sync.write(image).toString('base64')},adminSession.token,201);
  assert.equal((await fetch(base+'/engine-art/'+asset.path.slice(7))).status,200);
  const players=[];
  // The browser exercises HTTP login for these accounts. Create fixture sessions here to leave room in the shared IP quota.
  for(const i of [1,2]){
   const login='online_player_'+i,password='private-test-only';
   await req('/api/v1/auth/register',{login,password,acceptTerms:true},null,201);
   const token=await auth.login(login,password);
   assert.ok(token);
   const {id}=await req('/api/v1/characters',{name:'Online player '+i,raceId:'saiyan'},token,201);
   players.push({id,token});
  }
  const [a,b]=players,root=p=>'/api/v1/characters/'+p.id;
  // Avatar: tylko własna postać; wpis zostaje w bazie, więc sprawdza go też test odtworzenia kopii.
  const avatar=new PNG({width:170,height:170});avatar.data.fill(99);
  const avatarRequest=(method,player,as)=>fetch(base+root(player)+'/avatar',{method,headers:{Authorization:'Bearer '+as.token,'Content-Type':'application/json'},...(method==='PUT'?{body:JSON.stringify({base64:PNG.sync.write(avatar).toString('base64')})}:{})});
  const saved=await avatarRequest('PUT',a,a);assert.equal(saved.status,200);
  const {avatar:sha}=await saved.json();
  assert.equal((await avatarRequest('PUT',a,b)).status,404);
  assert.equal((await avatarRequest('DELETE',a,b)).status,404);
  const served=await fetch(base+'/avatars/'+sha+'.png');
  assert.equal(served.status,200);assert.equal(served.headers.get('content-type'),'image/png');
  assert.equal((await fetch(base+'/avatars/'+'0'.repeat(64)+'.png')).status,404);
  assert.equal((await req(root(a),undefined,a.token)).avatar,sha);
  await req('/api/v1/gm/content-studio',undefined,a.token,403);
  const initialMap=(await req(root(a)+'/world-map',undefined,a.token)).map;
  assert.equal(initialMap.geometryApproved,true);
  const guardian=initialMap.markers.find(marker=>marker.label==='Opiekun Laguny');
  assert.deepEqual([guardian.art,guardian.width,guardian.height,guardian.offsetY,guardian.questId],['assets/npc/opiekun-laguny.png',46,62,3,'lagoon-training-dummies']);
  for(const image of ['npc/opiekun-laguny.png','npc/krillin-npc.png','npc/roshi-npc.png','npc/bulma-npc.png','npc/drwal.png','npc/rybak.png','npc/zagubiona-kobieta.png','maps/portal-uniwersalny.png','npc/lesny-wojownik-boss.png','npc/posterunek-czerwonej-wstegi.png','world/wysoka-wieza-mundurowi.png','world/wysoka-wieza-oboz.png','world/wysoka-wieza.png','world/polnocna-jaskinia.png']){
   const resource=await fetch(base+'/engine-art/'+image);
   assert.equal(resource.status,200,image);
   assert.equal(resource.headers.get('content-type'),'image/png',image);
  }
  const startingMap=(await req(root(b)+'/world-position',undefined,b.token)).position.mapId;
  const backdropUrls=new Set();
  try{
   for(const definition of snapshot.maps){
    await pool.query('UPDATE character_world_location SET map_id=$1 WHERE character_id=$2',[definition.id,b.id]);
    const {map}=await req(root(b)+'/world-map',undefined,b.token);
    assert.equal(map.id,definition.id);
    assert.equal(map.name,definition.name);
    assert.equal(map.geometryApproved,true,definition.name);
    assert.deepEqual([map.width,map.height],[definition.sizeX*32,definition.sizeY*32],definition.name);
    assert.ok(map.terrain||map.art,definition.name+' has map artwork or terrain');
    if(!map.terrain&&map.art)backdropUrls.add(map.art);
   }
  }finally{
   await pool.query('UPDATE character_world_location SET map_id=$1 WHERE character_id=$2',[startingMap,b.id]);
  }
  for(const art of backdropUrls){
   const image=await fetch(base+'/engine-art/'+art.slice(7));
   assert.equal(image.status,200,art);
   assert.match(image.headers.get('content-type'),/^image\//,art);
   await image.body.cancel();
  }
  await req(root(a)+'/world-presence',{},a.token);
  assert.ok((await req(root(b)+'/world-presence',{},b.token)).peers.some(p=>p.id===a.id));
  await sleep(110);const pos=(await req(root(a)+'/world-position',undefined,a.token)).position;
  const moved=(await req(root(a)+'/world-position/move',{x:pos.x-5,y:pos.y},a.token)).position;
  // Serwer czyta pozycje graczy na mapie najwyżej co 500 ms.
  await new Promise(resolve=>setTimeout(resolve,600));
  assert.ok((await req(root(b)+'/world-presence',{},b.token)).peers.some(p=>p.id===a.id&&p.x===moved.x));
  await sleep(90);
  const walked=(await req(root(a)+'/world-position/move',{dx:1,dy:0},a.token)).position;
  assert.ok(walked.x>moved.x&&walked.y===moved.y,'The server calculates speed for a directional movement request');
  const gmRoot='/api/v1/gm/character-tools/';
  await req(gmRoot+'destinations',undefined,a.token,403);
  const {maps}=await req(gmRoot+'destinations',undefined,adminSession.token);
  assert.ok(maps.some(map=>map.id==='island'));
  const levelGrant={characterId:b.id,count:3,operationId:randomUUID()};
  await req(gmRoot+'levels',levelGrant,a.token,403);
  const leveled=await req(gmRoot+'levels',levelGrant,adminSession.token);
  assert.deepEqual(leveled,{previousLevel:1,level:4,levelsGranted:3});
  assert.equal((await req(gmRoot+'levels',levelGrant,adminSession.token)).replayed,true);
  await req(gmRoot+'levels',{...levelGrant,count:5},adminSession.token,409);
  const travel={characterId:b.id,mapId:'island',operationId:randomUUID()};
  await req(gmRoot+'teleport',travel,a.token,403);
  await req(gmRoot+'teleport',{...travel,mapId:'unknown-map'},adminSession.token,409);
  const sent=await req(gmRoot+'teleport',travel,adminSession.token);
  assert.equal(sent.previousMapId,'laguna');
  assert.equal((await req(gmRoot+'teleport',travel,adminSession.token)).replayed,true);
  const newPosition=(await req(root(b)+'/world-position',undefined,b.token)).position;
  assert.deepEqual([newPosition.mapId,newPosition.x,newPosition.y],['island',sent.x,sent.y]);
  const progress={characterId:b.id,level:5,experience:'123',operationId:randomUUID()};
  await req(gmRoot+'progress',{...progress,level:1000001},adminSession.token,409);
  await req(gmRoot+'progress',{...progress,experience:'5000'},adminSession.token,409);
  assert.equal((await req(gmRoot+'progress',progress,adminSession.token)).level,5);
  const wallet={characterId:b.id,currencyId:'gold',balance:'12345678901234567890',operationId:randomUUID()};
  await req(gmRoot+'wallet',wallet,a.token,403);
  assert.equal((await req(gmRoot+'wallet',wallet,adminSession.token)).balance,wallet.balance);
  assert.equal((await req(gmRoot+'wallet',wallet,adminSession.token)).replayed,true);
  const {rows:[ledger]}=await pool.query('SELECT delta FROM wallet_ledger WHERE character_id=$1 AND operation_id=$2',[b.id,wallet.operationId]);
  assert.equal(ledger.delta,wallet.balance);
  const state=await req('/api/v1/gm/stats/read',{characterId:b.id},adminSession.token);
  assert.equal(state.character.experience,'123');
  assert.equal(state.wallets.gold,wallet.balance);
  const {history}=await req('/api/v1/gm/history',{characterId:b.id},adminSession.token);
  assert.deepEqual(history.map(entry=>entry.action),['character.wallet.set','character.progress.set','character.world.teleport','character.levels.grant']);
  assert.equal((await fetch(base+'/world-lab')).status,404);
  assert.equal((await fetch(base+'/world-renderer.mjs')).status,200);
  assert.equal((await fetch(base+'/engine-art/ui/map-editor/terrain-v411.png')).status,200);
  if(process.env.DBO_TEST_BROWSER==='1'){
   await req('/api/v1/characters',{name:'Online Game Master',raceId:'ziemianin'},adminSession.token,201);
   await checkBrowser(base,snapshot,pool,a.id);
  }
 }finally{if(child&&child.exitCode===null){const done=once(child,'exit');child.kill('SIGTERM');await Promise.race([done,sleep(3000)]);if(child.exitCode===null)child.kill('SIGKILL');}await pool.end();}
});
