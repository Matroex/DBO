import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateDuel} from '../dist/domain/duel.js';
import {resolveTurn,hurt} from '../dist/domain/turn.js';
import {heroWorldAttack,enemyWorldAttack,enemyWorldTurn,weakenPct} from '../dist/domain/world-attacks.js';
import {advanceWorldBattle} from '../dist/domain/world-battle.js';
import {legacyWorldClockRules} from '../dist/domain/world-clock.js';
import {worldHitInputs} from '../src/battle/world-hit-input.mjs';
import {applyKiTree} from '../src/battle/world-player.mjs';
import {publicWorldStatus} from '../src/battle/world-status-http.mjs';
import {storyBattleView} from '../src/client/story-battle-view.mjs';
import {keptEffects} from '../src/battle/group-boss.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {storyEnemySnapshot} from '../src/battle/story-participants.mjs';
import {trainingReward} from '../src/character/training.mjs';
import {defaultRebirthRules,validateRebirthRules,kiTreeOf,withTree,treeNodeOpen} from '../src/content/rebirth-rules.mjs';

const r={normalCritPct:100,techniqueCritPct:100,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:1,intelligenceReductionFactor:1,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
// Parametry walki węzłów (numery od 1) na poziomie 10.
const int=(...ns)=>({...kiTreeOf(tree,'intelligence',0,Array.from({length:16},(_,i)=>ns.includes(i+1)?10:0)),perStrength:2,perEndurance:3});
const free=(n,name)=>({...int(n),[name]:{...int(n)[name],cooldown:0}});
const other=(path,n)=>({...kiTreeOf(tree,path,0,Array.from({length:16},(_,i)=>i===n-1?10:0)),perStrength:2,perEndurance:3});
const fighter=(over={})=>({hp:100000,ki:100000,attack:1000,armor:0,strength:1000,endurance:1000,speed:100,intelligence:100,kiStat:10000,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const full=over=>({...fighter(over),maxHp:over?.maxHp??100000,maxKi:100000});
const start=(a,d=fighter(),random=()=>.999)=>simulateDuel(r,t,{maxRounds:1},{fighter:a,moves:[],enemyStatsReductionPct:0},{fighter:d,moves:[],enemyStatsReductionPct:0},'pvp',random);
const turn=(a,d,move={kind:'normal'},round=1,random=()=>0)=>resolveTurn(r,t,a,d,move,round,'pvp',random);
const by=(x,id)=>x.events.filter(e=>e.tree===id).map(e=>e.damage);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
const wave={kind:'technique',id:'f',cost:5000,baseDamage:100};
const skill=id=>({kind:'tree',id});

test('[T-014] ścieżka Inteligencji: maksima z opisu właściciela i komplet kupowalnych węzłów',()=>{
 validateRebirthRules(defaultRebirthRules);
 const nodes=tree.paths.intelligence,max=withTree({},tree,'intelligence',16,nodes.map(n=>n.levels));
 assert.deepEqual([max.zenkaiPvm,max.overLevel,max.trainings,max.intMirror,max.intShield,max.intBonus,max.intFirst,max.intSteal,max.intGenius,max.intStance,max.intDuel,max.intInsight,max.intRead,max.intTraining,max.intLast,max.intParalyze],
  [4.1,500,100,20,1.5,2,.11,2,.11,60,11,5,1.1,6,30,70]);
 assert.ok(nodes.every(n=>treeNodeOpen(n)&&n.cost===1));
 const combat=kiTreeOf(tree,'intelligence',16,[]);
 assert.equal(combat.intTraining,undefined);
 assert.deepEqual([combat.intMirror.cost,combat.intMirror.cooldown,combat.intStance.cost,combat.intStance.cooldown,combat.intParalyze.cost,combat.intParalyze.cooldown],[10000,21,6000,8,15000,21]);
 assert.deepEqual(combat.skillOrder.slice(12),['paralyze','mirror','stance']);
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,intSkill1:'stance'}}}),'kolejność umiejętności to permutacja');
 assert.throws(()=>validateRebirthRules({...defaultRebirthRules,tree:{...tree,kiRules:{...tree.kiRules,mirrorMaxAttacks:0}}}));
});

