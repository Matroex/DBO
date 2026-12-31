import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {worldHitInputs,enemyStatFactors} from '../src/battle/world-hit-input.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {resolveHit} from '../dist/domain/hit.js';
import {resolveTurn} from '../dist/domain/turn.js';
import {heroWorldAttack} from '../dist/domain/world-attacks.js';
import {combatBonuses,stackedPenetration} from '../dist/domain/equipment-bonuses.js';
import {towerCast} from '../src/battle/power-tower.mjs';
import {worldBossStats} from '../src/battle/world-boss.mjs';
import {refreshWorldPlayer} from '../src/battle/world-player.mjs';
import {statisticsExtras} from '../src/character/combat-stats-http.mjs';
import {characterState,memoryClient} from '../tools/balance-sim.mjs';

// [46b][T-016] W każdym trybie każde źródło redukcji tnie to, co zostało po poprzednich.
const stats=['Strength','Speed','Endurance','Intelligence','Ki'];
const snap=(equipment=[],extra={})=>({character:{race_id:'saiyan'},attributes:{strength:100,speed:100,endurance:100,intelligence:100,ki:100},competitiveAttack:100,attack:{min:100,max:100},armor:100,maxHp:1000,maxKi:100,stats:{},skills:{techniqueAttack:0},questBonuses:{techniqueDamagePct:0},guild:{},equipment,bonuses:{armorPenetration:stackedPenetration(equipment),criticalDamageReduction:0,critChance:0,critDamage:0,techniqueCritChance:0,techniqueCritDamage:0,stunChance:0,stunResistance:0},...extra});
const twice=(values)=>[values,{...values}];
const all=pct=>Object.fromEntries([...stats.map(s=>'enemy'+s+'ReductionPct'),'enemyAttackReductionPct','enemyStatsReductionPct','enemyDefensePct','enemyCurrentHpPct','damageReductionPct','raceReduction_saiyan','weaponReduction','techniqueReductionPct','enemyTechniqueAttackReductionPct','extraTechniqueReductionPct','criticalDamageReduction','techniqueCriticalReductionPct','armorPenetration'].map(k=>[k,pct]));
const content=JSON.parse(await readFile(new URL('../tools/balance-content.json',import.meta.url),'utf8'));
const rules={hit:content.find(d=>d.kind==='combat_rules'&&d.id==='hit').data};

test('dwa źródła po 50% zostawiają 25%: statystyki, obrażenia i przebicie',()=>{
 const me=buildDuelParticipant(snap(),snap(twice(all(50))),[]).fighter;
 for(const key of ['strength','speed','endurance','intelligence','kiStat','armor'])assert.equal(me[key],25,key);
 assert.equal(me.attack,100*.25*.25,'redukcja ataku i siły to dwie różne redukcje');
 for(const hit of [me.normal,me.technique])assert.equal(100-hit.incomingRacePct,100*.5**4,'od rasy i od obrażeń, po dwa źródła');
 assert.equal(me.technique.techniqueReductionPct,93.75);
 assert.equal(me.technique.extraTechniqueReductionPct,75);
 assert.equal(me.technique.criticalReductionPct,93.75);
 assert.equal(me.normal.criticalReductionPct,75);
 const attacker=buildDuelParticipant(snap(twice(all(50))),snap(),[]);
 assert.equal(attacker.fighter.normal.penetrationPct,75);
 assert.equal(attacker.enemyStatsReductionPct,75);
 assert.equal(attacker.fighter.enemyDefensePct,75);
 assert.equal(attacker.fighter.enemyCurrentHpPct,75);
});

test('redukcja od broni tnie resztę, a „redukcja przebicia” nadal odejmuje punkty',()=>{
 const me=buildDuelParticipant(snap([{weaponWhipSwordStaff:1}]),snap(twice({weaponReduction:50,damageReductionPct:50})),[]).fighter;
 assert.equal(me.normal.incomingRacePct,93.75);
 const pierced=buildDuelParticipant(snap(twice({armorPenetration:50})),snap([{armorBoostPct:10}]),[]).fighter;
 assert.equal(pierced.normal.penetrationPct,65);
});

