import test from 'node:test';
import assert from 'node:assert/strict';
import {initialManualTower,placeFloor,advanceManualTower,manualTowerInput,manualTowerTickMs,telegraphMs,dropTowerForm,mergeEffects,manualTowerView} from '../src/battle/manual-high-tower.mjs';
import {chooseLoadout} from '../src/battle/manual-tower-session.mjs';
import {legacyHighTowerRules,validateHighTowerRules} from '../src/content/high-tower-rules.mjs';

const combat={normalCritPct:120,techniqueCritPct:200,dodgeThreshold:1000000,speedPerDodgePct:10000,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const techniques={kiAttackFactor:0,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const clock={baseIntervalMs:3000,minimumIntervalMs:600,speedReductionCap:.5,speedReductionScale:100,regenMs:60000};
const hero=()=>({hp:1000,maxHp:1000,ki:100,maxKi:100,attack:100,speed:0,attackSpeedPct:0,greenUntil:0,nextWaveAt:0,waveEnabled:false,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0});
const foe=()=>({id:'a',name:'Strażnik',level:50,hp:10000,max:10000,speed:0,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null});
function fight(charged){
 const h=hero(),s=initialManualTower(1);placeFloor(s,[foe()]);s.position=s.foes[0].z-40;
 s.slots=charged?[{id:'x',name:'x',cost:10,readyAt:0},null,null,null]:[null,null,null,null];
 const ctx={at:0,combat,techniques,clock,regen:{},random:()=>.99,monsterReductionPct:0,bossReductionPct:0,nextFloor:()=>null,applyForm:()=>{},
  slots:charged?[{id:'x',cost:10,baseDamage:200,cooldownMs:1000,effects:{charge:{turns:3}}}]:[],outgoing:()=>hit,incoming:()=>({...hit,attack:100})};
 const step=(input=0)=>{ctx.at+=manualTowerTickMs;return advanceManualTower(s,h,input,ctx);};
 // Pętla z limitem: błąd silnika ma dać czerwony test, nie zawieszenie.
 const until=(done,input=0)=>{for(let i=0;!done();i++){assert.ok(i<1000,'silnik nie doszedł do oczekiwanego stanu');step(input);}};
 return {h,s,ctx,step,until};
}

test('[52a] atak wroga jest zapowiedziany, a odskok w oknie chroni',()=>{
 for(const dodge of [false,true]){
  const {h,s,step,until}=fight(false);
  until(()=>s.foes[0].strikeAt!==null);
  assert.equal(h.hp,1000);
  for(let ms=manualTowerTickMs;ms<telegraphMs-200;ms+=manualTowerTickMs)step();
  until(()=>s.foes[0].strikeAt===null,dodge?manualTowerInput.dodge:0);
  assert.equal(h.hp<1000,!dodge);
 }
});

test('[52a] trafienie przerywa ładowanie techniki',()=>{
 const {h,s,step,until}=fight(true);
 step(manualTowerInput.technique);
 assert.ok(s.charge);assert.equal(h.ki,90);
 until(()=>h.hp<1000);
 assert.equal(s.charge,null);assert.equal(h.charge,undefined);
});

test('[52a] zasady Wieży: domyślnie 2 skrzynie ręcznie, 1 automatycznie, zła liczba pięter odrzucona',()=>{
 const rules=legacyHighTowerRules();
 assert.deepEqual([rules.manualChests,rules.autoChests],[2,1]);
 validateHighTowerRules(rules);
 assert.throws(()=>validateHighTowerRules({...rules,floors:0}));
});

test('[52a] ta sama technika w dwóch slotach jest odrzucana',()=>{
 const owned=[{id:'a'},{id:'b'}];
 assert.throws(()=>chooseLoadout({techniques:['a','a',null,null],form:null},owned,[]),/invalid_request/);
 assert.equal(chooseLoadout({techniques:['a','b',null,null],form:null},owned,[]).techniques.length,4);
});

test('[52a] Przemiana: koszt utrzymania gasi formę przy braku KI, a zebrane obrażenia wracają na jej koniec',()=>{
 for(const [upkeep,ki,alive] of [[50,100,true],[50,10,false]]){
  const {h,s,ctx,step}=fight(false);
  h.ki=ki;s.form={turns:5,total:5,damagePct:0};s.formShield=0;s.formOption={effects:{kiUpkeep:{pct:upkeep},endRelease:{pct:100}}};h.formDamage=300;
  step(manualTowerInput.attack);
  assert.equal(!!s.form,alive);
  if(alive)assert.equal(h.ki,ki-50);
  else assert.ok(s.foes[0].hp<=10000-300-1,'oddane obrażenia i zwykły cios');
  assert.ok(ctx.at>0);
 }
});

test('[52a] przerwanie z Przemianą wraca do HP bez formy',()=>{
 const h={hp:1500,maxHp:2000},s={form:{},formOption:{effects:{maxHp:{pct:100}}}};
 dropTowerForm(s,h);
 assert.deepEqual([h.hp,h.maxHp,s.form],[750,1000,null]);
});

test('[52a] Przemiana nie osłabia formy PvM',()=>{
 const merged=mergeEffects({dodge:{chancePct:30},vulnerable:{pct:10}},{dodge:{chancePct:10},vulnerable:{pct:40},guard:{pct:5}});
 assert.deepEqual(merged,{dodge:{chancePct:30},vulnerable:{pct:10},guard:{pct:5}});
});

test('[52a] drugiego ładowania nie da się zacząć, a ładowanie przechodzi na następne piętro',()=>{
 const {h,s,ctx,step}=fight(true);
 ctx.incoming=()=>({...hit,attack:0});
 s.slots[1]={id:'y',name:'y',cost:10,readyAt:0};ctx.slots[1]={...ctx.slots[0],id:'y'};
 step(manualTowerInput.technique);
 const charge=s.charge;
 assert.ok(charge);
 for(let i=0;i<200;i++)step(manualTowerInput.technique<<1);
 assert.deepEqual([s.charge.id,h.ki],['x',90]);
 placeFloor(s,[foe()]);
 assert.equal(s.charge,charge);
 assert.equal(h.charge.id,'x');
});

test('[52a] wróg trafiany z dystansu podchodzi i atakuje',()=>{
 const {s,step,until}=fight(false);
 s.position=s.foes[0].z-150;
 step();
 until(()=>s.foes[0].strikeAt!==null);
 assert.ok(s.foes[0].z-s.position<=48);
});

test('[52] koszt Przemiany w widoku rośnie z każdym użyciem, tak jak liczy go serwer',()=>{
 const s=initialManualTower(1);s.formOption={id:'ssj',name:'x',costKi:100,backlash:1.5};
 for(const [uses,cost] of [[0,100],[1,150],[2,225]]){s.formUses=uses;assert.equal(manualTowerView(s,0).form.cost,cost);}
});
