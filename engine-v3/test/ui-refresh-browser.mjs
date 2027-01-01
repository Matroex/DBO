// Ile pracy i żądań robi interfejs po jednym zdarzeniu. Wołane z online-process-db.integration.mjs.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {AuthService} from '../src/auth/service.mjs';
import {isolatedPage} from './browser-page.mjs';

// Nowe konto i postać w osobnej karcie, już po „Wejdź do gry”.
async function enterGame(browser,base,pool,login,name){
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