test('[T-014] bierne na starcie walki turowej: węzły 5, 6, 7, 9, 11, 12',()=>{
 // 5: przewaga 200 int × 1,5 do HP i obrony.
 let p=start(fighter({kiTree:int(5),intelligence:300})).player;
 assert.deepEqual([p.maxHp,p.armor],[100300,300]);
 assert.equal(start(fighter({kiTree:int(5)})).player.maxHp,100000,'bez przewagi nic');
 // 9: 200 × 0,11 = 22 punkty do siły, szybkości, wytrzymałości i KI.
 p=start(fighter({kiTree:int(9),intelligence:300})).player;
 for(const [got,want] of [[p.strength,1022],[p.speed,122],[p.endurance,1022],[p.kiStat,10022],[p.intelligence,300],[p.attack,1044],[p.armor,66]])close(got,want);
 // 6: tylko dodatnie bonusy rosną o 2 punkty; redukcje broniącego (w HitInput atakującego) rosną broniącemu.
 const mine={...hit,criticalChancePct:50,incomingRacePct:10};
 let result=start(fighter({kiTree:int(6),normal:mine,stunChancePct:10}),fighter({normal:mine}));
 assert.deepEqual([result.player.normal.criticalChancePct,result.player.normal.incomingRacePct,result.player.normal.averageDamagePct,result.player.stunChancePct],[52,10,0,12]);
 assert.deepEqual([result.enemy.normal.criticalChancePct,result.enemy.normal.incomingRacePct],[50,12]);
 // 11: bonusy wroga o 11 punktów mniej (nie poniżej zera), jego redukcje w moim ciosie też.
 result=start(fighter({kiTree:int(11),normal:mine}),fighter({normal:{...mine,criticalChancePct:50},stunChancePct:5}));
 assert.deepEqual([result.enemy.normal.criticalChancePct,result.enemy.normal.incomingRacePct,result.enemy.stunChancePct,result.player.normal.criticalChancePct,result.player.normal.incomingRacePct],[39,10,0,50,0]);
 // 12: inteligencja +50%.
 assert.equal(start(fighter({kiTree:int(12)}),fighter(),()=>0).player.intelligence,150);
 assert.equal(start(fighter({kiTree:int(12)})).player.intelligence,100);
 // 7: 100% przewagi × 0,11% = +11% obrażeń (limit 100%), i ruch jako pierwszy mimo mniejszej szybkości.
 result=start(fighter({kiTree:int(7),intelligence:200,speed:1}),fighter());
 assert.deepEqual([result.log[0].side,result.player.normal.averageDamagePct,result.enemy.normal.averageDamagePct],['player',11,0]);
 assert.equal(start(fighter({kiTree:int(7),intelligence:1000,speed:1}),fighter()).player.normal.averageDamagePct,11);
 assert.equal(start(fighter(),fighter({kiTree:int(7),speed:1})).log[0].side,'enemy');
 assert.equal(start(fighter({kiTree:int(7),speed:500}),fighter({kiTree:int(7),intelligence:101})).log[0].side,'enemy','oba mają: mądrzejszy');
});

test('[T-014] węzeł 11 działa tylko sam na sam',()=>{
 const npc=storyEnemySnapshot({race:'saiyan',strength:1,speed:1,endurance:1,intelligence:1,ki:1,attack:1,defense:1,hp:10,maxKi:10});
 const kiTree=int(11),solo=buildDuelParticipant({...npc,kiTree},npc,[],{mode:'pvm'});
 assert.equal(solo.fighter.kiTree.intDuel.value,11);
 for(const [me,foe] of [[{...npc,kiTree,squadSize:2},npc],[{...npc,kiTree},{...npc,squadSize:3}]])
  assert.equal(buildDuelParticipant(me,foe,[],{mode:'pvm'}).fighter.kiTree.intDuel,undefined);
});

test('[T-014] Tempo Szybkości osłabia bonusy wroga, a nie redukcje jego właściciela',()=>{
 const result=start(fighter({kiTree:other('speed',11),normal:{...hit,criticalChancePct:50,incomingRacePct:10}}),fighter({normal:{...hit,criticalChancePct:50,incomingRacePct:10}}));
 // Redukcja wroga w moim ciosie słabnie, moja redukcja w jego ciosie zostaje.
 assert.deepEqual([result.player.normal.incomingRacePct,result.enemy.normal.incomingRacePct,result.player.normal.criticalChancePct,result.enemy.normal.criticalChancePct],[8,10,50,40]);
});

