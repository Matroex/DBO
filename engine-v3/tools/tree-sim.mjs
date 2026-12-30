// [T-011] Siła ścieżek drzewka w pojedynku: prawdziwy silnik (dist/domain) i zasady z balance-content.json.
// Dwie takie same postacie wzorcowe, jedna z kupionymi węzłami. Bez sprzętu i przemian.
// node tools/tree-sim.mjs [liczba walk]  (po npm run build)
import {readFile} from 'node:fs/promises';
import {simulateDuel} from '../dist/domain/duel.js';
import {defaultRebirthRules,kiTreeOf} from '../src/content/rebirth-rules.mjs';

const content=JSON.parse(await readFile(new URL('./balance-content.json',import.meta.url),'utf8'));
const rules=id=>content.find(d=>d.kind==='combat_rules'&&d.id===id).data;
const attributes=rules('attributes'),vitals=rules('vitals'),hitRules=rules('hit'),techniques=rules('techniques'),duelRules=rules('duel');
const fights=Number(process.argv[2])||4000;
let seed=1;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
const hit={attack:0,armor:0,attackerSpeed:0,defenderSpeed:0,technique:false,penetrationPct:0,criticalChancePct:10,criticalBonusPct:0,criticalReductionPct:0,averageDamagePct:0,outgoingRacePct:0,incomingRacePct:0,techniqueReductionPct:0,intelligenceReduction:0,guardReduction:0};
const tree=defaultRebirthRules.tree;
const names={strength:'Siła',endurance:'Wytrzymałość',ki:'Energia KI',speed:'Szybkość',intelligence:'Inteligencja'};
const build=(path,pick)=>pick?{...kiTreeOf(tree,path,0,Array.from({length:16},(_,i)=>pick(i+1))),perStrength:attributes.attackPerStrength,perEndurance:attributes.defensePerEndurance}:undefined;
// Atak z broni (ułamek siły): bez niego obrona zjada ciosy i walki kończą się remisami.
const weapon=.2;
// Każda postać w każdej walce ma inną broń (±30% ataku), inaczej mały bonus nie zmienia liczby ciosów do wygranej.
const spread=()=>.7+.6*random();
// Układ ruchów: umiejętności drzewka w stałych turach, reszta zwykłe ataki; w drugim scenariuszu w 4. turze technika.
let technique=false;
function moves(path,stats,kiTree){
 const at=kiTree?{ki:{overload:0,zap:1,drain:2},endurance:{wave:0,charge:1,regen:5},strength:{crush:0,daze:1,rage:10},speed:{perfect:0,confuse:1,strike:2},intelligence:{paralyze:0,mirror:1,stance:2}}[path]:{};
 return Array.from({length:duelRules.maxRounds},(_,i)=>{
  const skill=Object.keys(at).find(k=>at[k]===i);
  if(skill)return {kind:'tree',id:skill};
  return technique&&i===3?{kind:'technique',id:'fala',cost:Math.round(stats.ki*.05),baseDamage:stats.strength*.3,cooldownRounds:13}:{kind:'normal'};
 });
}
function side(path,kiTree,scale,faster=1,smarter=1){
 const s=Object.fromEntries(['strength','speed','endurance','intelligence','ki'].map(k=>[k,100000*scale*(k==='speed'?faster:k==='intelligence'?smarter:1)]));
 return {enemyStatsReductionPct:0,moves:moves(path,s,kiTree),fighter:{...kiTree&&{kiTree},
  hp:vitals.baseHp+s.endurance*vitals.hpPerEndurance,ki:vitals.baseKi+s.ki*vitals.kiPerKi,attack:s.strength*(attributes.attackPerStrength+weapon)*spread(),armor:s.endurance*attributes.defensePerEndurance,
  strength:s.strength,endurance:s.endurance,speed:s.speed,intelligence:s.intelligence,kiStat:s.ki,techniquePvm:0,techniquePvp:0,techniqueValuePct:0,techniqueDamagePct:0,
  normal:hit,technique:{...hit,technique:true},stunChancePct:0,stunResistancePct:0,bleedTurns:0,bleedDamage:0,stunTurns:0,guardTurns:0,guardReduction:0,lastTechniqueRound:{}}};
}
// Procent wygranych strony A. Po limicie rund wygrywa ten z większym % HP (w grze to remis). Strony zamieniają się, żeby kolejność nie pomagała.
function winPct(a,b){
 seed=1;let score=0;
 for(let i=0;i<fights;i++){
  const swap=i%2===1,result=simulateDuel(hitRules,techniques,duelRules,swap?b():a(),swap?a():b(),'pvp',random);
  const left=key=>result[key].hp/result[key].maxHp,first=result.outcome==='draw'?(Math.abs(left('player')-left('enemy'))<1e-9?.5:Number(left('player')>left('enemy'))):Number(result.outcome==='win');
  score+=swap?1-first:first;
 }
 return Math.round(score/fights*100);
}
const header='\n| wariant | równy przeciwnik | o 25% silniejszy | o 50% silniejszy |\n|---|---|---|---|';
const row=(label,path,pick)=>console.log('| '+label+' | '+[1,1.25,1.5].map(scale=>winPct(()=>side(path,build(path,pick),1),()=>side(path,undefined,scale))+'%').join(' | ')+' |');
console.log('Walk na wariant: '+fights+'. Odsetek wygranych postaci z drzewkiem.');
for(technique of [false,true]){
 console.log('\n### Cała ścieżka, '+(technique?'z techniką w 4. turze':'bez technik')+header);
 row('bez drzewka','endurance',null);
 for(const level of [2,4,6,10])row('Wytrzymałość, poziom '+level,'endurance',()=>level);
 for(const level of [2,4,6,10])row('Siła, poziom '+level,'strength',()=>level);
 row('Energia KI, poziom 10','ki',()=>10);
 for(const level of [2,4,6,10])row('Szybkość, poziom '+level,'speed',()=>level);
 for(const level of [2,4,6,10])row('Inteligencja, poziom '+level,'intelligence',()=>level);
 for(const [one,two] of [['strength','endurance'],['strength','ki'],['endurance','ki'],['speed','strength'],['speed','endurance'],['speed','ki'],['intelligence','strength'],['intelligence','endurance'],['intelligence','ki'],['intelligence','speed']])
  console.log(names[one]+' przeciw: '+names[two]+' (oba poziom 10): wygrane pierwszej '+winPct(()=>side(one,build(one,()=>10),1),()=>side(two,build(two,()=>10),1))+'%');
}
technique=false;
for(const path of ['intelligence','speed','strength','endurance']){
 console.log('\n### Pojedyncze węzły: '+names[path]+' (poziom 10, bez reszty, bez technik)'+header);
 for(let n=4;n<=16;n++)if(n!==14)row(n+'. '+tree.paths[path][n-1].name,path,i=>i===n?10:0);
}

