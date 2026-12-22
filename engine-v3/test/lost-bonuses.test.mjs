import test from 'node:test';
import assert from 'node:assert/strict';
import {quotePlanOperation,resolvePlanOperation,lostBonusesOf} from '../src/inventory/plan-rules.mjs';
import {resolveStoredPlans,planRollBounds,planBonusCatalog} from '../src/battle/stored-plans.mjs';
import {pvpPools,lostPool,lostBonusSpec,races} from '../src/battle/plan-pools.mjs';
// Deterministyczne losowania: ciąg liczb z [0,1).
const seq=(...n)=>{let i=0;return()=>n[i++%n.length];};
const sweep=()=>{let i=0;return()=>((i++*0.6180339887)%1);};
const pvp=(slot,attributes={})=>({id:'pvp-100-'+slot,slot,category:'pvp',attributes});
const pvm=(slot,attributes={})=>({id:'pvm-'+slot,slot,attributes});
const pvmOnly=['expBonusPct','bossDailyLimit','doublePvmExpPct'];

test('Bonusy 5–7: szansa kowalska ma wagę 1, pozostałe 5 na zwoju i kamieniu',()=>{
 for(const make of [pvm,pvp]){
  for(const source of ['lost-enhancement-scroll','lost-change-stone']){
   const stone=source==='lost-change-stone';
   const item=make('rekawice',{lost:stone?[['hp',10000],['defense',5000],['critChance',15]]:[]});
   const {pool}=quotePlanOperation(item,source);
   const total=5*(pool.length-1)+1,counts=new Map();
   for(let i=0;i<total;i++){
    const lost=resolvePlanOperation(item,source,seq((i+.5)/total,0,0,0,0,0)).attributes.lost;
    assert.equal(new Set(lost.map(r=>r[0])).size,stone?3:1);
    const [key,value]=lost[0];
    if(key==='upgradeChancePct')assert.equal(value,15);
    counts.set(key,(counts.get(key)??0)+1);
   }
   for(const key of pool)assert.equal(counts.get(key),key==='upgradeChancePct'?1:5);
  }
 }
});

test('Saiyan należy do losowania bonusów ras i ma etykiety',()=>{
 assert.equal(races.length,5);
 for(const prefix of ['raceDamage_','raceReduction_','fixed_raceDamage_'])assert.ok(Object.hasOwn(planBonusCatalog(),prefix+'saiyan'),prefix);
 const {planBonuses}=resolveStoredPlans({},'bron',{plans:[['raceDamage_saiyan',7,0]]},'x');
 assert.deepEqual(planBonuses,[['raceDamage_saiyan',7,0]]);
 const stats=resolveStoredPlans({},'bron',{plans:[['raceDamage_saiyan',7,0],['raceReduction_saiyan',3,0]]},'x');
 assert.equal(stats.raceDamage_saiyan,7);assert.equal(stats.raceReduction_saiyan,3);
 // Pula PvM (domyślna) też zawiera Saiyana.
 assert.ok(quotePlanOperation(pvm('bron'),'reinforcement-plans').pool.includes('raceDamage_saiyan'));
 assert.ok(quotePlanOperation(pvm('pas'),'reinforcement-plans').pool.includes('raceReduction_saiyan'));
});

test('pule PvP: każdy klucz istnieje, zakresy mieszczą się w limitach, brak bonusów tylko-PvM',()=>{
 assert.deepEqual(Object.keys(pvpPools).sort(),['bron','buty','kolczyki','naszyjnik','opaska','pas','pierscien','rekawice','zbroja']);
 for(const [slot,pool] of Object.entries(pvpPools)){
  assert.equal(new Set(pool.map(b=>b[0])).size,pool.length,slot+' bez powtórzeń');
  for(const [key,min,max] of pool){
   assert.doesNotThrow(()=>planRollBounds(key),slot+' '+key);
   assert.ok(min>=1&&max>=min,slot+' '+key);
   assert.ok(!['mobExpPct','doublePvmExpPct','dropChancePct','bossRespawnMinutes','pvmAttackPct','moveSpeedPct','gloryBonus','spiritualPointChancePct','doubleMobDropChance',...pvmOnly].includes(key),slot+' '+key+' to bonus PvM');
  }
 }
 const keys=slot=>pvpPools[slot].map(b=>b[0]);
 assert.deepEqual(keys('naszyjnik').filter(k=>k.endsWith('Pct')&&/^(strength|speed|endurance|intelligence|ki)Pct$/.test(k)).length,5);
 assert.ok(keys('opaska').includes('raceReduction_saiyan'));assert.ok(keys('bron').includes('raceDamage_saiyan'));
 assert.ok(keys('pierscien').includes('raceDamage_saiyan'));assert.ok(!keys('pierscien').includes('raceReduction_saiyan'));
 assert.deepEqual(pvpPools.zbroja.find(b=>b[0]==='defensePct'),['defensePct',1,20]);
 assert.deepEqual(pvpPools.pas.find(b=>b[0]==='defensePct'),['defensePct',1,10]);
 assert.deepEqual(pvpPools.pierscien.find(b=>b[0]==='raceDamage_earthling'),['raceDamage_earthling',1,5]);
});

