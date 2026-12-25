import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createTowerAnimator,tileState,foeArt,floorArt} from '../public/manual-tower-view.mjs';

const tower=(patch={},foe={})=>({floor:1,floors:5,position:0,heroMs:0,dodgeMs:0,charge:null,form:null,slots:[{readyMs:0}],
 foes:[{name:'Rycerz wieży',z:115,hp:100,max:100,boss:false,windupMs:null,...foe}],...patch});

test('[52e] zapowiedź, atak i śmierć wroga idą w kolejności klatek z LISTA.md',()=>{
 const a=createTowerAnimator();
 a.update(tower(),500,0);
 assert.equal(a.frame(0).foes[0].frame,0);
 a.update(tower({},{windupMs:800}),500,10);
 assert.equal(a.frame(10).foes[0].frame,8);
 assert.equal(a.frame(760).foes[0].frame,23);
 a.update(tower(),400,810);
 const hit=a.frame(810);
 assert.equal(hit.foes[0].frame,24);
 assert.equal(hit.hero.frame,33);
 a.update(tower({heroMs:900},{hp:0}),400,2000);
 assert.equal(a.frame(2000).hero.frame,0);
 assert.equal(a.frame(2150).foes[0].frame,36);
 assert.equal(a.frame(2800).foes[0].frame,47);
 assert.equal(a.frame(3100).foes.length,0);
});

test('[52e] technika ładuje, wypuszcza pocisk od klatki 20 i rozbłyskuje na celu',()=>{
 const a=createTowerAnimator();
 a.update(tower(),500,0);
 a.update(tower({heroMs:900,slots:[{readyMs:4000}]}),500,100);
 assert.equal(a.frame(100).hero.frame,8);
 assert.equal(a.frame(100).shots.length,0);
 assert.equal(a.frame(700).hero.frame,20);
 assert.equal(a.frame(750).shots.length,1);
 assert.equal(a.frame(950).impacts.length,1);
});

test('[52d] odnowienie ma pierwszeństwo przed brakiem KI',()=>{
 assert.deepEqual(tileState(6000,3000,500,100),{state:'cooldown',share:.5,seconds:3});
 assert.equal(tileState(undefined,0,500,100).state,'noki');
 assert.equal(tileState(undefined,0,100,100).state,'ready');
});

test('[52b][52c] każde tło i przeciwnik pięter 1–5 ma plik',()=>{
 for(let floor=1;floor<=6;floor++){
  assert.ok(existsSync(new URL('../../assets/ui/wieza/tlo/pietro-'+floorArt(floor)+'.png',import.meta.url)));
  for(const [i,foe] of [{name:'Rycerz wieży'},{name:'Rycerz elity'},{name:'Strażnik wieży'},{boss:true}].entries())
   for(const folder of ['animacje','przeciwnicy'])assert.ok(existsSync(new URL('../../assets/ui/wieza/'+folder+'/'+foeArt(foe,i,floor)+'.png',import.meta.url)));
 }
});
