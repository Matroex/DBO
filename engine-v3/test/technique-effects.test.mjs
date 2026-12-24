import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveTurn} from '../dist/domain/turn.js';
import {simulateDuel} from '../dist/domain/duel.js';
import {validateTechniqueDefinition,techniqueAtLevel} from '../src/character/technique-catalog.mjs';
import {resolveOwnedTechniqueMoves} from '../src/battle/duel-techniques.mjs';
import {resolveCombatLayout,dropLockedTechniques} from '../src/battle/combat-layout.mjs';
import {canPlaceCombatMove} from '../src/client/combat-placement.mjs';
import {effectList,effectDefaults,describeEffects} from '../src/client/technique-effects.mjs';
import {toForm,toData,five,activeDefaults} from '../src/client/technique-form.mjs';

const r={normalCritPct:120,techniqueCritPct:200,techniqueArmorPct:100,minimumDamagePct:10,armorDivisor:2};
const t={kiAttackFactor:0,intelligenceReductionFactor:0,maxIntelligenceReduction:.5,cooldownRounds:0};
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:0,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const fighter=(over={})=>({hp:1000,ki:1000,maxHp:1000,maxKi:1000,attack:100,armor:0,speed:100,intelligence:0,kiStat:0,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,normal:hit,technique:hit,stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{},...over});
const tech=(effects,over={})=>({kind:'technique',id:'x',cost:10,baseDamage:200,durationRounds:2,effects,...over});
const normal={kind:'normal'};
const turn=(a,d,m=normal,round=1,mode='pvm',random=()=>0)=>resolveTurn(r,t,a,d,m,round,mode,random);
const kinds=x=>x.events.map(e=>e.kind);

test('obrażenia: 0 przy efekcie to technika bez ciosu, bez efektu cios zostaje',()=>{
 const support=turn(fighter(),fighter(),tech({guard:{pct:50}},{baseDamage:0}));
 assert.equal(support.target.hp,1000);assert.deepEqual(kinds(support),['damageReduction']);
 assert.equal(turn(fighter(),fighter(),tech({pierce:{pct:1}})).target.hp,800);
});

test('seria ciosów przemiany: zwykły atak uderza kilka razy',()=>{
 const x=turn(fighter({passive:{series:{shots:3}}}),fighter());
 assert.deepEqual(x.events.map(e=>Math.round(e.damage)),[33,33,33]);
});

test('ładowanie: ustawione w turze 1 przy 3 turach strzela w 4, koszt raz, w międzyczasie zwykłe ataki',()=>{
 const move=tech({charge:{turns:3}},{baseDamage:500});
 let a=fighter(),d=fighter({hp:1e6}),x;
 const seen=[];
 for(let round=1;round<=4;round++){x=turn(a,d,round===1?move:normal,round);a=x.actor;d=x.target;seen.push(kinds(x));}
 assert.deepEqual(seen,[['charging','hit'],['hit'],['hit'],['technique']]);
 assert.equal(a.ki,990);assert.equal(d.hp,1e6-300-500);assert.equal(a.charge,undefined);
 // Ogłuszenie nie zatrzymuje ładowania: strzał w pierwszej wolnej turze.
 let s=turn(fighter(),fighter(),move,1).actor;s={...s,stunTurns:3};
 for(let round=2;round<=4;round++)s=turn(s,fighter(),normal,round).actor;
 assert.deepEqual(kinds(turn(s,fighter(),normal,5)),['technique']);
});

test('zbieranie energii: zabiera turę, sumuje się do rzutu, ogłuszenie nie kasuje, potem zero',()=>{
 const gather={kind:'gather',id:'x',bonusPct:50,cooldownRounds:4},use=tech(undefined);
 let x=turn(fighter(),fighter({hp:1e6}),gather,1);
 assert.deepEqual(kinds(x),['gather']);assert.equal(x.actor.ki,1000);assert.equal(x.target.hp,1e6);
 assert.deepEqual(kinds(turn(x.actor,x.target,gather,2)),['hit'],'odnowienie 4 tury: za wcześnie to zwykły atak');
 x=turn(x.actor,x.target,gather,6);
 x=turn({...x.actor,stunTurns:1},x.target,use,7);assert.deepEqual(kinds(x),['stunned']);
 x=turn(x.actor,x.target,use,8);assert.equal(x.events[0].damage,400);assert.equal(x.actor.gathered.x,0);
 assert.equal(turn(x.actor,x.target,use,9).events[0].damage,200);
 // Nawet przy odnowieniu 0 nie dwa razy pod rząd.
 const zero={...gather,cooldownRounds:0},first=turn(fighter(),fighter(),zero,1);
 assert.deepEqual(kinds(turn(first.actor,first.target,zero,2)),['hit']);
});

