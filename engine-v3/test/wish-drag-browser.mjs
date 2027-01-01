// [T-080] Przeciąganie Smoczego Życzenia, wołane z online-process-db.integration.mjs.
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {AuthService} from '../src/auth/service.mjs';
import {isolatedPage} from './browser-page.mjs';

// Dymek bierze /upgrades raz na stan plecaka (w Ulepszaniu wcale, bo widok już to wczytał) i nie pokazuje
// starych liczb po ruchu przedmiotem, odmowie serwera ani powrocie na stronę. Własna karta i sesja.
export async function checkWishDrag(browser,base,pool){
 const auth=new AuthService(pool),login='wish_drag_check',password='private-test-only';
 await auth.register(login,password);
 const token=await auth.login(login,password,{game:true});
 const created=await fetch(base+'/api/v1/characters',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({name:'Wish Drag',raceId:'saiyan'})});
 assert.equal(created.status,201);
 const {rows:[{id:characterId}]}=await pool.query('SELECT c.id FROM characters c JOIN accounts a ON a.id=c.account_id WHERE a.login=$1',[login]);
 const put=async(definition,slot,quantity=1)=>(await pool.query(
  "INSERT INTO inventory_items(character_id,definition_id,quality_id,bag_slot,quantity) VALUES($1,$2,'common',$3,$4) RETURNING id",
  [characterId,definition,slot,quantity])).rows[0].id;
 const wish=await put('smocze-zyczenie',0,3),gloves=await put('pvp-saiyan-1-rekawice',1),boots=await put('pvp-saiyan-1-buty',2);
 const dust=await put('dragon-ball-dust',40,10);
 // Bez Kowalstwa żaden przedmiot nie jest celem życzenia.
 await pool.query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'kowalstwo',1) ON CONFLICT DO NOTHING",[characterId]);
 const setGold=amount=>pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',$2) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=$2",[characterId,amount]);
 await setGold(7000);

 const page=await isolatedPage(browser);
 await page.setViewportSize({width:1400,height:1000});
 page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 let reads=0;page.on('request',request=>{if(request.method()==='GET'&&request.url().endsWith('/upgrades'))reads++;});
 await page.addInitScript(session=>sessionStorage.setItem('dboidle_session',session),JSON.stringify({token,activeAt:Date.now()}));
 await page.goto(base+'/play');
 await page.getByRole('button',{name:'Wejdź do gry',exact:true}).click();
 const open=async(group,name)=>{
  await page.getByRole('button',{name:group,exact:true}).click();
  await page.locator('#dbiNavFlyout').getByRole('button',{name,exact:true}).click();
 };
 const bag=page.locator('[data-page="inventory"]'),forge=page.frameLocator('iframe[src*="/smith"]');
 const cell=(scope,item)=>scope.locator(`.inv-cell[data-item="${item}"]:visible`).first();
 const tooltip=scope=>(scope===bag?page:scope).locator('#wishWindow');
 const center=async locator=>{const box=await locator.boundingBox();return [box.x+box.width/2,box.y+box.height/2];};
 // Chwyta życzenie nad rękawicami i oddaje tekst dymka. Bez `apply` upuszcza poza plecakiem, więc nic nie zużywa.
 async function drag(scope,{apply=false,lost=false}={}){
  await page.mouse.move(...await center(cell(scope,wish)));await page.mouse.down();
  const other=await center(cell(scope,boots)),over=await center(cell(scope,gloves));
  // Dymek powstaje przy wejściu na przedmiot, więc dajemy odpowiedzi czas i wchodzimy na rękawice od nowa.
  // Chromium przy zmianie elementu wysyła samo dragenter; dragover przychodzi dopiero z kolejnym ruchem.
  await page.mouse.move(...over,{steps:5});await sleep(700);
  await page.mouse.move(...other,{steps:5});await page.mouse.move(other[0]+2,other[1]+2);await page.mouse.move(over[0],over[1],{steps:5});await page.mouse.move(over[0]+2,over[1]+2);await sleep(150);
  const text=await tooltip(scope).innerText({timeout:1000}).catch(()=>'');
  if(!lost)assert.match(text,/Smocze Życzenie/,'No wish tooltip while dragging');
  if(!apply)await page.mouse.move(5,995,{steps:3});
  await page.mouse.up();await sleep(300);
  return text.replace(/\s+/g,' ');
 }
 const readsFor=async action=>{const before=reads;await action();return reads-before;};
 const twice=scope=>readsFor(async()=>{await drag(scope);await drag(scope);});
 // Zerwany odczyt nie zostaje w pamięci: następne przeciągnięcie pyta jeszcze raz i ma dymek.
 async function retryAfterLostRead(scope){
  await page.route(/\/upgrades$/,route=>route.abort(),{times:1});
  await drag(scope,{lost:true});await drag(scope);
 }
 async function move(scope,target){
  await cell(scope,boots).dragTo(scope.locator(`.inv-empty[data-cell="${target}"]:visible`));
  for(let i=0;i<50;i++){
   if((await pool.query('SELECT bag_slot FROM inventory_items WHERE id=$1',[boots])).rows[0].bag_slot===target)break;
   await sleep(100);
  }
  await sleep(2500);
 }

 await open('Postać','Ekwipunek');
 assert.equal(await twice(bag),1,'Two drags over the same bag must read upgrades once');
 await move(bag,20);
 assert.equal(await twice(bag),1,'A changed bag must be read again, once');
 await move(bag,21);
 await retryAfterLostRead(bag);
 // Pył znika poza tą kartą, więc dymek z pamięci jest stary: serwer odmawia, a następny dymek pokazuje prawdę.
 await pool.query('DELETE FROM inventory_items WHERE id=$1',[dust]);
 await drag(bag,{apply:true});
 await page.locator('#eqSelection').getByText('Brakuje materiałów albo Smoczego Życzenia.').waitFor();
 assert.match(await drag(bag),/Pył smoczych kul 0 \/ 3/,'A refused wish must drop the remembered quote');
 await setGold(12345);
 await open('Postać','Pulpit');await open('Postać','Ekwipunek');
 assert.match(await drag(bag),/12\s345 \//,'Returning to the bag must show the current gold');

 await open('Wzmocnienia','Ulepszanie');
 await cell(forge,gloves).waitFor();await sleep(1000);
 assert.equal(await twice(forge),0,'The upgrade view already holds the quotes');
 await open('Wzmocnienia','Kowalstwo');
 await forge.locator('.dbi-forge-header h2').getByText('Kowalstwo',{exact:true}).waitFor();await sleep(1000);
 assert.equal(await twice(forge),1,'Two drags in crafting must read upgrades once');
 await move(forge,30);
 assert.equal(await twice(forge),1,'A changed bag in the forge must be read again, once');
 await move(forge,31);
 await retryAfterLostRead(forge);
 // Ramka zostaje w stronie: po powrocie odświeża się sama i dymek ma pokazać nowe złoto.
 await open('Postać','Ekwipunek');await setGold(23456);await open('Wzmocnienia','Kowalstwo');await sleep(2500);
 assert.match(await drag(forge),/23\s456 \//,'Returning to the forge must show the current gold');
 assert.deepEqual(errors,[]);
 await page.context().close();
}