test('zwój na przedmiocie PvP losuje z puli PvP, a na PvM z puli PvM',()=>{
 for(const slot of Object.keys(pvpPools)){
  const q=quotePlanOperation(pvp(slot),'reinforcement-plans');
  assert.deepEqual(q.pool,pvpPools[slot].map(b=>b[0]),slot);
  assert.notDeepEqual(q.pool,quotePlanOperation(pvm(slot),'reinforcement-plans').pool,slot);
 }
 assert.ok(quotePlanOperation(pvm('pierscien'),'reinforcement-plans').pool.includes('mobExpPct'));
 assert.ok(!quotePlanOperation(pvp('pierscien'),'reinforcement-plans').pool.includes('mobExpPct'));
});

test('zwój PvP: wartości w zakresie slotu, bez powtórzeń, szanse 100/80/70/50 i limit 4',()=>{
 for(const slot of Object.keys(pvpPools)){
  const random=sweep();
  for(let run=0;run<60;run++){
   let item=pvp(slot);
   for(let n=0;n<4;n++){
    assert.equal(quotePlanOperation(item,'reinforcement-plans').chance,[100,80,70,50][n]);
    const out=resolvePlanOperation(item,'reinforcement-plans',n?()=>0:random);
    // pierwszy rzut używa losowania także na szansę (100% nie sprawdza), kolejne wymuszamy na sukces
    const roll=out.attributes.plans.at(-1),spec=pvpPools[slot].find(b=>b[0]===roll[0]);
    assert.ok(spec,slot+' '+roll[0]);
    assert.ok(roll[1]>=spec[1]&&roll[1]<=spec[2],slot+' '+roll[0]+' '+roll[1]);
    item={...item,attributes:out.attributes};
   }
   assert.equal(new Set(item.attributes.plans.map(r=>r[0])).size,4);
   assert.equal(quotePlanOperation(item,'reinforcement-plans'),null);
  }
 }
});

test('zwój zmiany na PvP losuje od nowa z puli PvP, zachowując liczbę bonusów',()=>{
 const old=pvp('pas',{plans:[['mobExpPct',5,0],['dropChancePct',1,0],['defense',100,0]]});
 const out=resolvePlanOperation(old,'change-scroll',sweep());
 assert.equal(out.attributes.plans.length,3);
 for(const [key] of out.attributes.plans)assert.ok(pvpPools.pas.some(b=>b[0]===key),key);
 // starsze bonusy PvM nadal się liczą, dopóki nie zostaną przelosowane
 assert.equal(resolveStoredPlans({},'pas',old.attributes,'x').planBonuses.length,3);
});

test('uniwersalna broń PvP zachowuje stałą parę średnich obrażeń przy zmianie',()=>{
 const item={id:'pvp-240-universal',slot:'bron',category:'pvp',attributes:{plans:[['averageDamagePct',1,0],['averageTechniqueDamagePct',1,0],['critChance',3,0]]}};
 const out=resolvePlanOperation(item,'change-scroll',sweep());
 assert.deepEqual(out.attributes.plans.slice(0,2).map(r=>r[0]),['averageDamagePct','averageTechniqueDamagePct']);
 assert.equal(out.attributes.plans.length,3);
});

test('Zagubiony Zwój wzmocnienia: zawsze 100%, do 3 bonusów, bez powtórzeń, poza limitem zwykłych 4',()=>{
 let item=pvm('bron',{plans:[['critChance',2,0],['critDamage',2,0],['attackValuePct',2,0],['techniqueValuePct',2,0]]});
 assert.equal(quotePlanOperation(item,'reinforcement-plans'),null);
 for(let n=0;n<3;n++){
  const q=quotePlanOperation(item,'lost-enhancement-scroll');
  assert.equal(q.chance,100);assert.equal(q.count,n);
  const out=resolvePlanOperation(item,'lost-enhancement-scroll',()=>.999999);
  assert.equal(out.success,true);assert.equal(out.attributes.lost.length,n+1);
  assert.equal(out.attributes.plans.length,4);
  item={...item,attributes:out.attributes};
 }
 assert.equal(new Set(item.attributes.lost.map(r=>r[0])).size,3);
 assert.equal(quotePlanOperation(item,'lost-enhancement-scroll'),null);
});