test('[T-014] Obrócona Siła: tyle ataków, ile pełnych 10% przewagi, i część obrażeń wraca',()=>{
 const me=full({kiTree:free(4,'intMirror'),mindPct:30}),x=turn(me,full(),skill('mirror'));
 assert.deepEqual([x.actor.ki,x.target.mirrored],[90000,{left:3,pct:20}]);
 assert.equal(turn(x.actor,x.target,skill('mirror'),2).actor.ki,90000,'nie nakłada się');
 let foe=x.target,a=x.actor;const back=[];
 for(let round=1;round<=4;round++){const y=turn(foe,a,{kind:'normal'},round);foe=y.actor;a=y.target;back.push(by(y,'mirror')[0]);}
 assert.deepEqual(back,[200,200,200,undefined]);
 assert.equal(foe.hp,100000-600);
 // Bez 10% przewagi zostaje zwykły atak i KI; limit ataków z kreatora; wróg bez inteligencji = limit.
 assert.equal(turn(full({kiTree:int(4),mindPct:9}),full(),skill('mirror')).actor.ki,100000);
 assert.equal(turn(full({kiTree:int(4),mindPct:Infinity}),full(),skill('mirror')).target.mirrored.left,10);
 // Atakujący z Nienagannym Unikiem nie obrywa.
 assert.equal(turn(full({mirrored:{left:1,pct:20},perfect:{turns:4}}),full(),{kind:'normal'}).actor.hp,100000);
 // Start walki liczy przewagę.
 close(start(fighter({kiTree:int(4),intelligence:130})).player.mindPct,30);
});

test('[T-014] Dumna Postawa i Paraliż',()=>{
 let x=turn(full({kiTree:int(10),intelligence:1000}),full({armor:1e9,stunResistancePct:100}),skill('stance'));
 assert.deepEqual([x.actor.ki,by(x,'stance')[0],x.target.stunTurns],[94000,600,1]);
 assert.equal(turn(x.target,x.actor,{kind:'normal'},1).events[0].kind,'stunned');
 x=turn(full({kiTree:int(16),ki:100000}),full({armor:100}),skill('paralyze'));
 close(x.target.hp,30000);close(x.target.maxHp,30000);close(x.target.ki,30000);close(x.target.armor,30);
 assert.deepEqual([x.actor.ki,x.target.held],[85000,70]);
 // Na całą walkę: atak i atak technik −70%, drugi raz się nie rzuca.
 close(turn(x.target,full(),{kind:'normal'},1,()=>.999).events[0].damage,300);
 close(turn(x.target,full(),wave,1,()=>.999).events[0].damage,turn(full(),full(),wave,1,()=>.999).events[0].damage*.3);
 assert.equal(turn(full({kiTree:free(16,'intParalyze'),ki:100000}),x.target,skill('paralyze'),30).actor.ki,100000);
 // Boska forma, ochrona PvP i Nienaganny Unik blokują wszystkie trzy umiejętności.
 for(const over of [{protectedUntil:9},{passive:{blockNonDivine:{}}},{perfect:{turns:4}}])
  for(const [node,id] of [[4,'mirror'],[10,'stance'],[16,'paralyze']]){
   const y=turn(full({kiTree:int(node),mindPct:50}),full(over),skill(id));
   assert.deepEqual([y.target.hp,y.target.held,y.target.mirrored,y.target.stunTurns],[100000,undefined,undefined,0],id+' '+JSON.stringify(over));
  }
});

