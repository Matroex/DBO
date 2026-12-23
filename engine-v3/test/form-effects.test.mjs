// [42a] Efekty przemian: walki turowe, mapa i zapis w kreatorze.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn,statBonus,basicSeriesHits,hurt} from '../dist/domain/turn.js';
import {simulateDuel} from '../dist/domain/duel.js';
import {heroWorldAttack,enemyWorldAttack} from '../dist/domain/world-attacks.js';
import {validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
import {effectList,effectDefaults,describeEffects} from '../src/client/technique-effects.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {storyEnemySnapshot} from '../src/battle/story-participants.mjs';

const r={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=(over={})=>({hp:1000,ki:1000,maxHp:1000,maxKi:1000,attack:100,armor:0,speed:100,strength:100,endurance:50,intelligence:40,kiStat:30,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const form=(effects,over={})=>({kind:'transformation',id:'f',costKi:0,costHpPct:0,damagePct:0,durationTurns:3,cooldownRounds:12,backlash:1,effects,...over});
const normal={kind:'normal'};
const turn=(a,d,m=normal,round=1,random=()=>0)=>resolveTurn(r,t,a,d,m,round,'pvp',random);
const damage=x=>x.events.filter(e=>e.kind==='hit'||e.kind==='technique').map(e=>Math.round(e.damage));
// Włącza formę i zwraca obie postacie po tym ruchu.
const activate=(effects,a=fighter(),d=fighter({hp:1e9,maxHp:1e9}),over={})=>{const x=turn(a,d,form(effects,over),1);return [x.actor,x.target];};

test('premia do statystyk: wszystkie, najsilniejsza, 3 najwyższe i wybrane sumują się',()=>{
 const values={strength:100,speed:10,endurance:50,intelligence:40,ki:30};
 assert.deepEqual(statBonus({statsAll:{pct:10}},values),{strength:10,speed:10,endurance:10,intelligence:10,ki:10});
 assert.deepEqual(statBonus({statStrongest:{pct:10}},values),{strength:10,speed:0,endurance:0,intelligence:0,ki:0});
 assert.deepEqual(statBonus({statTop3:{pct:10},statsSelected:{speedPct:5}},values),{strength:10,speed:5,endurance:10,intelligence:10,ki:0});
 // W walce: siła to atak, wytrzymałość to obrona; premia tylko przez czas formy.
 let [a,d]=activate({statsAll:{pct:100}},fighter(),fighter({hp:1e9,armor:100}),{durationTurns:1});
 assert.equal(a.formStats.strength,100);
 const x=turn(a,d,normal,2);assert.deepEqual(damage(x),[150]);
 assert.equal(x.actor.formStats,undefined);
 assert.deepEqual(damage(turn(x.actor,x.target,normal,3)),[50]);
 // Obrona z premią działa też w turze przeciwnika.
 [a]=activate({statsSelected:{endurancePct:100}},fighter({armor:100}));
 assert.deepEqual(damage(turn(fighter(),a,normal,2)),[10]);
});

test('większe maks. HP: dodane na czas formy, potem zabrane',()=>{
 let [a,d]=activate({maxHp:{pct:50}},fighter(),undefined,{durationTurns:1});
 assert.deepEqual([a.hp,a.maxHp],[1500,1500]);
 a=turn(a,d,normal,2).actor;
 assert.deepEqual([a.hp,a.maxHp],[1000,1000]);
});

test('wzmocnienie obrażeń: ataki i techniki osobno',()=>{
 const tech={kind:'technique',id:'x',cost:0,baseDamage:170,durationRounds:1};
 const passive={damageBoost:{attackPct:50,techniquePct:100}};
 assert.deepEqual(damage(turn(fighter({passive}),fighter())),[150]);
 assert.deepEqual(damage(turn(fighter({passive}),fighter(),tech)),[400]);
});

test('większe obrażenia otrzymywane',()=>{
 assert.deepEqual(damage(turn(fighter(),fighter({passive:{vulnerable:{pct:25}}}))),[125]);
});

test('koszt KI na turę: pobierany w turach formy, bez KI forma się kończy',()=>{
 let [a,d]=activate({kiUpkeep:{pct:40},damageBoost:{attackPct:100,techniquePct:0}},fighter(),undefined,{durationTurns:21});
 const seen=[];
 for(let round=2;round<=5;round++){const x=turn(a,d,normal,round);seen.push([x.actor.ki,damage(x)[0],x.events[0].kind]);a=x.actor;d=x.target;}
 assert.deepEqual(seen,[[600,200,'formUpkeep'],[200,200,'formUpkeep'],[200,100,'formEnd'],[200,100,'hit']]);
});

test('seria zwykłych ataków: każdy cios pełny, liczba z siły i wytrzymałości wroga, limit',()=>{
 const s={chancePct:50,shots:2,perTenThousand:1,limit:10};
 assert.equal(basicSeriesHits(s,30000,0),5);assert.equal(basicSeriesHits(s,0,90000),1);assert.equal(basicSeriesHits(s,1e9,0),10);
 assert.equal(basicSeriesHits({...s,limit:4},1e9,0),4);
 assert.deepEqual(damage(turn(fighter({passive:{basicSeries:s},strength:10050}),fighter())),[100,100,100]);
 assert.deepEqual(damage(turn(fighter({passive:{basicSeries:s}}),fighter(),normal,1,()=>0.9)),[100]);
});

test('dodatkowy zwykły atak',()=>{
 assert.deepEqual(damage(turn(fighter({passive:{extraAttack:{chancePct:100}}}),fighter())),[100,100]);
});

test('powrót do życia: raz na walkę i tylko przy aktywnej formie',()=>{
 let [a]=activate({revive:{pct:20}},fighter({hp:50}));
 let x=turn(fighter(),a,normal,2);
 assert.equal(x.target.hp,200);assert.equal(x.target.revived,true);assert.equal(x.events.at(-1).kind,'reviveTarget');
 x=turn(fighter({attack:500}),x.target,normal,3);assert.equal(x.target.hp,0);
 // Po wygaśnięciu formy już nie wraca.
 let [b,d]=activate({revive:{pct:20}},fighter({hp:50}),undefined,{durationTurns:1});
 b=turn(b,d,normal,2).actor;
 assert.equal(turn(fighter(),b,normal,3).target.hp,0);
 // W PvM przemiana jest włączona cały czas, więc działa.
 const passive=fighter({hp:50,passive:{revive:{pct:10}}});assert.equal(hurt(passive,80),50);assert.equal(passive.hp,100);
});

test('blokada innych przemian do końca walki',()=>{
 let [a,d]=activate({lockForms:{}},fighter(),undefined,{id:'god',durationTurns:1});
 for(const round of [2,3]){const x=turn(a,d,form({},{id:'other'}),round);assert.equal(x.events[0].kind,'hit');a=x.actor;d=x.target;}
 assert.equal(turn(a,d,form({},{id:'god'}),20).events[0].kind,'transformation');
});

test('przemiana z walki turowej w pojedynku: uczestnik ma siłę i wytrzymałość',()=>{
 const npc=storyEnemySnapshot({race:'saiyan',strength:30000,speed:1,endurance:7,intelligence:1,ki:1,attack:100,defense:0,hp:1000,maxKi:100});
 const p=buildDuelParticipant(npc,npc,[],{mode:'pvm'});
 assert.deepEqual([p.fighter.strength,p.fighter.endurance],[30000,7]);
 const boosted={...p,fighter:{...p.fighter,passive:{basicSeries:{chancePct:100,shots:2,perTenThousand:1,limit:10}}}};
 const battle=simulateDuel(r,t,{maxRounds:1},boosted,p,'pvp',()=>0.5);
 assert.equal(battle.log.find(l=>l.side==='player').events.filter(e=>e.kind==='hit').length,4);
});

const hero=(passive,over={})=>({hp:1000,maxHp:1000,ki:1000,maxKi:1000,nextWaveAt:0,waveEnabled:false,techniqueId:'x',attack:100,strength:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,passive,...over});
const enemy=()=>({id:'e',hp:10000,max:10000,speed:0,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,nextAttack:3000,rewarded:false});
const strike=(h,e=enemy())=>heroWorldAttack(r,t,h,[e],0,()=>({...hit,attack:100,endurance:0}),()=>0,{boss:false,storySoldier:false,guardian:false});
const actual=x=>x.results.map(h=>Math.round(h.actual));
const enemyHit=(h,attack=100)=>enemyWorldAttack(r,h,{...hit,attack},()=>0,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false});

test('mapa: wzmocnienie obrażeń, seria pełnych ciosów i dodatkowy atak',()=>{
 assert.deepEqual(actual(strike(hero({damageBoost:{attackPct:50,techniquePct:0}}))),[150]);
 assert.deepEqual(actual(strike(hero({basicSeries:{chancePct:100,shots:2,perTenThousand:1,limit:10}},{strength:10000}))),[100,100,100]);
 assert.deepEqual(actual(strike(hero({extraAttack:{chancePct:100}}))),[100,100]);
 // Po technice dodatkowy atak jest zwykły.
 const x=strike(hero({extraAttack:{chancePct:100},damageBoost:{attackPct:0,techniquePct:100}},{waveEnabled:true,waveDefinition:{cost:0,baseDamage:200,cooldownMs:1}}));
 assert.deepEqual(x.results.map(h=>[h.wave,Math.round(h.actual)]),[[true,400],[false,100]]);
});

test('mapa: większe obrażenia otrzymywane i powrót do życia raz na walkę',()=>{
 const h=hero({vulnerable:{pct:25}});enemyHit(h);assert.equal(h.hp,875);
 const dying=hero({revive:{pct:30}},{hp:10});
 assert.equal(enemyHit(dying).defeated,false);assert.equal(dying.hp,300);
 assert.equal(enemyHit(dying,1000).defeated,true);
});

const level=extra=>({costKi:0,costHpPct:0,statMultiplier:2,damagePct:0,durationMinutes:60,durationRounds:3,cooldownRounds:0,backlashMultiplier:1,...extra});
const definition=(effects,name)=>({id:'f',name:'F',cost:0,baseDamage:0,kind:'transformation',formId:'ssj',levels:Array.from({length:5},()=>level({[name]:effects}))});
const added=['statsAll','statStrongest','statTop3','statsSelected','maxHp','damageBoost','vulnerable','kiUpkeep','basicSeries','extraAttack','revive','lockForms'];

test('kreator: każdy efekt przechodzi walidację z domyślnymi wartościami; koszt i blokada tylko w PvP',()=>{
 const all=Object.fromEntries(added.map(id=>[id,effectDefaults(id,true)]));
 assert.ok(validateTechniqueDefinition(definition(all,'effects'),'f'));
 const pvm=effectList(true,true).map(e=>e.id);
 assert.deepEqual(added.filter(id=>!pvm.includes(id)),['kiUpkeep','lockForms']);
 assert.ok(validateTechniqueDefinition(definition(Object.fromEntries(added.filter(id=>pvm.includes(id)).map(id=>[id,effectDefaults(id,true)])),'pvmEffects'),'f'));
 assert.throws(()=>validateTechniqueDefinition(definition({kiUpkeep:{pct:10}},'pvmEffects'),'f'),/invalid_technique_definition/);
 assert.ok(!effectList(false).some(e=>added.includes(e.id)),'techniki bojowe ich nie dostają');
 assert.equal(effectDefaults('basicSeries',true).limit,10);
 const text=describeEffects({statsSelected:{strengthPct:10,speedPct:0,endurancePct:10,intelligencePct:0,kiPct:0},basicSeries:{chancePct:20,shots:2,perTenThousand:1,limit:10}});
 assert.deepEqual(text,['Premia do wybranych statystyk: siła +10%, wytrzymałość +10%','Szansa na serię zwykłych ataków: szansa 20%, ciosy: 2, ciosy za 10 000 różnicy: 1, limit ciosów: 10']);
});

test('maks. HP: ponowne włączenie i wygaśnięcie formy nie leczy',()=>{
 let a=fighter({hp:200}),d=fighter({hp:1e9,maxHp:1e9});
 for(const round of [1,3,5]){
  const x=turn(a,d,form({maxHp:{pct:50}},{durationTurns:2,cooldownRounds:0}),round);
  assert.deepEqual([x.actor.hp,x.actor.maxHp],[300,1500]);a=x.actor;d=x.target;
 }
 a=turn(turn(a,d,normal,6).actor,d,normal,7).actor;
 assert.deepEqual([a.hp,a.maxHp],[200,1000]);
});

test('koniec formy z braku KI zdejmuje też jej tarczę',()=>{
 const [a,d]=activate({shield:{pct:50},kiUpkeep:{pct:60}},fighter({ki:500}),undefined,{durationTurns:21});
 assert.equal(a.shield,500);
 const x=turn(a,d,normal,2);assert.equal(x.events[0].kind,'formEnd');assert.equal(x.actor.shield,0);
});

test('mapa: chybiona technika z dodatkowym ciosem nie odpala efektów techniki',()=>{
 const effects={stun:{chancePct:100},bleed:{damagePct:10},lifesteal:{pct:100},absorb:{pct:10,rounds:5}};
 const h=hero({extraAttack:{chancePct:100}},{hp:500,waveEnabled:true,waveDefinition:{cost:0,baseDamage:200,cooldownMs:1,durationRounds:2,effects}});
 const e=enemy();
 // Przeciwnik unika tylko techniki.
 const x=heroWorldAttack(r,t,h,[e],0,(_,technique)=>({...hit,attack:100,defenderSpeed:technique?1e9:0}),()=>0,{boss:false,storySoldier:false,guardian:false});
 assert.deepEqual(x.results.map(y=>[y.wave,y.dodged]),[[true,true],[false,false]]);
 assert.equal(e.fx,undefined);assert.equal(h.hp,500);assert.equal(h.absorbed,undefined);
});

test('powrót do życia przerywa resztę ataku: serię i dodatkowy cios',()=>{
 const passive={basicSeries:{chancePct:100,shots:3,perTenThousand:0,limit:3},extraAttack:{chancePct:100}};
 const x=turn(fighter({attack:500,passive}),fighter({hp:400,passive:{revive:{pct:20}}}));
 assert.equal(x.target.hp,200);assert.equal(damage(x).length,1);
});

test('zmiana formy zdejmuje tarczę starej',()=>{
 const [a,d]=activate({shield:{pct:50}},fighter(),undefined,{durationTurns:21});
 assert.equal(a.shield,500);
 assert.equal(turn(a,d,form({},{id:'other'}),2).actor.shield,0);
});