test('wiele źródeł poniżej 100% nigdy nie daje zera, także w gotowej walce',()=>{
 const full=Array.from({length:12},()=>all(70));
 const foe=buildDuelParticipant(snap(full),snap(full),[]);
 const f=foe.fighter;
 assert.ok(f.attack>0&&f.armor>0&&f.speed>0&&foe.enemyStatsReductionPct<100);
 for(const key of ['incomingRacePct','techniqueReductionPct','extraTechniqueReductionPct','criticalReductionPct'])assert.ok(f.technique[key]<100,key);
 const hit=resolveHit(rules.hit,{...f.technique,attack:1e6,armor:0},()=>.999999);
 assert.ok(hit.damage>0);
});

test('dodatkowa redukcja technik tnie resztę po inteligencji; limit 80% bez zmian',()=>{
 const base={...buildDuelParticipant(snap(),snap(),[]).fighter.technique,attack:100,intelligenceReduction:.5,extraTechniqueReductionPct:40};
 assert.ok(Math.abs(resolveHit(rules.hit,base,()=>.999999).damage-30)<1e-9);
 assert.ok(Math.abs(resolveHit(rules.hit,{...base,extraTechniqueReductionPct:90},()=>.999999).damage-20)<1e-9);
});

// [T-016] Właściciel: przeciw potworom, bossom i w fabule tak samo jak w PvP.
test('mapa, bossy i Wieże: dwa źródła po 50% zostawiają 25%',()=>{
 const gear=twice(all(50));
 const hits=worldHitInputs(snap(gear),{stats:{attack:1000,defense:100,speed:100,endurance:100,intelligence:100,ki:100,race:'saiyan'}},()=>0);
 assert.equal(enemyStatFactors(gear).attack,.25*.25,'statystyki wszystkie i Siła osobno');
 assert.equal(enemyStatFactors(gear).ki,.25*.25);
 assert.equal(hits.incoming().attack,1000*.0625*.25,'atak wroga po redukcji Siły i ataku');
 assert.equal(hits.incoming().incomingRacePct,93.75,'od rasy i od obrażeń, po dwa źródła');
 const cast=towerCast(content.find(d=>d.kind==='combat_rules'&&d.id==='techniques').data,{},{stats:{ki:0},intelligence:0},{id:'fala_uderzeniowa',powerPct:100,level:1},hits.incoming(),gear);
 assert.equal(cast.input.techniqueReductionPct,75,'technika bossa Wieży Mocy');
 const boss=worldBossStats(snap(gear),{speed:1,attack:1,attackMax:1,attackSpeedPct:0,maxHp:1},0,'saiyan');
 assert.equal(boss.techniqueReductionPct,75);
 assert.equal(boss['raceReduction_saiyan'],75);
});

test('fabuła i obrońca NPC mnożą tak samo jak PvP',()=>{
 const player=snap(twice(all(50)));
 const npc=buildDuelParticipant(snap(),player,[],{mode:'pvm'}).fighter;
 assert.equal(npc.strength,25);
 assert.equal(npc.attack,100*.25*.25);
 assert.equal(npc.normal.incomingRacePct,93.75);
 const mine=buildDuelParticipant(player,snap(),[],{mode:'pvm'});
 assert.equal(mine.enemyStatsReductionPct,75);
});

test('każda energia w Kuli KI to osobne źródło',async()=>{
 const energy={quality:'mythic',level:0,bonuses:['criticalDamageReduction']};
 const state=characterState('atak','saiyan',500,{naked:true});
 state.worn=[{definition_id:'energia-ki-czerwona',quality_id:'mythic',upgrade_level:0,attributes:{wheel:{ducha:energy,boga:energy}},equipment_slot:'main:energia'}];
 const p=await loadPlayerSnapshot(memoryClient(state),state.id,'balance{}',{mode:'pvp'});
 assert.equal(p.equipment.filter(i=>i.criticalDamageReduction===4).length,2);
 assert.ok(Math.abs(p.bonuses.criticalDamageReduction-7.84)<1e-9,'ekran statystyk pokazuje to, co działa w walce');
 assert.ok(Math.abs(statisticsExtras(p).criticalDamageReduction-7.84)<1e-9);
 const pair=buildDuelParticipant(snap(),p,[]);
 assert.ok(Math.abs(pair.fighter.normal.criticalReductionPct-7.84)<1e-9);
});

