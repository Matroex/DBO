// Id z panelu admina równe nazwie z Object.prototype (np. „constructor”) nie może trafiać w prototyp mapy.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';
import {rollAttempts} from '../src/character/fishing-rolls.mjs';
import {formPoolView} from '../src/character/technique-upgrade.mjs';
import {starterDeck} from '../src/content/card-rules.mjs';
import {knowledgeEntries} from '../src/content/knowledge-bonuses.mjs';
import {buildBonuses} from '../src/content/knowledge-bonus-index.mjs';

const id='constructor';
const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2};
const worldHit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const t={kiAttackFactor:.01,intelligenceReductionFactor:.00001,maxIntelligenceReduction:.5,cooldownRounds:13};
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReductionPct:0};
const fighter=()=>({hp:500,ki:100,attack:100,armor:0,speed:100,intelligence:0,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedChancePct:0,bleedResistancePct:0,stunTurns:0,bleedTurns:0,bleedDamage:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{}});
const turn=(a,move,round=1)=>resolveTurn(r,t,a,fighter(),move,round,'pvm',()=>0);

test('technika o id „constructor” odpala się w walce turowej',()=>{
 const x=turn(fighter(),{kind:'technique',id,cost:30,baseDamage:150});
 assert.equal(x.actor.ki,70);
 assert.equal(x.actor.lastTechniqueRound[id],1);
});

test('przemiana i zbieranie o id „constructor” działają',()=>{
 const form=turn(fighter(),{kind:'transformation',id,costKi:10,costHpPct:0,damagePct:20,durationTurns:3,cooldownRounds:5,backlash:2});
 assert.equal(form.actor.ki,90);
 const gather=turn(fighter(),{kind:'gather',id,bonusPct:25,cooldownRounds:3});
 assert.equal(gather.actor.gathered[id],25);
});

const hero=definition=>({ki:100,techniqueId:id,nextWaveAt:0,waveEnabled:true,waveDefinition:definition,gathered:{inna:0},gatheredAt:{inna:0},attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0});
const strike=h=>heroWorldAttack(r,t,h,[{hp:1000,max:1000,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null}],0,()=>worldHit,()=>.5,{boss:false,guardian:false,storySoldier:false});

test('technika o id „constructor” zbiera i strzela w walce ze światem',()=>{
 const gathering=hero({cost:30,baseDamage:50,effects:{gather:{bonusPct:25,cooldownRounds:3}}});
 assert.equal(strike(gathering).action,'gather');
 assert.equal(gathering.gathered[id],25);
 const firing=hero({cost:30,baseDamage:50});
 assert.equal(strike(firing).wave,true);
 assert.equal(firing.ki,70);
});

test('złowiona ryba o id „constructor” liczy się jako sztuka',()=>{
 const session={catchPct:100,rarePct:0,fish:[{rawId:id,weight:1}],shellId:'muszla'};
 const {state}=rollAttempts(session,{processed:0,luck:0,baits:[{itemId:'robak',count:2,catchPct:0,rarePct:0}],loot:{}},2,()=>.5);
 assert.equal(state.loot[id],2);
});

test('pula formy z cząsteczką o id „constructor” bez zapasu pokazuje brak cząsteczek',()=>{
 const pool={name:'Pula',prices:[{toLevel:10,cost:5}],bonuses:[{id:'formDamagePct',name:'Obrażenia',step:1,maxLevel:10}]};
 const view=formPoolView(pool,{poolCurrency:id},{},{});
 assert.equal(view.bonuses[0].cost,5);
 assert.equal(view.bonuses[0].reason,'insufficient_particles');
});

test('talia startowa liczy kartę o id „constructor”',()=>{
 const cards=[id,...Array.from({length:12},(_,i)=>'karta'+i)].map(cardId=>({id:cardId,color:'red',rarity:'common',cost:1,text:''}));
 const deck=starterDeck({cards},'red');
 for(const n of Object.values(deck))assert.equal(typeof n,'number');
});

test('wiedza: efekt i przedmiot o id „constructor” nie czytają prototypu',()=>{
 const own=knowledgeEntries({},[id]),plain=knowledgeEntries({},['ryba']);
 assert.deepEqual(own.map(e=>e.name),plain.map(e=>e.name));
 const items=new Map([[id,{slot:'zbroja',base:{}}]]);
 assert.doesNotThrow(()=>buildBonuses({items,listed:new Set([id]),rule:new Map([['sign_bonuses',{}]]),planRules:null,settings:{},nameOf:x=>x,slotLabel:x=>x}));
});
