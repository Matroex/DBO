// [T-009] Układ i zakup węzła na telefonie i komputerze na wszystkich ścieżkach: nic (np. pusty dół grafiki tła)
// nie może przykrywać przycisku. Prawdziwy arkusz stylów i moduł drzewka, stan gry udawany.
import assert from 'node:assert/strict';
import {defaultRebirthRules} from '../src/content/rebirth-rules.mjs';

export async function checkRebirthTree(page){
 const size=page.viewportSize(),nodes=defaultRebirthRules.tree.paths.ki;
 await page.locator('#nav > button[aria-label="Wzmocnienia"]').click();
 await page.locator('#dbiNavFlyout button',{hasText:'Umiejętności'}).click();
 await page.locator('section[data-page="skills"]').waitFor({state:'visible'});
 for(const [width,height] of [[390,844],[1024,768],[1920,1080]]){
  await page.setViewportSize({width,height});
  for(const [path,label] of [['intelligence','Inteligencja'],['ki','Energia KI'],['strength','Siła'],['speed','Szybkość'],['endurance','Wytrzymałość']]){
   await page.evaluate(async({path,nodes})=>{
    const {initRebirthTree}=await import('/rebirth-tree.mjs');
    // Kopia sekcji: odświeżanie gry rysuje po starej, odłączonej i nie chowa nam drzewka.
    const old=document.querySelector('section[data-page="skills"]'),root=old.cloneNode(true);
    root.querySelectorAll('.dbi-tree-tabs,.dbi-tree').forEach(x=>x.remove());root.classList.remove('show-tree');old.replaceWith(root);
    const tree={path,levels:nodes.map(()=>1),free:100,auto:true,levelsPerRebirth:2,resetZeni:0,paths:{[path]:nodes}};
    window.bought=[];
    initRebirthTree({root,api:{rebirthTree:async(...args)=>{window.bought.push(args);}},characterId:()=>'x',changed:async()=>{}}).set({count:5,tree});
   },{path,nodes});
   await page.getByRole('button',{name:'Drzewko Odrodzenia',exact:true}).click();
   await page.getByRole('button',{name:label+' ✓',exact:true}).click();
   // Węzły mieszczą się w drzewku i nie nachodzą na siebie.
   const bad=await page.locator('.dbi-tree-stage').evaluate(stage=>{
    const s=stage.getBoundingClientRect(),r=[...stage.querySelectorAll('.dbi-tree-node')].map(n=>n.getBoundingClientRect());
    return r.flatMap((a,i)=>[...(a.left<s.left||a.right>s.right||a.top<s.top||a.bottom>s.bottom?[i+1+' poza']:[]),...r.slice(0,i).flatMap((b,j)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom?[j+1+'/'+(i+1)]:[])]);
   });
   assert.deepEqual(bad,[],path+' '+width+'px');
   await page.getByRole('button',{name:/^Węzeł 15:/}).click();
   const buy=page.locator('.dbi-tree-info button.dbi-rb-button');
   await buy.click({timeout:3000});await page.waitForTimeout(800);await buy.click({timeout:3000});
   assert.equal(await page.evaluate(()=>window.bought.length),1,path+' '+width+'px');
  }
 }
 if(size)await page.setViewportSize(size);
}
