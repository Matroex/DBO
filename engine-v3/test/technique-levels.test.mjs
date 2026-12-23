import test from 'node:test';
import assert from 'node:assert/strict';
import {validateTechniqueDefinition,techniqueAtLevel,ownedTechniques} from '../src/character/technique-catalog.mjs';
import {resolveOwnedTechniqueMoves,resolveKiCosts} from '../src/battle/duel-techniques.mjs';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';
import {shotFactors} from '../dist/domain/techniques.js';
import {toForm,toData,formField} from '../src/client/technique-form.mjs';
import {towerCast} from '../src/battle/power-tower.mjs';
import {resolveCombatLayout,dropLockedTechniques} from '../src/battle/combat-layout.mjs';
const races=['saiyan','ziemianin','demon-mrozu','nameczanin','majin'];
const level=(i)=>({costKi:10*(i+1),baseDamage:100*(i+1),cooldownMs:1000*(i+1),cooldownRounds:i,durationRounds:i+1});
const def=extra=>({id:'t1',name:'T',cost:10,baseDamage:100,levels:Array.from({length:5},(_,i)=>level(i)),...extra});
const field=data=>{try{validateTechniqueDefinition(data,'t1');}catch(e){return e.details?.field;}return null;};

test('błąd definicji wskazuje pole',()=>{
 assert.equal(field(def({name:''})),'name');
 assert.equal(field(def({races:[]})),'races');
 assert.equal(field(def({races:['elf']})),'races');
 const bad=def();bad.levels[2].baseDamage=-1;assert.equal(field(bad),'levels.2.baseDamage');
 const both=def();both.levels[1].costKiPct=5;assert.equal(field(both),'levels.1.costKi');
 assert.equal(field(def({levels:[level(0)]})),'levels');
 assert.equal(field(def({upgrades:[{to:2,gold:-1,kiStat:0,level:1}]})),'upgrades.0.gold');
});

test('wartości techniki biorą się z wiersza poziomu, w walce turowej i na mapie',()=>{
 const t=techniqueAtLevel({...validateTechniqueDefinition(def(),'t1'),level:3});
 assert.deepEqual([t.cost,t.baseDamage,t.cooldownMs,t.cooldownRounds,t.durationRounds],[30,300,3000,2,3]);
 const pct=def();pct.levels=pct.levels.map(({costKi,...l})=>({...l,costKiPct:25}));
 const owned=[techniqueAtLevel({...validateTechniqueDefinition(pct,'t1'),level:1})];
 const moves=resolveKiCosts(resolveOwnedTechniqueMoves([{kind:'technique',id:'t1'}],owned),2001);
 assert.equal(moves[0].cost,500);assert.equal('costKiPct' in moves[0],false);
});

test('rasy techniki: jedna, kilka albo wszystkie, dla 5 ras',()=>{
 const rows=[{technique_id:'t1',level:1,data:def({races:['nameczanin','majin']})},{technique_id:'all',level:1,data:def({id:'all'})},
  {technique_id:'dzialo_ki',level:1,data:{id:'dzialo_ki',name:'D',cost:100,baseDamage:100}}];
 for(const raceId of races){
  const ids=ownedTechniques(rows,{raceId}).map(t=>t.id);
  assert.equal(ids.includes('all'),true,raceId);
  assert.equal(ids.includes('t1'),['nameczanin','majin'].includes(raceId),raceId);
  assert.equal(ids.includes('dzialo_ki'),raceId==='demon-mrozu',raceId);
 }
});

test('brak pocisków to jeden pocisk, także dla Działa KI; boss Wieży bierze serię z tabeli',()=>{
 assert.deepEqual(shotFactors(undefined),[1]);
 const rules={kiAttackFactor:1,intelligenceReductionFactor:0,maxIntelligenceReduction:0,cooldownRounds:13};
 const shots=definition=>towerCast(rules,{},{stats:{ki:1},intelligence:0},{id:'dzialo_ki',level:5,powerPct:100},{attack:0},[],definition).shots.length;
 const cannon={id:'dzialo_ki',cost:100,baseDamage:100};
 assert.equal(shots(cannon),7);
 assert.equal(shots({...cannon,levels:Array.from({length:5},()=>level(0))}),1);
});

test('zapisana technika, której nie można już użyć, to zwykły atak',()=>{
 const moves=['tech:t1','tech:t2',...Array(19).fill(null)];
 const owned=[{id:'t2'}];
 assert.deepEqual(resolveCombatLayout(dropLockedTechniques(moves,owned),{},owned).slice(0,2),[{kind:'normal'},{kind:'technique',id:'t2'}]);
});

test('błąd w kopii poziomu 1 wskazuje pole tabeli, a pusty wybór ras nie znaczy „wszystkie”',()=>{
 for(const [key,value,target] of [['costKi',-1,'levels.0.costKi'],['baseDamage',-1,'levels.0.baseDamage'],['cooldownMs',-1,'levels.0.cooldownMs'],['cooldownRounds',-1,'levels.0.cooldownRounds']]){
  const form=toForm({id:'t1',name:'T',cost:10,baseDamage:100});form.active[0][key]=value;
  assert.equal(formField(field(toData(form))),target,key);
 }
 const form=toForm({id:'t1',name:'T',cost:10,baseDamage:100});
 assert.equal(field(toData(form)),null);
 form.allRaces=false;
 assert.equal(field(toData(form)),'races');
});

test('na mapie „jeden cel” i współczynnik KI z definicji',()=>{
 const enemy=()=>({hp:1e9,max:1e9,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0});
 const results=definition=>{
  const hero={ki:100,nextWaveAt:0,waveEnabled:true,techniqueId:'t1',waveDefinition:definition,attack:1,techniquePvm:0,techniqueKi:1000,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};
  const input={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:true,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
  return heroWorldAttack({normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1e6,speedPerDodgePct:1e4,techniqueArmorPct:20,minimumDamagePct:10,armorDivisor:2},
   {kiAttackFactor:0.01,intelligenceReductionFactor:0,maxIntelligenceReduction:0,cooldownRounds:13},hero,[enemy(),enemy()],1,()=>({...input}),()=>0.5,{boss:false,storySoldier:true,guardian:false}).results;
 };
 assert.equal(results({cost:1,baseDamage:100,singleTarget:false}).length,2);
 const one=results({cost:1,baseDamage:100,singleTarget:true,kiAttackFactor:1,shots:3});
 assert.equal(one.length,3);assert.ok(Math.abs(one[0].actual-1100/3)<1e-6);
});