test('kradzież życia: z obrażeń techniki, nie ponad maksimum',()=>{
 assert.equal(turn(fighter({hp:500}),fighter(),tech({lifesteal:{pct:50}})).actor.hp,600);
 assert.equal(turn(fighter({hp:990}),fighter(),tech({lifesteal:{pct:50}})).actor.hp,1000);
});

for(const [name,key,stat] of [['regeneracja HP','regenHp','hp'],['regeneracja KI','regenKi','ki']])
 test(name+': przez N własnych tur, także w ogłuszeniu',()=>{
  let a=turn(fighter({hp:500,ki:500}),fighter({hp:1e6}),tech({[key]:{pct:10}},{cost:0})).actor;
  const start=a[stat],gained=[];
  a={...a,stunTurns:1};
  for(let round=2;round<=4;round++){a=turn(a,fighter({hp:1e6}),normal,round).actor;gained.push(a[stat]-start);}
  assert.deepEqual(gained,[100,200,200]);
 });

test('wyssanie KI: zabiera przeciwnikowi i daje sobie',()=>{
 const x=turn(fighter({ki:500}),fighter({ki:50}),tech({drainKi:{pct:10}},{cost:0}));
 assert.equal(x.target.ki,0);assert.equal(x.actor.ki,550);
});

test('ogłuszenie: szansa, czas w turach ogłuszonego, odporność',()=>{
 assert.equal(turn(fighter(),fighter(),tech({stun:{chancePct:50}})).target.stunTurns,2);
 assert.equal(turn(fighter(),fighter({stunResistancePct:100}),tech({stun:{chancePct:50}})).target.stunTurns,0);
 assert.equal(turn(fighter(),fighter(),tech({stun:{chancePct:50}}),1,'pvm',()=>.6).target.stunTurns,0);
});

test('krwawienie: % zadanych obrażeń na początku tur ofiary',()=>{
 const x=turn(fighter(),fighter(),tech({bleed:{damagePct:10}}));
 assert.equal(x.target.bleedTurns,2);assert.equal(x.target.bleedDamage,20);
 assert.equal(turn(x.target,x.actor,normal,2).actor.hp,780);
});

test('tarcza: pochłania obrażenia i wygasa po N turach właściciela',()=>{
 let a=turn(fighter(),fighter(),tech({shield:{pct:15}},{baseDamage:0})).actor;
 const x=turn(fighter(),a,normal,1);assert.equal(x.target.hp,1000);assert.equal(x.target.techShield,50);
 a=turn(x.target,fighter(),normal,2).actor;assert.equal(a.techShield,50);
 assert.equal(turn(a,fighter(),normal,3).actor.techShield,0);
});

test('redukcja obrażeń: przez N tur właściciela',()=>{
 let a=turn(fighter(),fighter(),tech({guard:{pct:30}},{baseDamage:0,durationRounds:1})).actor;
 assert.equal(turn(fighter(),a).target.hp,930);
 a=turn(a,fighter(),normal,2).actor;
 assert.equal(turn(fighter(),a,normal,2).target.hp,900);
});

test('unik: szansa na uniknięcie całego ataku, efekty nie wchodzą',()=>{
 const a=turn(fighter(),fighter(),tech({dodge:{chancePct:50}},{baseDamage:0})).actor;
 const x=turn(fighter(),a,tech({stun:{chancePct:100}}));
 assert.deepEqual(kinds(x),['dodge']);assert.equal(x.target.hp,1000);assert.equal(x.target.stunTurns,0);
 assert.equal(turn(fighter(),a,normal,1,'pvm',()=>.9).target.hp,900);
});

test('przebicie obrony: technika pomija część pancerza',()=>{
 const d=()=>fighter({armor:200});
 const plain=1000-turn(fighter(),d(),tech(undefined)).target.hp,pierced=1000-turn(fighter(),d(),tech({pierce:{pct:100}})).target.hp;
 assert.equal(pierced,150);assert.ok(plain<pierced);
});