test('przebicie z techniki i z włączonej formy mnoży się w PvP i PvM',()=>{
 const techniques=content.find(d=>d.kind==='combat_rules'&&d.id==='techniques').data;
 const damage=(pct,armor,mode)=>{
  const {fighter}=buildDuelParticipant(snap(),snap(),[]);
  const actor={...fighter,attack:1000,...pct&&{buffTurns:2,buffEffects:{pierce:{pct}}}};
  const move={kind:'technique',id:'t',cost:0,baseDamage:1000,...pct&&{effects:{pierce:{pct}}}};
  return resolveTurn(rules.hit,techniques,actor,{...fighter,hp:1e9,armor},move,1,mode,()=>.999999).events.find(e=>e.kind==='technique').damage;
 };
 assert.notEqual(damage(0,250,'pvp'),damage(0,500,'pvp'),'pancerz ma wpływać na wynik');
 for(const mode of ['pvp','pvm'])assert.equal(damage(50,1000,mode),damage(0,250,mode),'50% i 50% zostawiają 25% pancerza: '+mode);
});

test('zamrożony uczestnik też mnoży; aliasy przebicia liczą się raz, a źródło mieści się w 0–100',()=>{
 const frosty=snap([{freezePct:10,damageReductionPct:0,enemyStatsReductionPct:50},{enemyStatsReductionPct:50}]);
 assert.equal(buildDuelParticipant(frosty,snap(),[]).frozen.enemyStatsReductionPct,75);
 assert.equal(combatBonuses([{}],[{armorPenetration:50,enemyArmorReduction:50}],{critDamage:0,techCritChance:0,techCritDamage:0}).armorPenetration,50);
 const cut=(...pct)=>buildDuelParticipant(snap(),snap(pct.map(damageReductionPct=>({damageReductionPct}))),[]).fighter.normal.incomingRacePct;
 assert.equal(cut(-50,20),20);
 assert.equal(cut(150),100);
});

test('redukcja obrażeń od potworów i od bossów też się mnoży: dwa razy 51% to nie nietykalność',async()=>{
 const state=characterState('atak','saiyan',500,{naked:true,pvm:true});
 const item={definition_id:'smith-scouter-1',quality_id:'common',upgrade_level:0,attributes:{plans:[['monsterDamageReductionPct',50,0],['bossDamageReductionPct',50,0]],lost:[]},equipment_slot:'main:scouter'};
 state.worn=[item,item];
 const c=memoryClient(state);
 const world=await refreshWorldPlayer(c,{hero:{}},{character_id:state.id,revision_id:'balance{}'});
 // W jednym przedmiocie baza 1% i plan 50% to jedno źródło 51%.
 assert.ok(Math.abs(world.monsterReductionPct-75.99)<1e-9,String(world.monsterReductionPct));
 assert.equal(world.bossReductionPct,75);
 assert.ok(Math.abs(statisticsExtras(world.snapshot).passive.monsterDamageReductionPct-75.99)<1e-9);
});

test('przebicie z techniki i z przemiany mnoży się też w silniku świata (mapa, World Boss, Wieże)',()=>{
 const techniques=content.find(d=>d.kind==='combat_rules'&&d.id==='techniques').data;
 const damage=(technique,form,armor)=>{
  const input={attack:1000,armor,attackerSpeed:0,defenderSpeed:0,technique:true,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
  const hero={ki:100,nextWaveAt:0,waveEnabled:true,waveDefinition:{cost:0,baseDamage:1000,effects:{pierce:{pct:technique}}},passive:{pierce:{pct:form}},attack:1000,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0};
  const enemy={hp:1e9,max:1e9,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null};
  return heroWorldAttack(rules.hit,techniques,hero,[enemy],0,()=>input,()=>.999999,{boss:false,storySoldier:false,guardian:false}).results[0].damage;
 };
 assert.notEqual(damage(0,0,250),damage(0,0,500),'pancerz ma wpływać na wynik');
 assert.equal(damage(50,50,1000),damage(0,0,250),'50% i 50% zostawiają 25% pancerza');
 assert.equal(damage(40,35,1000),damage(0,0,390),'40% i 35% zostawiają 39% pancerza');
});
