// [b] Boska technika: formuła z Boskiej KI, premie form, boski atak przez Perfect SSB.
import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {ownedTechniques} from '../src/character/technique-catalog.mjs';
import {withDivineTechniqueBonus} from '../src/character/transformations.mjs';
import {validateStudioDefinition} from '../src/content/studio-validators.mjs';
import {ContentStudioRepository} from '../src/content/studio-repository.mjs';

const r={normalCritPct:200,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:0,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=(over={})=>({hp:1e6,ki:1000,maxHp:1e6,maxKi:1000,attack:100,armor:0,speed:100,strength:100,endurance:50,intelligence:40,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const wave=(over={})=>({kind:'technique',id:'fala',cost:0,baseDamage:1000,...over});
const damage=x=>x.events.filter(e=>e.kind==='technique').map(e=>Math.round(e.damage));
const shoot=(a,d,move,mode='pvp')=>resolveTurn(r,t,a,d,move,2,mode,()=>0.5);
const buffed=effects=>fighter({buffTurns:3,formTurns:3,buffEffects:effects});

test('forma wzmacnia tylko Boską technikę: SSJ God 10–50%, SSJ Blue 20–100%, Kaioken i Perfect SSB 100%',()=>{
 const shot=(formId,level,divine)=>damage(shoot(buffed(withDivineTechniqueBonus(formId,level,{divine:{}})),fighter(),wave({divine})))[0];
 assert.deepEqual([1,2,3,4,5].map(n=>shot('ssj-god',n,true)),[1100,1200,1300,1400,1500]);
 assert.deepEqual([1,2,3,4,5].map(n=>shot('ssjb',n,true)),[1200,1400,1600,1800,2000]);
 for(const formId of ['ssjb-kaioken','ssjb-perfect'])assert.equal(shot(formId,1,true),2000,formId);
 assert.equal(shot('ssjb-perfect',1,false),1000);
 assert.equal(shot('ssj3',5,true),1000);
 // PvM: forma włączona stale (passive).
 assert.equal(damage(shoot(fighter({passive:withDivineTechniqueBonus('ssjb',5,undefined)}),fighter(),wave({divine:true}),'pvm'))[0],2000);
});

test('Perfect SSB: Boska technika trafia bez boskiej formy, zwykła technika i cios nie',()=>{
 const perfect=buffed({blockNonDivine:{},divine:{}});
 assert.deepEqual(damage(shoot(fighter(),perfect,wave({divine:true}))),[1000]);
 assert.ok(shoot(fighter(),perfect,wave()).events.some(e=>e.kind==='blocked'));
 assert.ok(shoot(fighter(),perfect,{kind:'normal'}).events.some(e=>e.kind==='blocked'));
});

test('mapa PvM: forma wzmacnia falę, gdy jest Boska',()=>{
 const run=divine=>{
  const hero={ki:100,nextWaveAt:0,waveEnabled:true,techniqueId:'fala',waveDefinition:{cost:0,baseDamage:1000,...(divine?{divine:true}:{})},attack:1,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,passive:withDivineTechniqueBonus('ssj-god',5,undefined)};
  const enemy={hp:1e9,max:1e9,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null};
  return Math.round(heroWorldAttack(r,t,hero,[enemy],1,()=>hit,()=>0.5,{boss:false,storySoldier:true,guardian:false}).results[0].damage);
 };
 assert.equal(run(true),Math.round(run(false)*1.5));
});

test('katalog i ruch w walce: dopisek „Boska” i znacznik tylko przy wyniesionej technice bojowej',()=>{
 const level={costKi:0,baseDamage:100,cooldownMs:0,durationRounds:1};
 const row=(id,ascension)=>({technique_id:id,level:1,ascension,data:{id,name:'Fala',cost:0,baseDamage:100,levels:Array(5).fill(level)}});
 const owned=ownedTechniques([row('a','divine'),row('b',null)]);
 assert.deepEqual(owned.map(x=>[x.name,!!x.divine]),[['Fala (Boska)',true],['Fala',false]]);
 assert.deepEqual(resolveOwnedTechniqueMoves([{kind:'technique',id:'a'},{kind:'technique',id:'b'}],owned).map(m=>!!m.divine),[true,false]);
});

test('kreator: nagroda i edytowalny procent',()=>{
 const step=rewards=>({id:'w',name:'W',mapId:'centralForest',steps:[{mapId:'centralForest',dialog:'',button:'Dalej',requirement:'none',target:'',count:1,rewards}]});
 validateStudioDefinition('quest',step([{type:'technique-ascension',amount:1}]),'w');
 assert.throws(()=>validateStudioDefinition('quest',step([{type:'technique-ascension',amount:2}]),'w'));
 validateStudioDefinition('combat_rules',{divinePctPerPoint:0.5},'ascension');
 assert.throws(()=>validateStudioDefinition('combat_rules',{divinePctPerPoint:-1},'ascension'));
});

test('[b] kreator zapisuje regułę Wyniesienia do szkicu',async()=>{
 const repository=new ContentStudioRepository({connect:async()=>{throw Error('reached_database');}});
 await assert.rejects(repository.edit({revisionId:'00000000-0000-0000-0000-000000000000',kind:'combat_rules',id:'ascension',expectedData:{divinePctPerPoint:0.00001},data:{divinePctPerPoint:0.00002}}),/reached_database/);
});