test('dobicie: bonus tylko poniżej progu HP',()=>{
 const move=tech({execute:{belowHpPct:30,bonusPct:50}});
 assert.equal(turn(fighter(),fighter({hp:301}),move).target.hp,101);
 assert.equal(turn(fighter(),fighter({hp:299}),move).events[0].damage,299);
 assert.equal(turn(fighter(),fighter({hp:299,maxHp:2000}),tech({execute:{belowHpPct:10,bonusPct:50}})).target.hp,99);
});

test('kumulacja: oddaje przyjęte obrażenia po N turach właściciela',()=>{
 let a=turn(fighter(),fighter({hp:1e6}),tech({counter:{returnPct:200}},{baseDamage:0})).actor;
 a=turn(fighter(),a,normal,1).target;
 a=turn(a,fighter({hp:1e6}),normal,2).actor;
 a=turn(fighter(),a,normal,2).target;
 const x=turn(a,fighter({hp:1e6}),normal,3);
 assert.deepEqual([x.events[0].counter,x.events[0].damage],[true,400]);assert.equal(x.actor.counter,undefined);
});

test('cukierek: przeciwnik traci turę, potem przez N tur zadaje mniej',()=>{
 let d=turn(fighter(),fighter(),tech({candy:{weakenPct:50}})).target;
 let x=turn(d,fighter(),normal,1);assert.deepEqual(kinds(x),['stunned']);d=x.actor;
 const hits=[];
 for(let round=2;round<=4;round++){x=turn(d,fighter(),normal,round);d=x.actor;hits.push(1000-x.target.hp);}
 assert.deepEqual(hits,[50,50,100]);
});

test('przemiana PvP: efekty działają tylko dopóki trwa przemiana',()=>{
 const move={kind:'transformation',id:'k',costKi:0,costHpPct:0,damagePct:0,durationTurns:2,cooldownRounds:12,backlash:1,effects:{lifesteal:{pct:100},shield:{pct:10}}};
 let a=turn(fighter({hp:500}),fighter({hp:1e6}),move,1,'pvp',()=>.9).actor;
 assert.equal(a.shield,100);
 const hp=[];
 for(let round=2;round<=4;round++){a=turn(a,fighter({hp:1e6}),normal,round,'pvp',()=>.9).actor;hp.push(a.hp);}
 assert.deepEqual(hp,[600,700,700]);assert.equal(a.shield,0);
});

test('włączenie przemiany nie kasuje tarczy z techniki, a kumulacja przemiany wraca po kumulacji z techniki',()=>{
 const kaioken={kind:'transformation',id:'k',costKi:0,costHpPct:0,damagePct:0,durationTurns:2,cooldownRounds:12,backlash:1};
 assert.equal(turn(fighter({techShield:50,techShieldTurns:3}),fighter(),kaioken,1,'pvp',()=>.9).actor.techShield,50);
 let a=fighter({passive:{counter:{rounds:5,returnPct:100}},counter:{turns:1,pct:100,stored:0}});
 a=turn(a,fighter(),normal,2).actor;
 assert.equal(a.counter.every,5);
});

test('przemiana PvM: efekty od pierwszej tury walki (tarcza przed ciosem przeciwnika)',()=>{
 const side=over=>({fighter:fighter(over),moves:[],enemyStatsReductionPct:0});
 const duel=simulateDuel(r,t,{maxRounds:1},side({speed:1,passive:{shield:{pct:50},regenHp:{pct:5}}}),side(),'pvm',()=>0);
 assert.equal(duel.player.hp,1000);assert.equal(duel.player.shield,400);
});

const levels=effects=>five(()=>({...activeDefaults(),effects}));
const definition=effects=>({id:'genki',name:'Genki',cost:100,baseDamage:100,levels:levels(effects)});
const fieldOf=data=>{try{validateTechniqueDefinition(data,data.id);return null;}catch(e){return e.details.field;}};

test('walidacja: każdy efekt z domyślnymi wartościami przechodzi, błąd wskazuje pole',()=>{
 for(const passive of [false,true])for(const {id} of effectList(passive)){
  const effects={[id]:effectDefaults(id,passive)};
  const form={costKi:1,costHpPct:1,statMultiplier:2,damagePct:1,durationMinutes:1,durationRounds:3,cooldownRounds:1,backlashMultiplier:1,effects,...effectList(passive,true).some(e=>e.id===id)&&{pvmEffects:effects}};
  const data=passive?{id:'f',name:'F',cost:0,baseDamage:0,kind:'transformation',formId:'kaioken',levels:five(()=>form)}:definition(effects);
  assert.equal(fieldOf(data),null,id);
  assert.equal(describeEffects(effects).length,1);
 }
 assert.equal(fieldOf(definition({stun:{chancePct:101}})),'levels.0.effects.stun.chancePct');
 assert.equal(fieldOf(definition({series:{shots:2}})),'levels.0.effects.series');
 const uneven=definition({stun:{chancePct:10}});delete uneven.levels[3].effects;
 assert.equal(fieldOf(uneven),'levels.3.effects');
});

