import test from 'node:test';
import assert from 'node:assert/strict';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn} from '../dist/domain/world-attacks.js';
import {advanceWorldBattle} from '../dist/domain/world-battle.js';
import {applyPassive} from '../src/battle/world-player.mjs';
import {publicWorldStatus} from '../src/battle/world-status-http.mjs';
import {towerCast} from '../src/battle/power-tower.mjs';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {initialManualTower} from '../src/battle/manual-high-tower.mjs';

const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:0,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:100,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const enemy=(over={})=>({id:'e',hp:10000,max:10000,speed:0,intelligence:0,stunResistancePct:0,stunnedUntil:0,bleedTicks:0,bleedDamage:0,nextBleedAt:null,nextAttack:3000,rewarded:false,...over});
const hero=(effects,over={},wave={})=>({hp:1000,maxHp:1000,ki:1000,maxKi:1000,nextWaveAt:0,waveEnabled:true,techniqueId:'x',attack:100,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,speed:0,attackSpeedPct:0,nextGreenAt:0,greenUntil:0,
 waveDefinition:{cost:10,baseDamage:200,cooldownMs:600000,durationRounds:2,effects,...wave},...over});
const attack=(h,targets,at=0,opts={})=>heroWorldAttack(r,t,h,targets,at,()=>hit,()=>0,{boss:false,storySoldier:false,guardian:false,...opts});
const enemyHit=(h,attackValue=100)=>enemyWorldAttack(r,h,{...hit,attack:attackValue},()=>0,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false});

test('obrażenia: technika z efektem i obrażeniami 0 nie zadaje ciosu, ale efekt działa',()=>{
 const h=hero({stun:{chancePct:100}},{},{baseDamage:0}),e=enemy();
 attack(h,[e]);
 assert.equal(e.hp,10000);
 assert.equal(e.fx.stunTurns,2);
});

test('ładowanie: zwykłe ataki przez N tur, potem strzał zamiast ciosu; KI i cooldown od startu',()=>{
 const h=hero({charge:{turns:2}}),e=enemy();
 assert.equal(attack(h,[e],100).action,'charge');
 assert.equal(h.ki,990);assert.equal(h.nextWaveAt,600100);assert.equal(e.hp,9900);
 assert.equal(attack(h,[e],200).wave,false);
 assert.equal(attack(h,[e],300).wave,true);
 assert.equal(e.hp,9600);assert.equal(h.ki,990);assert.equal(h.charge,undefined);
});

test('zbieranie: zabiera turę, odnawia się po 4 turach i wzmacnia następny rzut',()=>{
 const h=hero({gather:{bonusPct:50,cooldownRounds:4}}),e=enemy();
 assert.equal(attack(h,[e]).action,'gather');
 assert.equal(e.hp,10000);
 assert.equal(attack(h,[e]).wave,true);
 assert.equal(e.hp,9700);assert.equal(h.gathered.x,0);
 const actions=Array.from({length:8},()=>attack(h,[e]).action);
 assert.deepEqual(actions,[null,null,null,'gather',null,null,null,null]);
 assert.equal(h.gathered.x,50);
 assert.equal(attack(h,[e]).action,'gather');
 assert.equal(h.gathered.x,100);
});

test('seria ciosów: efekt przemiany, zwykły atak uderza kilka razy, technika bez zmian',()=>{
 const h=hero(undefined,{waveEnabled:false,passive:{series:{shots:3}}}),e=enemy();
 assert.equal(attack(h,[e]).results.length,3);
 assert.ok(Math.abs(10000-e.hp-100)<1e-4);
 const w=hero(undefined,{passive:{series:{shots:3}}});
 assert.equal(attack(w,[enemy()]).results.length,1);
});

test('kradzież życia leczy z zadanych obrażeń',()=>{
 const h=hero({lifesteal:{pct:50}},{hp:500});
 attack(h,[enemy()]);
 assert.equal(h.hp,600);
});

test('regeneracja HP i KI trwa tyle własnych tur, ile „Czas (tury)”',()=>{
 const h=hero({regenHp:{pct:5},regenKi:{pct:3}},{hp:500,ki:510}),e=enemy();
 attack(h,[e]);
 assert.equal(h.hp,500);
 for(let i=0;i<4;i++)attack(h,[e]);
 assert.equal(h.hp,600);assert.equal(h.ki,500+60);
});