// [T-013] Większość węzłów Szybkości działa tylko przy przewadze szybkości, a kontry po uniku.
console.log('\n### Szybkość, gdy postać z drzewkiem jest szybsza (reszta statystyk równa, bez technik)\n| wariant | 1,5× szybsza | 2× szybsza | 3× szybsza |\n|---|---|---|---|');
for(const [label,pick] of [['bez drzewka',null],['cała ścieżka, poziom 10',()=>10],['tylko Seria Ciosów',i=>i===9?10:0],['tylko obie kontry',i=>i===5||i===13?10:0],['bez kontr',i=>i===5||i===13?0:10],['bez Serii Ciosów',i=>i===9?0:10]])
 console.log('| '+label+' | '+[1.5,2,3].map(f=>winPct(()=>side('speed',build('speed',pick),1,f),()=>side('speed',undefined,1))+'%').join(' | ')+' |');
// Ile obrażeń w jednej długiej walce pochodzi z kontr i serii.
for(const scale of [1,2]){
const share={zwykłe:0,kontra:0,odpowiedź:0};let turns=0;
seed=1;
for(let i=0;i<500;i++){
 const result=simulateDuel(hitRules,techniques,duelRules,{...side('speed',build('speed',()=>10),1,scale),moves:[]},side('speed',undefined,1),'pvp',random);
 for(const entry of result.log){turns++;for(const e of entry.events){
  if(e.tree==='counter')share.kontra+=e.damage;else if(e.tree==='reply')share.odpowiedź+=e.damage;else if(entry.side==='player'&&e.kind==='hit')share.zwykłe+=e.damage;
 }}
}
const total=Object.values(share).reduce((a,b)=>a+b,0);
console.log('\nSkąd obrażenia postaci z pełną ścieżką przy '+scale+'× szybkości, bez umiejętności (500 walk): '+Object.entries(share).map(([k,v])=>k+' '+Math.round(v/total*100)+'%').join(', ')+'. Średnia długość walki: '+Math.round(turns/500)+' tur.');
}

// [T-014] Węzły przewagi Inteligencji działają tylko, gdy postać jest mądrzejsza od przeciwnika.
console.log('\n### Inteligencja, gdy postać z drzewkiem jest mądrzejsza (reszta statystyk równa, bez technik)\n| wariant | 1,3× mądrzejsza | 2× mądrzejsza | 2× mądrzejsza, przeciwnik o 50% silniejszy |\n|---|---|---|---|');
for(const [label,pick] of [['bez drzewka',null],['cała ścieżka, poziom 10',()=>10],['bez Paraliżu',i=>i===16?0:10],['tylko Paraliż',i=>i===16?10:0],['tylko Paraliż, poziom 0',i=>i===16?1e-9:0],['tylko Obrócona Siła',i=>i===4?10:0],['tylko Tarcza Umysłu i Geniusz',i=>i===5||i===9?10:0]])
 console.log('| '+label+' | '+[[1,1.3],[1,2],[1.5,2]].map(([scale,f])=>winPct(()=>side('intelligence',build('intelligence',pick),1,1,f),()=>side('intelligence',undefined,scale))+'%').join(' | ')+' |');
for(const scale of [1.5,2,3])console.log('Paraliż w pojedynkę przeciw silniejszemu o '+Math.round((scale-1)*100)+'%: '+[0,2,6,10].map(level=>'poziom '+level+': '+winPct(()=>side('intelligence',build('intelligence',i=>i===16?(level||1e-9):0),1),()=>side('intelligence',undefined,scale))+'%').join(', '));