test('kreator zapisuje efekty bez strat, ruchy z układu niosą wartości poziomu',()=>{
 const data=definition({gather:{bonusPct:50,cooldownRounds:4},stun:{chancePct:10}});
 data.levels[1].effects={gather:{bonusPct:80,cooldownRounds:4},stun:{chancePct:20}};
 const saved=toData(toForm(data));assert.deepEqual(saved.levels,data.levels);
 const owned=techniqueAtLevel({...validateTechniqueDefinition(saved,'genki'),level:2});
 const moves=resolveOwnedTechniqueMoves(resolveCombatLayout(['gather:genki','tech:genki',...Array(19).fill(null)],{},[owned]),[owned]);
 assert.deepEqual(moves[0],{kind:'gather',id:'genki',bonusPct:80,cooldownRounds:4});
 assert.equal(moves[1].effects.stun.chancePct,20);assert.equal(moves[1].durationRounds,1);
});

test('układ: zbieranie ma własne odnowienie, nigdy dwa pod rząd; bez efektu ruch znika',()=>{
 const owned=cooldownRounds=>[{id:'genki',effects:{gather:{bonusPct:1,cooldownRounds}}}];
 const moves=Array(21).fill(null);moves[0]='gather:genki';
 assert.equal(canPlaceCombatMove(moves,4,'gather:genki',owned(4)),false);
 assert.equal(canPlaceCombatMove(moves,5,'gather:genki',owned(4)),true);
 assert.equal(canPlaceCombatMove(moves,1,'gather:genki',owned(0)),false);
 assert.equal(canPlaceCombatMove(moves,1,'tech:genki',owned(4)),true);
 assert.deepEqual(dropLockedTechniques(['gather:genki','tech:genki'],[{id:'genki'}]),[null,'tech:genki']);
});

test('seria ciosów: ogłuszenie, krwawienie i zniszczenie losują się raz na atak',()=>{
 const rolls=over=>{let n=0;turn(fighter({passive:{series:{shots:5}},...over}),fighter(),normal,1,'pvp',()=>{n++;return .99;});return n;};
 const chances={stunChancePct:50,bleedChancePct:50,destructionPct:50};
 assert.equal(rolls(chances)-rolls({}),3);
 const x=turn(fighter({passive:{series:{shots:5}},...chances}),fighter(),normal,1,'pvp');
 for(const kind of ['stun','bleed','destruction'])assert.equal(kinds(x).filter(k=>k===kind).length,1,kind);
});

test('naładowany strzał nie przejmuje krytyka kiStrike z tej tury',()=>{
 const charged=turn(fighter(),fighter({hp:1e6}),tech({charge:{turns:1}}),1);
 const shot=turn(charged.actor,charged.target,{kind:'kiStrike',rank:100},2,'pvm',()=>.99);
 assert.deepEqual([shot.events[0].damage,shot.events[0].critical],[200,false]);
});

test('krwawienie przemiany nie nadpisuje mocniejszego z techniki',()=>{
 const x=turn(fighter({passive:{bleed:{damagePct:5,rounds:5}}}),fighter(),tech({bleed:{damagePct:50}}));
 assert.deepEqual([x.target.bleedDamage,x.target.bleedTurns],[100,2]);
});

test('PvP: ochrona zatrzymuje oddanie skumulowanych obrażeń, tarcza i krwawienie działają',()=>{
 const counter={counter:{turns:1,pct:100,stored:300}};
 assert.equal(turn(fighter(counter),fighter({protectedUntil:2}),normal,2,'pvp',()=>.9).events[0].damage,0);
 assert.equal(turn(fighter(counter),fighter(),normal,2,'pvp',()=>.9).events[0].damage,300);
 const x=turn(fighter(),fighter({techShield:50}),tech({bleed:{damagePct:10},stun:{chancePct:100}}),1,'pvp');
 assert.equal(x.target.hp,850);assert.equal(x.target.bleedDamage,15);assert.equal(x.target.stunTurns,2);
});

