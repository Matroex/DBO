// [T-010] Regresje z przeglądarki, wołane z online-process-db.integration.mjs.
import assert from 'node:assert/strict';

// „Spróbuj ponownie” znika razem z fokusem; klawisze muszą dalej docierać do gry. Prawdziwy moduł okna, sesja udawana.
export async function checkKaioRetry(page){
 await page.evaluate(async()=>{
  const {openKaioDialog}=await import('/kaio-dialog.mjs');
  let starts=0;
  // Pierwsza sesja pada (stąd przycisk ponowienia), druga nie odpowiada: wystarczy do sprawdzenia fokusu.
  void openKaioDialog({gameStart:()=>starts++?new Promise(()=>{}):Promise.reject(Error('test')),gameTick:()=>new Promise(()=>{})},{kind:'catch-monkey',characterId:'x',questId:'x',expectedStep:0});
 });
 const dialog=page.locator('dialog.kaio-game');
 await dialog.getByRole('button',{name:'Spróbuj ponownie',exact:true}).click();
 await page.evaluate(()=>{window.kaioKeys=0;document.querySelector('dialog.kaio-game').addEventListener('keydown',()=>{window.kaioKeys++;});});
 await page.keyboard.press('d');
 assert.equal(await page.evaluate(()=>window.kaioKeys),1,'Keys must reach the minigame after a retry');
 await dialog.getByRole('button',{name:'Zamknij',exact:true}).click();
 await dialog.waitFor({state:'detached'});
}

// „Questy jako formularz”: zmiana wymagania nie zostawia danych poprzedniego, bo z `climb` etapu nie da się odebrać.
export async function checkRequirementSwitch(page){
 const step=async()=>JSON.parse(await page.locator('#raw').inputValue());
 await page.locator('#requirement').selectOption('climb');
 await page.getByRole('button',{name:'Ustaw wspinaczkę',exact:true}).click();
 assert.ok((await step()).climb);
 await page.locator('#requirement').selectOption('catch-monkey');
 await page.getByRole('button',{name:'Ustaw minigrę',exact:true}).click();
 const game=await step();
 assert.equal(game.climb,undefined);assert.ok(game.game);
 await page.locator('#requirement').selectOption('none');
 assert.equal((await step()).game,undefined);
}