test('wyssanie KI: mobki nie mają KI, więc z maks. KI postaci, raz na atak',()=>{
 const h=hero({drainKi:{pct:10}},{ki:100});
 attack(h,[enemy(),enemy()]);
 assert.equal(h.ki,190);
});

test('ogłuszenie zabiera przeciwnikowi jego tury; odporność i World Boss je blokują',()=>{
 const h=hero({stun:{chancePct:100}}),e=enemy();
 attack(h,[e]);
 assert.deepEqual([enemyWorldTurn(e).stunned,enemyWorldTurn(e).stunned,enemyWorldTurn(e).stunned],[true,true,false]);
 const resistant=enemy({stunResistancePct:100}),boss=enemy();
 attack(hero({stun:{chancePct:100}}),[resistant]);
 attack(hero({stun:{chancePct:100}}),[boss],0,{noControl:true});
 assert.equal(resistant.fx,undefined);assert.equal(boss.fx,undefined);
});

test('krwawienie: co turę przeciwnika procent zadanych obrażeń, także na World Bossie',()=>{
 const e=enemy();
 attack(hero({bleed:{damagePct:10}}),[e],0,{noControl:true});
 assert.deepEqual([enemyWorldTurn(e).bleed,enemyWorldTurn(e).bleed,enemyWorldTurn(e).bleed],[20,20,0]);
 assert.equal(e.hp,9760);
});

test('tarcza pochłania obrażenia i gaśnie po czasie',()=>{
 const h=hero({shield:{pct:20}},{},{cost:10}),e=enemy();
 attack(h,[e]);
 enemyHit(h,150);
 assert.equal(h.hp,1000);assert.equal(h.techShield,50);
 attack(h,[e]);attack(h,[e]);
 enemyHit(h,150);
 assert.equal(h.hp,850);
});

test('redukcja obrażeń i unik trwają przez „Czas (tury)”',()=>{
 const h=hero({guard:{pct:40}}),e=enemy();
 attack(h,[e]);enemyHit(h);
 assert.equal(h.hp,940);
 attack(h,[e]);attack(h,[e]);enemyHit(h);
 assert.equal(h.hp,840);
 const d=hero({dodge:{chancePct:90}}),f=enemy();
 attack(d,[f]);
 assert.equal(enemyHit(d).dodged,true);assert.equal(d.hp,1000);
 attack(d,[f]);attack(d,[f]);
 assert.equal(enemyHit(d).dodged,false);
});

test('przebicie pomija część obrony, dobicie dodaje obrażenia przy niskim HP',()=>{
 const armored=(effects,target)=>{const before=target.hp;heroWorldAttack(r,t,hero(effects),[target],0,()=>({...hit,armor:100}),()=>0,{boss:false,storySoldier:false,guardian:false});return before-target.hp;};
 assert.equal(armored(undefined,enemy()),150);
 assert.equal(armored({pierce:{pct:100}},enemy()),200);
 const e=enemy({hp:2000});
 attack(hero({execute:{belowHpPct:30,bonusPct:50}}),[e]);
 assert.equal(e.hp,1700);
});

test('kumulacja oddaje przyjęte obrażenia po swoim czasie',()=>{
 const h=hero({counter:{returnPct:200}}),e=enemy();
 attack(h,[e]);enemyHit(h);
 assert.equal(attack(h,[e]).counter,null);
 enemyHit(h);
 const released=attack(h,[e]).counter;
 assert.equal(released.damage,400);
 assert.equal(e.hp,10000-200-100-100-400);
});

test('cukierek: przeciwnik traci turę, potem bije słabiej; World Boss odporny',()=>{
 const h=hero({candy:{weakenPct:30}}),e=enemy();
 attack(h,[e]);
 assert.equal(enemyWorldTurn(e).stunned,true);
 assert.deepEqual([enemyWorldTurn(e).weaken,enemyWorldTurn(e).weaken,enemyWorldTurn(e).weaken],[30,30,0]);
 const boss=enemy();
 attack(hero({candy:{weakenPct:30}}),[boss],0,{noControl:true});
 assert.equal(boss.fx,undefined);
});