test('tarcza z techniki nie kasuje stałej tarczy przemiany PvM',()=>{
 let a=turn(fighter({shield:400}),fighter(),tech({shield:{pct:10}},{baseDamage:0,durationRounds:1})).actor;
 assert.deepEqual([a.shield,a.techShield],[400,100]);
 a=turn(fighter({attack:150}),a).target;
 assert.deepEqual([a.shield,a.techShield],[350,0]);
 assert.equal(turn(a,fighter(),normal,2).actor.shield,350);
});

test('walidacja: obrażenia 0 tylko z efektami wspierającymi, kumulacja PvP nie dłuższa niż przemiana',()=>{
 for(const id of ['charge','gather','pierce','execute','lifesteal','bleed'])
  assert.equal(fieldOf({...definition({}),levels:five(()=>({...activeDefaults(),baseDamage:0,effects:{[id]:effectDefaults(id,false)}}))}),'levels.0.baseDamage',id);
 assert.equal(fieldOf({...definition({}),levels:five(()=>({...activeDefaults(),baseDamage:0,effects:{stun:{chancePct:5}}}))}),null);
 const form=rounds=>({costKi:1,costHpPct:1,statMultiplier:2,damagePct:1,durationMinutes:1,durationRounds:3,cooldownRounds:1,backlashMultiplier:1,effects:{counter:{rounds,returnPct:100}},pvmEffects:{counter:{rounds:9,returnPct:100}}});
 const data=rounds=>({id:'f',name:'F',cost:0,baseDamage:0,kind:'transformation',formId:'kaioken',levels:five(()=>form(rounds))});
 assert.equal(fieldOf(data(3)),null);assert.equal(fieldOf(data(4)),'levels.0.effects.counter.rounds');
});

const rounded=x=>x.events.filter(e=>e.damage!==undefined).map(e=>Math.round(e.damage));
const samples=values=>{let i=0;return ()=>values[i++]??.99;};

test('[41a] seria techniki: suma dzielona po równo, premia % sumy na cios, Działo KI bez zmian',()=>{
 assert.deepEqual(rounded(turn(fighter(),fighter(),tech(undefined,{shots:4}))),[50,50,50,50]);
 assert.deepEqual(rounded(turn(fighter(),fighter(),tech({seriesBonus:{pct:10}},{shots:4}))),[70,70,70,70]);
 assert.deepEqual(rounded(turn(fighter(),fighter(),tech(undefined,{id:'dzialo_ki',shots:3}))),[200,180,162]);
});

test('[41a] seria: każdy cios chybia i krytykuje osobno, Działo KI ma jeden rzut na unik',()=>{
 const evading=()=>fighter({evade:{pct:50,turns:2}}),critical=fighter({technique:{...hit,criticalChancePct:50}});
 assert.deepEqual(kinds(turn(fighter(),evading(),tech(undefined,{shots:3}),1,'pvm',samples([.1,.9,.1]))),['dodge','technique','dodge']);
 assert.deepEqual(kinds(turn(fighter(),evading(),tech(undefined,{id:'dzialo_ki',shots:3}),1,'pvm',samples([.1]))),['dodge']);
 assert.deepEqual(turn(critical,fighter(),tech(undefined,{shots:2}),1,'pvm',samples([.1,.9])).events.map(e=>e.critical),[true,false]);
});

test('[41a] krytyk: szansa dodana do zwykłej i mnożnik, tylko dla tego ataku',()=>{
 const x=turn(fighter(),fighter(),tech({crit:{chancePct:25,multiplier:3}}),1,'pvm',()=>.2);
 assert.deepEqual([x.events[0].critical,x.events[0].damage],[true,600]);
 assert.equal(turn(fighter(),fighter(),tech({crit:{chancePct:25,multiplier:3}}),1,'pvm',()=>.3).events[0].damage,200);
 assert.equal(turn(fighter(),fighter(),tech({crit:{chancePct:100,multiplier:1}})).events[0].damage,400,'zwykły mnożnik technik ×2 zostaje');
 assert.equal(turn(x.actor,fighter(),normal,2,'pvm',()=>.2).events[0].critical,false);
});

