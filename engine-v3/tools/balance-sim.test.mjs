import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {canPlaceCombatMove} from '../src/client/combat-placement.mjs';
import {judge,drawVariants} from './balance-draws.mjs';
import {K,curve,curveEquipment,loadEngines,loadFighter,duelPair,duel,worldFight,proposal,builds,races,buildEquipment,characterState,skillRanks,memoryClient,seeded,diminish} from './balance-sim.mjs';

const content=JSON.parse(await readFile(new URL('./balance-content.json',import.meta.url),'utf8'));
const rule=id=>content.find(d=>d.kind==='combat_rules'&&d.id===id).data;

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
 // [46b] W PvP redukcje się nie sumują, więc przeciwnikowi zawsze coś zostaje.
 assert.ok(duelPair(a,b).player.enemyStatsReductionPct>0&&duelPair(a,b).player.enemyStatsReductionPct<100);
 const after=duelPair(a,b,{after:true});
 assert.ok(after.player.enemyStatsReductionPct<100);
 assert.equal(duelPair(a,b,{tune:{hp:3}}).player.fighter.hp,3*duelPair(a,b).player.fighter.hp);
 // Krzywa obrażeń tury: nikt nie ginie przed piątą rundą.
 assert.ok(duel(engines.after,after,7,proposal.tune).rounds>=5);
 assert.deepEqual(await worldFight(engines.today,b,'forestedge:boss',3),await worldFight(engines.today,b,'forestedge:boss',3));
});

test('PvM: przedmioty PvM są założone i zmieniają atak, HP i obronę',async()=>{
 const full=await loadFighter('atak','saiyan',500);
 const {loadPlayerSnapshot}=await import('../src/battle/player-snapshot.mjs');
 const state=characterState('atak','saiyan',500,{pvm:true});
 assert.ok(state.worn.filter(i=>i.equipment_slot.startsWith('main:')).length>5);
 const snap=worn=>loadPlayerSnapshot(memoryClient({...state,worn}),state.id,'balance{}',{mode:'pvm'});
 const geared=await snap(state.worn),bare=await snap(state.worn.filter(i=>i.equipment_slot==='main:energia'));
 assert.ok(geared.attack.min>bare.attack.min*1.2);
 assert.ok(geared.equipment.length>bare.equipment.length);
 assert.ok(full.snapshot.equipment.length>5);
});

test('mnożnik przedmiotów zmienia też statystyki bazowe, po wczytaniu bez mnożnika',async()=>{
 const plain=await loadFighter('wytrzymalosc','majin',500);
 const items={maxHpPct:3,defensePct:3};
 const boosted=await loadFighter('wytrzymalosc','majin',500,{items});
 // Sama baza: zwoje zerujemy mnożnikiem 1, więc porównujemy przedmiot bez zwojów.
 const base=f=>f.snapshot.equipment.reduce((n,i)=>n+(Number(i.maxHpPct)||0)-[...i.planBonuses??[],...i.lostBonuses??[]].reduce((m,[k,v])=>m+(k==='maxHpPct'?v:0),0),0);
 assert.ok(base(boosted)>base(plain));
});

test('po zmianie krzywa obejmuje ogłuszenie, a krwawienia nie',async()=>{
 const engines=await loadEngines(K);
 const a=await loadFighter('atak','saiyan',500);
 const events=engine=>{
  const pair=duelPair(a,a);
  pair.player.moves=pair.enemy.moves=[];
  for(const {fighter} of Object.values(pair))Object.assign(fighter,{hp:1e12,stunChancePct:100,bleedChancePct:100,stunResistancePct:0,bleedResistance:0,angelDodgePct:0});
  // Los zawsze 0,6: szansa 100% trafia, a po krzywej (50%) już nie.
  return engine.simulateDuel(rule('hit'),rule('techniques'),{maxRounds:1},pair.player,pair.enemy,'pvp',()=>.6).log.flatMap(t=>t.events.map(e=>e.kind));
 };
 assert.ok(events(engines.today).includes('stun'));
 assert.ok(!events(engines.after).includes('stun'));
 assert.ok(events(engines.after).includes('bleed'));
});

test('buildy: komplet zwojów, 6 bonusów na energię, dozwolone umiejętności i układ walki',async()=>{
 for(const id of Object.keys(builds).filter(id=>id!=='czyste'))for(const race of Object.keys(races)){
  const worn=buildEquipment(id,race,500);
  for(const item of worn.filter(i=>i.attributes.plans))assert.deepEqual([item.attributes.plans.length,item.attributes.lost.length],[4,3],id+' '+item.equipment_slot);
  for(const energy of Object.values(worn.at(-1).attributes.wheel))assert.equal(energy.bonuses.length,6);
  for(const level of [100,500])assert.ok(Object.values(skillRanks(id,level)).reduce((a,b)=>a+b)<=level/5);
 }
 const ranks=skillRanks('atak',100);
 assert.ok(ranks.medytacja&&ranks.ogluszenie&&ranks.kowalstwo&&ranks.ki);
 const fighter=await loadFighter('atak','saiyan',500);
 const moves=fighter.moves.map(m=>m.kind==='technique'||m.kind==='transformation'?'tech:'+m.id:null);
 const techniques=fighter.moves.filter(m=>m.id).map(m=>({id:m.id,cooldownRounds:m.cooldownRounds}));
 assert.ok(moves.every((m,i)=>canPlaceCombatMove(moves,i,m,techniques)));
});