test('przemiana: tarcza tylko raz na walkę, znika po wyłączeniu',()=>{
 const h=hero(undefined),tf={techniqueId:'kaioken',effects:{shield:{pct:20}}};
 applyPassive(h,tf);
 assert.equal(h.shield,200);
 enemyHit(h);applyPassive(h,tf);
 assert.equal(h.shield,100);
 applyPassive(h,null);applyPassive(h,tf);
 assert.equal(h.shield,0);
});

const context=()=>({combat:r,techniques:t,beans:{red:false,blue:false},regen:{hp:0,ki:0},monsterReductionPct:0,bossReductionPct:0,outgoing:()=>hit,incoming:()=>hit,consume:()=>false,onKill:()=>{},random:()=>0});
const battle=(h,enemies,over={})=>({started:0,processedThrough:0,nextHeroAttack:500,nextRegen:5000,nextZenUse:1000,status:'running',mode:'mob',guardian:false,generation:0,kills:0,hero:h,enemies,...over});

test('walka na mapie: ogłuszony mob nie atakuje, krwawienie zabija i daje nagrodę, dziennik pokazuje zbieranie',()=>{
 const stunned=battle(hero({stun:{chancePct:100}}),[enemy()]);
 advanceWorldBattle(stunned,6000,context());
 assert.equal(stunned.hero.hp,1000);
 advanceWorldBattle(stunned,9000,context());
 assert.equal(stunned.hero.hp,900);
 const bleeding=battle(hero({bleed:{damagePct:100}}),[enemy({hp:300,max:300})]);
 advanceWorldBattle(bleeding,3000,context());
 assert.equal(bleeding.kills,1);
 assert.ok(bleeding.log.some(e=>e.kind==='bleed'&&e.damage===100));
 const gathering=battle(hero({gather:{bonusPct:50,cooldownRounds:4}}),[enemy()]);
 advanceWorldBattle(gathering,500,context());
 assert.deepEqual(gathering.log.map(e=>e.kind),['gather']);
});

test('walka na mapie: ogłuszenie działa na bossa mapy, nie na World Bossa',()=>{
 for(const [worldBoss,hp] of [[undefined,1000],[{id:'b'},900]]){
  const s=battle(hero({stun:{chancePct:100}}),[enemy()],{mode:'boss',worldBoss});
  advanceWorldBattle(s,3000,context());
  assert.equal(s.hero.hp,hp);
 }
});

test('ładowanie przepada po zmianie techniki: drogiej nie da się strzelić za koszt taniej',()=>{
 const h=hero({charge:{turns:1}}),e=enemy();
 attack(h,[e],100);
 Object.assign(h,{techniqueId:'droga',waveDefinition:{cost:900,baseDamage:5000,cooldownMs:600000,durationRounds:1,effects:{charge:{turns:1}}}});
 const next=attack(h,[e],200);
 assert.equal(next.wave,false);assert.equal(h.charge,undefined);
 assert.equal(e.hp,9800);assert.equal(h.ki,990);
});

test('technika wspierająca nie odpala efektów przemiany bez ciosu',()=>{
 const h=hero({regenHp:{pct:5}},{ki:100,passive:{stun:{chancePct:100,rounds:2},candy:{weakenPct:30,chancePct:100,rounds:2},drainKi:{pct:10}}},{baseDamage:0}),e=enemy();
 attack(h,[e]);
 assert.equal(e.fx,undefined);assert.equal(h.ki,90);
 attack(h,[e]);
 assert.ok(e.fx.stunTurns>0);assert.equal(h.ki,190);
});

test('zmiana przemiany na inną bez tarczy zabiera tarczę poprzedniej',()=>{
 const h=hero(undefined);
 applyPassive(h,{techniqueId:'a',effects:{shield:{pct:20},counter:{returnPct:100,rounds:2}}});
 applyPassive(h,{techniqueId:'b',effects:{guard:{pct:10}}});
 assert.equal(h.shield,0);assert.equal(h.counter,undefined);
});