test('[T-014] Przechwycenie: ruch wroga przepada i wraca za darmo w następnym ataku',()=>{
 const thief=full({kiTree:int(8)});
 let x=turn(full(),thief,wave);
 assert.deepEqual([x.target.hp,x.actor.ki,x.events.map(e=>e.kind)],[100000,95000,['intercept']]);
 let y=turn(x.target,x.actor,{kind:'normal'},1,()=>.999);
 assert.deepEqual([y.events.map(e=>e.kind),y.actor.ki,y.actor.stolen],[['stolen','technique'],100000,undefined]);
 // Umiejętność drzewka: parametry wroga, bez KI i odnowienia złodzieja.
 x=turn(full({kiTree:int(16)}),thief,skill('paralyze'));
 assert.deepEqual([x.target.held,x.actor.ki],[undefined,85000]);
 y=turn(x.target,x.actor,{kind:'normal'},1,()=>.999);
 assert.deepEqual([y.target.held,y.actor.ki,y.actor.lastTechniqueRound],[70,100000,{}]);
 // Zwykłych ataków nie ma czym przechwycić, a drugi ruch czeka, aż zużyje pierwszy.
 assert.ok(!turn(full(),thief).events.some(e=>e.kind==='intercept'));
 assert.ok(!turn(full(),full({kiTree:int(8),stolen:{move:wave}}),wave).events.some(e=>e.kind==='intercept'));
 for(const move of [{kind:'guard',rank:1},{kind:'stun',rank:1},{kind:'bleed',rank:1},{kind:'kiStrike',rank:1}])
  assert.equal(turn(full(),thief,move).target.stolen.move.kind,move.kind);
 // Przechwycony ruch nie przepada na ogłuszenie.
 assert.ok(turn(full({stolen:{move:wave},stunTurns:1}),full(),{kind:'normal'}).actor.stolen);
});

test('[T-014] Czytanie Ruchów: ataki, techniki i umiejętności mogą chybić',()=>{
 const reader=full({kiTree:int(13)}),low=()=>.01;// 1% < 1,1%
 assert.equal(turn(full(),reader,{kind:'normal'},1,low).events[0].kind,'dodge');
 assert.equal(turn(full(),reader,wave,1,low).events.at(-1).kind,'dodge');
 assert.equal(turn(full(),reader,{kind:'normal'},1,()=>.02).events[0].kind,'hit');
 const x=turn(full({kiTree:other('speed',4)}),reader,skill('strike'),1,low);
 assert.deepEqual([x.target.hp,x.events[0].kind],[100000,'treeMiss']);
});

test('[T-014] Ostatnia Myśl: raz, także przeciw Dobiciu; odbicie nie przechodzi przez Nienaganny Unik',()=>{
 let x=turn(full(),full({kiTree:int(15),hp:500}));
 assert.deepEqual([x.target.hp,x.target.lastThought,x.actor.hp],[500,true,100000-300]);
 assert.ok(x.events.some(e=>e.kind==='lastThought'));
 assert.equal(turn(x.actor,x.target).target.hp,0,'tylko raz');
 // Cios, który nie zabija, jej nie zużywa.
 assert.equal(turn(full(),full({kiTree:int(15),hp:5000})).target.lastThought,undefined);
 // Dobicie (Siła, węzeł 13): 500 HP to mniej niż próg; Ostatnia Myśl ratuje i oddaje 30% zabranego HP.
 x=turn(full({kiTree:other('strength',13),attack:1}),full({kiTree:int(15),hp:500}));
 assert.deepEqual([x.target.hp,x.target.lastThought],[500-1,true]);
 close(100000-x.actor.hp,499*.3);
 // Atakujący z Nienagannym Unikiem nie dostaje odbitych obrażeń.
 x=turn(full({perfect:{turns:4}}),full({kiTree:int(15),hp:500}));
 assert.deepEqual([x.actor.hp,x.target.hp],[100000,500]);
});

test('[T-014] Nienaganny Unik omija też obrażenia oddawane przez formę',()=>{
 const stored={buffEffects:{endRelease:{pct:100}},formDamage:5000,buffTurns:0};
 const release=over=>turn(full(stored),full(over),{kind:'normal'},1,()=>.999).events.filter(e=>e.counter).map(e=>e.damage);
 assert.deepEqual([release({}),release({perfect:{turns:4}})],[[5000],[0]]);
 const counter=over=>turn(full({counter:{turns:1,pct:100,stored:700}}),full(over),{kind:'normal'},1,()=>.999).events.filter(e=>e.counter).map(e=>e.damage);
 assert.deepEqual([counter({}),counter({perfect:{turns:4}})],[[700],[0]]);
 assert.equal(turn(full({backlash:0}),full({backlash:400}),{kind:'normal'},1,()=>.999).actor.hp,99600);
 assert.equal(turn(full({perfect:{turns:4}}),full({backlash:400}),{kind:'normal'},1,()=>.999).actor.hp,100000,'odbicie też');
});