test('formy z pulą bonusów mają w PvM mnożnik statystyk z rozdanej puli',async()=>{
 const {loadPlayerSnapshot}=await import('../src/battle/player-snapshot.mjs');
 for(const [build,race] of [['atak','nameczanin'],['unik','saiyan']]){
  const state=characterState(build,race,500,{pvm:true});
  const snap=bonuses=>loadPlayerSnapshot(memoryClient({...state,transformation:{...state.transformation,bonuses}}),state.id,'balance{}',{mode:'pvm'});
  const full=await snap(state.transformation.bonuses),empty=await snap(null);
  assert.equal(full.formPool.stats,60);
  assert.ok(full.attributes.strength>empty.attributes.strength*30);
 }
});

test('zmęczenie mnożone co rundę kończy przed limitem walkę, która bez niego jest remisem',async()=>{
 const f=await loadFighter('wytrzymalosc','saiyan',500),pair=duelPair(f,f,{after:true});
 const run=async from=>duel((await loadEngines(100,{turnCurve:.25,fatigue:from})).after,pair,1,{maxRounds:30});
 assert.equal((await run({from:6,pct:100})).outcome,'draw');
 assert.notEqual((await run({from:10,geo:2})).outcome,'draw');
});

test('judge: remisy, postać nie do pokonania i przewaga pierwszego ruchu',()=>{
 const t=(wins,losses,draws,first=0)=>({fights:wins+losses+draws,wins,losses,draws,rounds:10,oneShots:0,short:0,first});
 const ids=Object.keys(builds).filter(id=>id!=='czyste');
 const versus=Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,t(5,5,0,8)]))]));
 const pairs={'atak:saiyan':{'atak:saiyan':t(5,5,0,8),'ki:saiyan':t(7,3,0)},'ki:saiyan':{'atak:saiyan':t(9,1,0),'ki:majin':t(0,10,0)}};
 const r={total:t(50,50,0),versus,pairs},clean=t(1,1,0);
 const j=judge(r,{total:clean});
 assert.deepEqual(j.unbeaten,['ki:saiyan']);
 assert.equal(j.first,80);
 assert.equal(j.ok,false);
 assert.equal(judge({...r,pairs:{}},{total:clean}).ok,true);
});

test('utrata życia na koniec rundy kończy przed limitem walkę, która bez niej jest remisem',async()=>{
 const f=await loadFighter('wytrzymalosc','saiyan',500),pair=duelPair(f,f,{after:true});
 const {after}=await loadEngines(100,{turnCurve:.25,fatigue:{from:6,pct:100},drain:{from:10,pct:1}});
 assert.notEqual(duel(after,pair,1,{maxRounds:30}).outcome,'draw');
});

test('rekomendowana utrata życia: 2% po 10. rundzie, koniec najpóźniej po 16.',async()=>{
 const x=drawVariants.find(v=>v.name==='bez mocniejszych ciosów, tylko utrata życia od 10. po 2%');
 const f=await loadFighter('wytrzymalosc','saiyan',500),pair=duelPair(f,f,{after:true});
 const fight=async engine=>(await loadEngines(100,engine)).after.simulateDuel(rule('hit'),rule('techniques'),{maxRounds:30},structuredClone(pair.player),structuredClone(pair.enemy),'pvp',seeded(1));
 const drained=await fight(x.engine),plain=await fight({...x.engine,drain:undefined});
 const at=(r,round)=>r.log.find(t=>t.round===round);
 assert.deepEqual(at(drained,10).vitals,at(plain,10).vitals);
 const second=at(plain,11).side==='player'?'enemy':'player';
 assert.ok(Math.abs(at(plain,11).vitals[second].hp-at(drained,11).vitals[second].hp-.02*drained.start[second].hp)<1);
 assert.ok(drained.rounds<=16);
});

test('[46a] malejące zyski z przedmiotów: statystyka rośnie najwyżej (1+M) razy, premia o mniej niż 100×M punktów',()=>{
 assert.equal(diminish(200,100,1),150);
 assert.ok(diminish(1e9,100,1)<200);
 assert.equal(diminish(100,0,1),50);
 assert.equal(diminish(80,100,1),80);
 assert.deepEqual(diminish({a:{b:300},list:[1]},{a:{b:100},list:[1]},2),{a:{b:200},list:[1]});
});