test('ręczna Wysoka Wieża pokazuje te same efekty co inne walki [52a]',()=>{
 const state={hero:{hp:1,ki:1,maxHp:1,maxKi:1,shield:200,counter:{turns:2,pct:100,stored:0}},enemies:[],mode:'dungeon',manualTower:initialManualTower(5)};
 assert.deepEqual(publicWorldStatus({id:'b',version:1,status:'running',state},0).hero.effects,{shield:200,counter:2});
});

test('[41a] mapa: seria dzieli obrażenia, premia na cios, Działo KI bez zmian',()=>{
 const dealt=(effects,id='x')=>attack(hero(effects,{techniqueId:id},{shots:4}),[enemy()]).results.map(h=>Math.round(h.actual));
 assert.deepEqual(dealt(undefined),[50,50,50,50]);
 assert.deepEqual(dealt({seriesBonus:{pct:10}}),[70,70,70,70]);
 assert.deepEqual(dealt(undefined,'dzialo_ki'),[200,180,162,146]);
});

test('[41a] mapa: krytyk z techniki i cios nie do uniknięcia',()=>{
 const crit=attack(hero({crit:{chancePct:100,multiplier:3}}),[enemy()]).results[0];
 assert.deepEqual([crit.critical,crit.actual],[true,600]);
 const strike=effects=>heroWorldAttack(r,t,hero(effects),[enemy()],0,()=>({...hit,defenderSpeed:1e9}),()=>0,{boss:false,storySoldier:false,guardian:false}).results[0];
 assert.equal(strike(undefined).dodged,true);
 assert.equal(strike({unavoidable:{}}).actual,200);
});

test('[41a] mapa: koszt % HP nie zabija',()=>{
 const h=hero({hpCost:{pct:10}},{hp:500});
 attack(h,[enemy()]);assert.equal(h.hp,450);
 const low=hero({hpCost:{pct:95}},{hp:1});
 attack(low,[enemy()]);assert.equal(low.hp,1);
});

test('[41a] mapa: Wchłonięcie z jednego moba na N tur, nie nakłada się, nie działa na World Bossa',()=>{
 const h=hero({absorb:{pct:20,rounds:2}},{},{baseDamage:0,cooldownMs:0}),a=enemy(),b=enemy();
 const foe={enemyAttack:()=>300};
 heroWorldAttack(r,t,h,[a,b],0,()=>({...hit,armor:50,defenderSpeed:100}),()=>0,{boss:false,storySoldier:false,guardian:false,...foe});
 assert.deepEqual(h.absorbed,{turns:2,attack:60,armor:10,speed:20,intelligence:0,ki:0});
 assert.deepEqual([a.fx.absorbed,b.fx,h.hp,h.ki],[h.absorbed,undefined,1000,990]);
 attack(h,[a],1,foe);assert.equal(h.absorbed.turns,1);
 // Wróg: atak 100−60 w pancerz postaci 0+10.
 assert.equal(Math.round(enemyWorldAttack(r,h,{...hit,attack:100},()=>.9,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false,lost:a.fx.absorbed}).damage),35);
 h.waveEnabled=false;
 const before=a.hp;attack(h,[a],2,foe);assert.equal(before-a.hp,160,'postać bije mocniej o zabraną siłę');
 attack(h,[a],3,foe);assert.equal(h.absorbed,undefined);assert.equal(a.fx.absorbed,undefined);
 const boss=hero({absorb:{pct:20,rounds:2}},{},{baseDamage:0}),e=enemy();
 attack(boss,[e],0,{noControl:true,...foe});
 assert.equal(boss.absorbed,undefined);assert.equal(e.fx,undefined);
});

test('[41a] mapa: walka przekazuje Wchłonięcie do ciosu moba i pokazuje czas w oknie walki',()=>{
 const s=battle(hero({absorb:{pct:50,rounds:5}},{},{baseDamage:0}),[enemy()]);
 advanceWorldBattle(s,3000,context());
 assert.equal(s.hero.hp,950,'atak moba 100 minus zabrana połowa');
 assert.equal(publicWorldStatus({id:'b',version:1,status:'running',state:s},0).hero.effects.absorb,5);
});