const enemy=(over={})=>({hp:1000000,max:1000000,intelligence:100,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0,...over});
const hero=(over={})=>({ki:100000,maxKi:100000,hp:1000,maxHp:1000,nextWaveAt:0,waveEnabled:false,attack:100,speed:1000,techniqueIntelligence:1000,techniquePvm:0,techniqueKi:0,techniqueValuePct:0,techniqueDamagePct:0,stunPct:0,bleedPct:0,bossDamagePct:0,...over});
const input=(mindPct=30)=>()=>({...hit,attack:100,armor:80,mindPct});
const attack=(h,e,random=()=>0,opts={},pct)=>heroWorldAttack(r,t,h,[e],0,input(pct),random,{boss:false,storySoldier:false,guardian:false,...opts});
const sum=x=>x.results.reduce((n,y)=>n+y.actual,0);
const strike=(h,random=()=>.999,opts={})=>enemyWorldAttack(r,h,{...hit,attack:100},random,{boss:false,monsterReductionPct:0,bossReductionPct:0,special:false,...opts});

test('[T-014] mapa: umiejętności odpalają się same i nie nakładają się',()=>{
 let h=hero({kiTree:free(4,'intMirror')}),e=enemy();attack(h,e);assert.deepEqual([h.ki,h.mirrored],[90000,{left:3,pct:20}]);
 attack(h,e);assert.equal(h.ki,90000);
 for(let i=0;i<3;i++)strike(h);
 assert.deepEqual([h.mirrored.left,h.backlash,h.hp],[0,60,700]);
 h=hero({kiTree:int(4)});attack(h,enemy(),()=>0,{},9);assert.equal(h.ki,100000,'za mała przewaga');
 h=hero({kiTree:int(10)});e=enemy();assert.equal(sum(attack(h,e)),600);assert.equal(enemyWorldTurn(e).stunned,true);
 h=hero({kiTree:int(10)});e=enemy();attack(h,e,()=>0,{noControl:true});assert.equal(e.fx?.stunTurns??0,0,'World Boss nie traci tury');
 // Paraliż działa też na World Bossy; wspólnemu bossowi (grupowemu) nie zabiera HP.
 h=hero({kiTree:int(16)});e=enemy();assert.equal(sum(attack(h,e,()=>0,{noControl:true,boss:true})),700000);
 assert.deepEqual([e.hp,weakenPct(e.fx),enemyWorldTurn(e).weaken],[300000,70,70]);
 h=hero({kiTree:free(16,'intParalyze')});e=enemy({fx:{stunTurns:0,bleedTurns:0,bleedDamage:0,held:70}});attack(h,e);assert.equal(h.ki,100000);
 // Obrona sparaliżowanego spada: 100 ataku na 80×0,3 obrony.
 assert.ok(sum(attack(h,e))>sum(attack(hero(),enemy())));
 h=hero({kiTree:int(16)});e=enemy();attack(h,e,()=>0,{sharedHp:true,noControl:true});assert.deepEqual([e.hp,e.fx.held],[1000000,70]);
 h=hero({kiTree:{...int(16),manual:true}});attack(h,enemy());assert.equal(h.ki,100000,'wyłącznik');
});

test('[T-014] mapa: Czytanie Ruchów, Ostatnia Myśl i Przechwycenie techniki bossa',()=>{
 let h=hero({kiTree:int(13)});assert.equal(strike(h,()=>.01).dodged,true);assert.equal(strike(h,()=>.02).dodged,false);
 h=hero({kiTree:int(15),hp:50});strike(h);assert.deepEqual([h.hp,h.lastThought,h.backlash],[50,true,30]);
 strike(h);assert.equal(h.hp,0);
 // Technika bossa Wieży Mocy: nie trafia i wraca w następnym ataku postaci.
 const boss={id:'b',hp:1e6,max:1e6,speed:1,intelligence:0,stunResistancePct:0,stunnedUntil:0,nextBleedAt:null,bleedTicks:0,bleedDamage:0,nextAttack:1e9,rewarded:false,casts:[{id:'x',level:1,powerPct:100}],castEveryMs:1000,nextCastAt:1000};
 const state={started:0,processedThrough:0,status:'running',mode:'boss',guardian:false,clockRules:legacyWorldClockRules,generation:0,kills:0,hero:hero({kiTree:int(8),attackSpeedPct:0,greenUntil:0,beans:{}}),enemies:[boss],nextHeroAttack:2000,nextRegen:1e9,nextZenUse:1e9};
 const context={combat:r,techniques:t,beans:{},regen:{hp:0,ki:0},monsterReductionPct:0,bossReductionPct:0,outgoing:()=>({...hit,attack:100}),incoming:()=>hit,consume:()=>false,onKill(){},random:()=>0,
  enemyCast:()=>({input:{...hit,attack:5000,technique:true},shots:[1,1]})};
 advanceWorldBattle(state,2000,context);
 assert.equal(state.hero.hp,1000,'technika nie trafiła');
 assert.deepEqual(state.log.map(x=>[x.side,x.kind,x.damage]),[['enemy','intercept',0],['hero','technique',10000],['enemy','intercept',0]]);
 assert.equal(state.hero.stolen,10000,'drugi rzut bossa znów przechwycony');
});