test('Zagubiony Zwój: wartości stałe z listy, średnie obrażenia losują 10-20, PvM-only nie trafia na PvP',()=>{
 const fixed={hp:10000,maxKi:10000,maxKiPct:20,maxHpPct:20,defensePct:20,defense:5000,strengthPct:20,allStatsPct:20,damageReductionPct:20,techniqueReductionPct:20,critDamage:20,techniqueCritDamage:20,critChanceReduction:30,techCritChanceReduction:30,critChance:15,techniqueCritChance:15,upgradeChancePct:15,expBonusPct:100,flatAttack:2000,techniqueAttack:3000,attackValuePct:20,techniqueValuePct:20,trainingResultPct:50,trainingBaseBonusPercent:15,bossDailyLimit:5,zenkaiBoostPct:15,doublePvmExpPct:20,weaponReduction:15,enemyStatsReductionPct:20,enemyKiReductionPct:20,raceDamage_saiyan:15,raceReduction_earthling:15};
 for(const [key,value] of Object.entries(fixed)){const s=lostBonusSpec(key);assert.ok(s,key);assert.equal(s.min,value,key);assert.equal(s.max,value,key);}
 assert.equal(lostPool.length,new Set(lostPool.map(b=>b.key)).size);
 assert.equal(lostPool.length,50);
 for(const key of ['averageDamagePct','averageTechniqueDamagePct']){const s=lostBonusSpec(key);assert.deepEqual([s.min,s.max],[10,20]);}
 assert.deepEqual(lostPool.filter(b=>b.pvmOnly).map(b=>b.key).sort(),[...pvmOnly].sort());
 for(const b of lostPool)assert.doesNotThrow(()=>planRollBounds(b.key),b.key);
 const seen=new Set(),avg=new Set(),random=sweep();
 for(let i=0;i<4000;i++){
  const q=quotePlanOperation(pvp('zbroja'),'lost-enhancement-scroll');
  for(const k of q.pool)assert.ok(!pvmOnly.includes(k),k);
  const roll=resolvePlanOperation(pvp('zbroja'),'lost-enhancement-scroll',random).attributes.lost[0];
  seen.add(roll[0]);const s=lostBonusSpec(roll[0]);assert.ok(roll[1]>=s.min&&roll[1]<=s.max);
  if(roll[0].startsWith('average'))avg.add(roll[1]);
 }
 assert.ok(!pvmOnly.some(k=>seen.has(k)));
 assert.ok(seen.size>=lostPool.length-3-1,'losowanie obejmuje całą pulę PvP '+seen.size);
 assert.ok(avg.size>1&&[...avg].every(v=>v>=10&&v<=20&&Number.isInteger(v)));
 // PvM dostaje także bonusy PvM-only
 const pvmSeen=new Set(),r2=sweep();
 for(let i=0;i<4000;i++)pvmSeen.add(resolvePlanOperation(pvm('zbroja'),'lost-enhancement-scroll',r2).attributes.lost[0][0]);
 assert.ok(pvmOnly.every(k=>pvmSeen.has(k)));
});

test('Zagubiony kamień zmiany losuje tylko istniejące bonusy 5-7',()=>{
 const base={plans:[['critChance',2,0]],reinforced:true};
 assert.equal(quotePlanOperation(pvm('bron',base),'lost-change-stone'),null);
 for(const have of [1,2,3]){
  const lost=[['hp',10000,0],['defense',5000,0],['critChance',15,0]].slice(0,have);
  const item=pvm('bron',{...base,lost});
  const q=quotePlanOperation(item,'lost-change-stone');
  assert.equal(q.chance,100);assert.equal(q.count,have);
  const out=resolvePlanOperation(item,'lost-change-stone',sweep());
  assert.equal(out.success,true);assert.equal(out.attributes.lost.length,have);
  assert.equal(new Set(out.attributes.lost.map(r=>r[0])).size,have);
  assert.deepEqual(out.attributes.plans,item.attributes.plans);
  assert.equal(out.attributes.reinforced,true);
 }
 // zwykły zwój zmiany nie rusza bonusów 5-7
 const item=pvm('bron',{plans:[['critChance',2,0]],lost:[['hp',10000,0]]});
 assert.deepEqual(resolvePlanOperation(item,'change-scroll',sweep()).attributes.lost,item.attributes.lost);
 // zwykły zwój nie widzi bonusów 5-7 jako zajętych miejsc
 assert.equal(quotePlanOperation(item,'reinforcement-plans').count,1);
});

