import test from 'node:test';
import assert from 'node:assert/strict';
import {K,curve,curveEquipment,loadEngines,loadFighter,duelPair,duel,worldFight,proposal} from './balance-sim.mjs';

test('krzywa: premia +200% i redukcja 200% znoszą się dokładnie',()=>{
 assert.ok(Math.abs(3*(1-curve(200)/100)-1)<1e-12);
 assert.equal(curve(K),50);
 const [a,b,sum]=curveEquipment([{enemyStatsReductionPct:150},{enemyStatsReductionPct:50,hp:10}]);
 assert.deepEqual([a,b],[{},{hp:10}]);
 assert.equal(sum.enemyStrengthReductionPct,curve(200));
});

test('symulator woła prawdziwe walki, a to samo ziarno daje ten sam wynik',async()=>{
 // loadEngines rzuca błąd, gdy któryś fragment kodu gry pod krzywą się zmienił.
 const engines=await loadEngines(K,proposal.engine);
 const a=await loadFighter('wszystko','saiyan',500),b=await loadFighter('atak','majin',500);
 const fight=()=>duel(engines.today,duelPair(a,b),7);
 assert.deepEqual(fight(),fight());
 // Dziś suma redukcji statystyk przekracza 100%, więc przeciwnik walczy bez ataku.
 assert.ok(duelPair(a,b).player.enemyStatsReductionPct>=100);
 const after=duelPair(a,b,{after:true});
 assert.ok(after.player.enemyStatsReductionPct<100);
 assert.equal(duelPair(a,b,{tune:{hp:3}}).player.fighter.hp,3*duelPair(a,b).player.fighter.hp);
 // Krzywa obrażeń tury: nikt nie ginie przed piątą rundą.
 assert.ok(duel(engines.after,after,7,proposal.tune).rounds>=5);
 assert.deepEqual(await worldFight(engines.today,b,'forestedge:boss',3),await worldFight(engines.today,b,'forestedge:boss',3));
});