test('[41a] mapa: Wchłonięcie zabiera KI przeciwnikowi, który ją ma, i osłabia rzuty bossa Wieży Mocy',()=>{
 const h=hero({absorb:{pct:50,rounds:2}},{techniqueIntelligence:100},{baseDamage:0}),boss=enemy({intelligence:200,stats:{ki:400}});
 attack(h,[boss],0,{enemyAttack:()=>300});
 assert.equal(h.absorbed.ki,200);
 const rules={...t,intelligenceReductionFactor:1},weak=towerCast({...rules,kiAttackFactor:1},h,boss,{id:'fala_uderzeniowa',level:1,powerPct:100},{...hit,attack:300},[]).input;
 // Siła 300−150, KI 400−200; inteligencja boss 200−100 przeciw postaci 100+100: redukcja do limitu.
 assert.deepEqual([weak.attack,weak.intelligenceReduction],[350,.5]);
 const full=towerCast({...rules,kiAttackFactor:1},hero(undefined,{techniqueIntelligence:100}),enemy({intelligence:200,stats:{ki:400}}),{id:'fala_uderzeniowa',level:1,powerPct:100},{...hit,attack:300},[]).input;
 assert.deepEqual([full.attack,full.intelligenceReduction],[700,0]);
});

test('[41a] mapa: premia za cios serii nie działa bez serii; ikona Wchłonięcia do końca działania',()=>{
 assert.equal(attack(hero({seriesBonus:{pct:50}}),[enemy()]).results[0].actual,200);
 const state={hero:{hp:1,ki:1,maxHp:1,maxKi:1,absorbed:{turns:0,attack:1,armor:0,speed:0,intelligence:0,ki:0}},enemies:[],mode:'mob'};
 assert.equal(publicWorldStatus({id:'b',version:1,status:'running',state},0).hero.effects.absorb,1);
});

test('[41a] mapa: seria dzieli pancerz, Działo KI bez zmian',()=>{
 const dealt=(effects,id='x',shots=4)=>heroWorldAttack(r,t,hero(effects,{techniqueId:id},{shots}),[enemy()],0,()=>({...hit,armor:200}),()=>0,{boss:false,storySoldier:false,guardian:false}).results.reduce((sum,h)=>sum+Math.round(h.actual),0);
 assert.equal(dealt(undefined,'x',1),100);
 assert.equal(dealt(undefined),100);
 assert.equal(dealt({seriesBonus:{pct:10}}),140);
 assert.equal(dealt(undefined,'dzialo_ki'),100+80+62+46);
});

test('[T-015] „Redukcja KI wroga” obniża KI bossa Wieży Mocy w jego technice i przy Wchłonięciu',()=>{
 const gear=[{enemyKiReductionPct:20}],cast={id:'fala_uderzeniowa',level:1,powerPct:100};
 const full=towerCast({...t,kiAttackFactor:1},hero(),enemy({stats:{ki:400}}),cast,{...hit,attack:300},gear).input;
 assert.equal(full.attack,300+400*.8);
 const h=hero({absorb:{pct:50,rounds:2}},{},{baseDamage:0}),boss=enemy({stats:{attack:300,ki:400}});
 const input=worldHitInputs({attack:{min:100,max:100},armor:0,attributes:{speed:1,endurance:0},equipment:gear,bonuses:{},character:{}},boss,()=>0);
 heroWorldAttack(r,t,h,[boss],0,()=>input.outgoing(true),()=>0,{boss:true,storySoldier:false,guardian:false,enemyAttack:()=>300});
 assert.equal(h.absorbed.ki,160);
 // Boss mapy, World Boss i Wysoka Wieża: KI jest w definicji, przeciwnik w walce nie ma `stats`, więc nie ma czego zabrać.
 const other=hero({absorb:{pct:50,rounds:2}},{},{baseDamage:0});
 heroWorldAttack(r,t,other,[enemy()],0,()=>input.outgoing(true),()=>0,{boss:true,storySoldier:false,guardian:false,enemyAttack:()=>300});
 assert.equal(other.absorbed.ki,0);
});