test('[41a] nie do uniknięcia: omija unik z szybkości, efektów i PvP; tarcza i redukcja działają',()=>{
 const d=()=>fighter({speed:1e9,evade:{pct:90,turns:2},passive:{dodge:{chancePct:90}},angelDodgePct:100,incomingCount:4,techShield:50,reduce:{pct:50,turns:2}});
 assert.deepEqual(kinds(turn(fighter(),d(),tech(undefined),1,'pvp')),['dodge']);
 assert.equal(turn(fighter(),d(),tech({unavoidable:{}}),1,'pvp').target.hp,950);
 const fast=fighter({speed:1e9});
 assert.equal(turn(fighter(),fast,tech(undefined)).target.hp,1000);
 assert.equal(turn(fighter(),fast,tech({unavoidable:{}})).target.hp,800);
});

test('[41a] koszt HP: % aktualnego HP razem z KI, nie zabija, płatny raz przy ładowaniu',()=>{
 const move=tech({hpCost:{pct:10}});
 const x=turn(fighter({hp:500}),fighter(),move);
 assert.equal(x.actor.hp,450);assert.deepEqual(x.events[0],{kind:'hpCost',hpCost:50});
 assert.equal(turn(fighter({hp:1}),fighter(),tech({hpCost:{pct:95}})).actor.hp,1);
 assert.equal(turn(fighter({ki:0}),fighter(),move).actor.hp,1000);
 const charged=turn(fighter(),fighter(),tech({hpCost:{pct:10},charge:{turns:1}}));
 assert.equal(charged.actor.hp,900);assert.equal(turn(charged.actor,charged.target,normal,2).actor.hp,900);
});

test('[41a] Wchłonięcie: zabiera pięć statystyk na N tur, bez HP i paska KI, nie nakłada się',()=>{
 const move=tech({absorb:{pct:20,rounds:2}},{baseDamage:0});
 const foe=()=>fighter({attack:200,armor:50,speed:300,intelligence:400,kiStat:500,hp:1e6,maxHp:1e6});
 let x=turn(fighter(),foe(),move,1);
 assert.deepEqual(x.actor.absorbed,{turns:2,attack:40,armor:10,speed:60,intelligence:80,ki:100});
 assert.deepEqual([x.actor.hp,x.actor.maxKi,x.target.hp,x.target.ki],[1000,1000,1e6,1000]);
 assert.equal(1000-turn(x.target,x.actor,normal,1).target.hp,155,'atak 200−40 w pancerz 0+10');
 const again=turn(x.actor,x.target,move,2);
 assert.ok(!kinds(again).includes('absorb'));assert.equal(again.actor.absorbed.turns,1);
 let a=again.actor,dealt=[];
 for(let round=3;round<=4;round++){x=turn(a,foe(),normal,round,'pvm',()=>.9);a=x.actor;dealt.push(Math.round(x.events[0].damage));}
 assert.deepEqual(dealt,[120,75]);assert.equal(a.absorbed,undefined);
});

test('[41a] kreator: nowe efekty przechodzą walidację i opis; przemiana ich nie ma',()=>{
 const effects={crit:{chancePct:10,multiplier:2},unavoidable:{},hpCost:{pct:10},absorb:{pct:5,rounds:5},seriesBonus:{pct:10}};
 assert.equal(fieldOf(definition(effects)),null);
 assert.deepEqual(describeEffects(effects),['Krytyk: szansa 10%, obrażenia krytyka ×2','Nie do uniknięcia','Koszt HP: 10%','Wchłonięcie: 5%, tury: 5','Premia za cios serii: 10%']);
 assert.deepEqual(toData(toForm(definition(effects))).levels[0].effects,effects);
 assert.deepEqual(effectList(true).filter(e=>Object.hasOwn(effects,e.id)).map(e=>e.id),['seriesBonus']);
});

test('[41a] seria dzieli pancerz: bez premii tyle co jeden cios, premia działa też przeciw obronie',()=>{
 const sum=(effects,over)=>rounded(turn(fighter(),fighter({armor:200}),tech(effects,over))).reduce((a,b)=>a+b,0);
 assert.equal(sum(undefined),100);
 assert.equal(sum(undefined,{shots:4}),100);
 assert.equal(sum({seriesBonus:{pct:10}},{shots:4}),140);
 assert.equal(sum(undefined,{id:'dzialo_ki',shots:3}),100+80+62);
});
test('[46b] opis techniki pokazuje, ile ogłuszenia i przebicia działa',()=>{
 assert.deepEqual(describeEffects({stun:{chancePct:25},pierce:{pct:100}},100),['Ogłuszenie: szansa 25% (działa 20%)','Przebicie obrony: 100% (działa 50%)']);
});
