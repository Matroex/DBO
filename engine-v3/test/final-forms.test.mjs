// [43b] Formy finalne: efekty PvP (2 ciosy, blokada nieboskich ataków, premia rosnąca, oddanie obrażeń) i wybór formy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn} from '../dist/domain/turn.js';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
import {toForm,toData} from '../src/client/technique-form.mjs';
import {describeEffects} from '../src/client/technique-effects.mjs';

const r={normalCritPct:200,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=(over={})=>({hp:1e6,ki:1000,maxHp:1e6,maxKi:1000,attack:100,armor:0,speed:100,strength:100,endurance:50,intelligence:40,kiStat:30,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const form=(effects,over={})=>({kind:'transformation',id:'f',costKi:0,costHpPct:0,damagePct:0,durationTurns:3,cooldownRounds:15,backlash:1,effects,...over});
const normal={kind:'normal'};
const turn=(a,d,m=normal,round=1,random=()=>0.5)=>resolveTurn(r,t,a,d,m,round,'pvp',random);
const hits=x=>x.events.filter(e=>e.kind==='hit'||e.kind==='technique').map(e=>Math.round(e.damage));
const activate=(effects,over={},a=fighter(),d=fighter())=>{const x=turn(a,d,form(effects,over));return [x.actor,x.target];};

test('SSB Kaioken: każdy zwykły atak to 2 pełne ciosy, każdy krytuje osobno',()=>{
 let [a,d]=activate({basicSeries:{chancePct:100,shots:2,perTenThousand:0,limit:2}},{},fighter({strength:1e9,normal:{...hit,criticalChancePct:50}}));
 const rolls=[.9,.9,.1,.9,.1];let i=0;
 const x=turn(a,d,normal,2,()=>rolls[i++]??.9);
 assert.equal(hits(x).length,2);
 assert.equal(new Set(x.events.filter(e=>e.kind==='hit').map(e=>e.critical)).size,2,'jeden cios krytyczny, drugi nie');
});

test('Perfect SSB: nieboskie ataki nie trafiają i nie nakładają efektów, boskie tak; po 3 turach koniec',()=>{
 let [perfect,foe]=activate({blockNonDivine:{},divine:{}});
 const tech={kind:'technique',id:'x',cost:0,baseDamage:500,effects:{stun:{chancePct:100}},durationRounds:3};
 let x=turn(foe,perfect,tech,2,()=>0);
 assert.deepEqual([hits(x),x.events.some(e=>e.kind==='blocked'),x.target.hp,x.target.stunTurns],[[],true,1e6,0]);
 const [divine]=activate({divine:{}});
 assert.deepEqual(hits(turn(divine,perfect,normal,2)),[100]);
 for(let round=2;round<=4;round++)perfect=turn(perfect,foe,normal,round).actor;
 assert.deepEqual(hits(turn(foe,perfect,normal,5)),[100]);
});

test('premia rosnąca: +3% za każdą turę formy, od następnej po włączeniu',()=>{
 let [a,d]=activate({ramp:{pct:3}},{durationTurns:3});
 const seen=[];
 for(let round=2;round<=5;round++){const x=turn(a,d,normal,round);seen.push(hits(x)[0]);a=x.actor;d=x.target;}
 assert.deepEqual(seen,[103,106,109,100]);
});

test('oddanie obrażeń: zebrane przez formę wracają jednym atakiem w jej ostatniej turze, ogłuszenie jej nie skraca',()=>{
 let [a,d]=activate({endRelease:{pct:100}},{durationTurns:2});
 const foeHit=round=>{const x=turn(d,a,normal,round);d=x.actor;a=x.target;};
 const mine=round=>{const x=turn(a,d,normal,round);a=x.actor;d=x.target;return x;};
 foeHit(1);assert.deepEqual(hits(mine(2)),[100]);
 foeHit(2);a={...a,stunTurns:1};assert.deepEqual(hits(mine(3)),[]);
 foeHit(3);
 const last=mine(4);
 assert.deepEqual(hits(last),[100,300]);
 assert.equal(last.events.at(-1).counter,true);
 foeHit(4);assert.deepEqual(hits(mine(5)),[100],'poza formą nic się nie zbiera');
});

test('oddane obrażenia nieboskiej formy też blokuje Perfect SSB',()=>{
 let [ego]=activate({endRelease:{pct:100}},{durationTurns:1});
 const [perfect,]=activate({blockNonDivine:{},divine:{}});
 ego={...ego,formDamage:500};
 const x=turn(ego,perfect,normal,2);
 assert.deepEqual([x.target.hp,x.events.filter(e=>e.counter).map(e=>e.damage)],[1e6,[0]]);
});

const level={costKi:0,costHpPct:0,statMultiplier:35,damagePct:0,durationMinutes:60,durationRounds:3,cooldownRounds:15,backlashMultiplier:1,effects:{blockNonDivine:{},ramp:{pct:3},endRelease:{pct:100}}};
const def=(formId,over={})=>({id:'x',name:'X',cost:0,baseDamage:0,cooldownMs:0,kind:'transformation',formId,levels:Array.from({length:5},()=>level),...over});

test('boskość ruchu wynika z wyglądu formy',()=>{
 const move=formId=>resolveOwnedTechniqueMoves([{kind:'technique',id:'x'}],[{...def(formId),current:level}])[0];
 for(const id of ['ssj-god','ssjb','ssjb-kaioken','ssjb-perfect','ultra-instinct'])assert.ok(move(id).effects.divine,id);
 for(const id of ['ssj4','ultra-ego','beast'])assert.equal(move(id).effects.divine,undefined,id);
});

test('kreator: nowe efekty i „zastępuje przemianę” zapisują się i mają opis',()=>{
 const data=validateTechniqueDefinition(def('ssjb-perfect',{replaces:'ssjb',upgrades:[]}),'x');
 assert.deepEqual(validateTechniqueDefinition(toData(toForm(data)),'x'),data);
 assert.throws(()=>validateTechniqueDefinition(def('ssjb',{replaces:'x'}),'x'),/invalid_technique_definition/);
 assert.deepEqual(describeEffects(level.effects),['Blokada nieboskich ataków','Premia rosnąca z każdą turą: 3%','Oddanie obrażeń na koniec formy: 100%']);
});

test('po wygaśnięciu boskiej formy atak jest blokowany',()=>{
 let [divine]=activate({divine:{}},{durationTurns:1});
 const [perfect]=activate({blockNonDivine:{},divine:{}});
 const last=turn(divine,perfect,normal,2);
 assert.deepEqual(hits(last),[100],'w ostatniej turze formy jeszcze przechodzi');
 const after=turn(last.actor,last.target,normal,3);
 assert.deepEqual([hits(after),after.events.some(e=>e.kind==='blocked')],[[],true]);
});

test('oddane obrażenia nie dobijają przeciwnika w turze, w której wstał; wracają później',()=>{
 let [ego]=activate({endRelease:{pct:100}},{durationTurns:1});
 let [buu]=activate({revive:{pct:50}});
 ego={...ego,formDamage:6e5};buu={...buu,hp:50};
 const x=turn(ego,buu,normal,2);
 assert.deepEqual([hits(x),x.target.hp,x.actor.formDamage],[[50],5e5,6e5]);
 const y=turn(x.actor,x.target,normal,3);
 assert.deepEqual(hits(y),[100,5e5-100]);
 assert.equal(y.actor.formDamage,undefined);
});
