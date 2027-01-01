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