test('kamień zmiany nie losuje bonusów PvM-only na PvP',()=>{
 const item=pvp('buty',{lost:[['hp',10000,0],['defense',5000,0],['critChance',15,0]]});
 const random=sweep();
 for(let i=0;i<500;i++)for(const [key] of resolvePlanOperation(item,'lost-change-stone',random).attributes.lost)assert.ok(!pvmOnly.includes(key),key);
});

test('bonusy 5-7 liczą się w statystykach przedmiotu i są osobno od bonusów 1-4',()=>{
 const attributes={plans:[['critChance',2,0],['hp',100,0]],lost:[['hp',10000,0],['flatAttack',2000,0],['techniqueAttack',3000,0],['critChance',15,0],['raceReduction_saiyan',15,0]]};
 const out=resolveStoredPlans({hp:50,planAttackPvm:5,planAttackPvp:3},'zbroja',attributes,'x');
 assert.equal(out.hp,50+100+10000);
 assert.equal(out.planAttackPvm,2005);assert.equal(out.planAttackPvp,2003);
 assert.equal(out.techniqueAttack,3000);assert.equal(out.critChance,2);assert.equal(out.raceReduction_saiyan,undefined);
 const second=resolveStoredPlans({},'zbroja',{plans:[['critChance',2,0]],lost:[['averageDamagePct',15,0],['raceReduction_saiyan',15,0],['critChance',15,0]]},'x');
 assert.equal(second.averageDamagePct,15);assert.equal(second.raceReduction_saiyan,15);assert.equal(second.critChance,17);
 assert.deepEqual(out.planBonuses.map(r=>r[0]),['critChance','hp']);
 // limit 3 bonusów 5-7, nieznane i powtórzone klucze odrzucone
 assert.deepEqual(out.lostBonuses.map(r=>r[0]),['hp','flatAttack','techniqueAttack']);
 const bad=resolveStoredPlans({},'zbroja',{lost:[['mobExpPct',5,0],['hp','x',0],['hp',10000,0],['hp',10000,0],'x']},'x');
 assert.deepEqual(bad.lostBonuses.map(r=>r[0]),['hp']);
 // tylko sloty wyposażenia
 assert.deepEqual(resolveStoredPlans({},'chi',{lost:[['hp',10000,0]]},'x').lostBonuses,[]);
 assert.deepEqual(lostBonusesOf({attributes:{lost:[['hp',1,0],['hp',2,0],['nope',1,0]]}}),[['hp',1,0]]);
});

test('chip dodania i kamień nie działają na przedmiotach bez slotu wyposażenia',()=>{
 assert.equal(quotePlanOperation({id:'smith-chi-1',slot:'chi',attributes:{}},'lost-enhancement-scroll'),null);
 assert.equal(quotePlanOperation({id:'esencja',slot:'esencja',attributes:{lost:[['hp',1,0]]}},'lost-change-stone'),null);
});

test('każdy bonus z pul PvP i Zagubionego Zwoju ma opis w dymku',async()=>{
 // W grze serwer udostępnia moduły klienta pod wspólnym adresem z public/.
 const {readFileSync}=await import('node:fs');
 const ui=readFileSync(new URL('../public/legacy-ui.mjs',import.meta.url),'utf8')
  .replaceAll(/from '\.\/(item-categories|display-number|bonus-labels)\.mjs'/g,(_,name)=>"from '"+new URL('../src/client/'+name+'.mjs',import.meta.url).href+"'");
 const {planLabel,tooltipMarkup}=await import('data:text/javascript;base64,'+Buffer.from('const document={addEventListener(){}};\n'+ui).toString('base64'));
 for(const key of [...lostPool.map(b=>b.key),...Object.values(pvpPools).flat().map(b=>b[0])])assert.ok(!planLabel([key,1,0]).startsWith(key+' '),key);
 // Kolejność i kolory w dymku: bonusy 1-4 (maksimum PvP niebieskie) nad bonusami 5-7.
 const html=tooltipMarkup({definition_id:'x',definition:{name:'Zbroja',slot:'zbroja',stackable:false},view:{stats:{},planMax:{flatAttack:100},planBonuses:[['flatAttack',100,0]],lostBonuses:[['hp',10000,0],['averageDamagePct',12,0]]}});
 assert.ok(html.indexOf('#598cff')>0&&html.indexOf('#598cff')<html.indexOf('tip-lost'));
 assert.match(html,/#ff7a00[^>]*>\+10/);assert.match(html,/#ffc27a[^>]*>\+12/);
});