test('[T-014] mapa i wieże: start walki, bonusy, trening i stan grupowego bossa',()=>{
 const player=kiTree=>({kiTree,attributes:{strength:100,speed:100,endurance:100,intelligence:300,ki:100},attack:{min:1,max:1},armor:10});
 let p=player(int(12)),h={};applyKiTree(h,p,()=>0);assert.deepEqual([p.attributes.intelligence,h.insight],[450,true]);
 const base={character:{race_id:'saiyan'},equipment:[],bonuses:{critChance:20,critDamage:0,armorPenetration:0,criticalDamageReduction:30},attributes:{speed:100},attack:{min:1,max:1},armor:10,kiFight:100,
  fight:{strength:100,speed:100,endurance:100,intelligence:300,ki:100}};
 const foe={stats:{attack:100,defense:100,speed:100,intelligence:100,critChance:50,critDamage:5}};
 // 6: moje dodatnie bonusy +2; 11: bonusy wroga −11 (nie poniżej zera).
 let x=worldHitInputs({...base,kiTree:int(6)},foe,()=>0);
 assert.deepEqual([x.outgoing(false).criticalChancePct,x.outgoing(false).penetrationPct,x.incoming().criticalReductionPct],[22,0,32]);
 x=worldHitInputs({...base,kiTree:int(11)},foe,()=>0);
 assert.deepEqual([x.incoming().criticalChancePct,x.incoming().criticalBonusPct,x.outgoing(false).criticalChancePct],[39,0,20]);
 // 5, 7, 9 na mapie: przewaga 200 inteligencji.
 x=worldHitInputs({...base,kiTree:int(5,7,9)},foe,()=>0);
 close(x.incoming().extraHp,300);close(x.incoming().armor,10+300+22*3);close(x.outgoing(false).averageDamagePct,11);close(x.outgoing(true).heroKiBonus,22);
 const reward=(attribute,intTrainingPct)=>trainingReward(attribute,1,100,{intTrainingPct});
 assert.equal(reward('intelligence',6),reward('intelligence',0)+Math.floor(reward('intelligence',0)*.06));
 assert.equal(reward('ki',6),reward('ki',0));
 const state={insight:true,mirrored:{left:1,pct:20},lastThought:true};assert.deepEqual(keptEffects({...state,hp:1}),state);
 const target={hp:10,maxHp:100,kiTree:int(15),lastThought:true};assert.equal(hurt(target,100),10);
});

test('[T-014] Przechwycenie widać w przebiegu walki: na mapie dociera do gracza, w PvP mówi o okradzionym',()=>{
 const state={started:1,processedThrough:2,hero:{},enemies:[],log:[{at:2,side:'enemy',kind:'intercept',damage:0}]};
 assert.deepEqual(publicWorldStatus({status:'running',state},3).log.map(x=>x.kind),['intercept']);
 const view=storyBattleView({outcome:'win',rounds:1,player:{hp:1,ki:1},enemy:{hp:0,ki:1},log:[{side:'enemy',round:1,vitals:{player:{hp:1,ki:1},enemy:{hp:1,ki:1}},events:[{kind:'intercept',tree:'intercept'}]}]});
 assert.match(JSON.stringify(view.turns),/Ruch przechwycony/);
});
