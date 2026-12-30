import {displayNumber} from './display-number.mjs';

const outcomes={win:'Zwycięstwo',loss:'Porażka',draw:'Remis'};
const events={hit:'Atak',technique:'Technika',dodge:'Unik',guard:'Obrona',transformation:'Przemiana',doubleAttack:'Dodatkowy atak',revive:'Powrót do życia',reviveTarget:'Cel wraca do życia',formEnd:'Koniec formy (brak KI)',formUpkeep:'Utrzymanie formy',stun:'Ogłuszenie',stunned:'Pominięta tura',bleed:'Krwawienie',bleedTick:'Obrażenia od krwawienia',heal:'Leczenie',kiRegen:'Odzyskane KI',kiDrain:'Wyssane KI',shield:'Tarcza',damageReduction:'Redukcja obrażeń',evasion:'Gotowość do uniku',charging:'Ładowanie',gather:'Zbieranie energii',accumulate:'Kumulacja obrażeń',candy:'Zamiana w cukierka',hpCost:'Koszt HP',absorb:'Wchłonięcie',blocked:'Zablokowany atak',drain:'Utrata życia (długa walka)'};
// [T-009] Zdarzenia drzewka Energii KI.
const treeEvents={zap:'Porażenie KI',drain:'Wyssanie KI',overload:'Przeładowanie KI',disintegrate:'Dezintegracja',wave:'Fala Uderzeniowa',regen:'Regeneracja',charge:'Ostatni Szturm',reflect:'Odbite obrażenia',crush:'Miażdżący Cios',daze:'Przytłoczenie',rage:'Szał',weak:'Słaby punkt',third:'Trzeci Cios',execute:'Dobicie',strike:'Błyskawiczny Cios',confuse:'Dezorientacja',perfect:'Nienaganny Unik',counter:'Kontra',reply:'Błyskawiczna Odpowiedź',mirror:'Obrócona Siła',stance:'Dumna Postawa',paralyze:'Paraliż',intercept:'Ruch przechwycony',stolen:'Przechwycony ruch',lastThought:'Ostatnia Myśl'};
const eventName=event=>event.tree?treeEvents[event.tree]+(event.kind==='treeMiss'?' (chybione)':''):event.counter?'Oddane obrażenia':Object.hasOwn(events,event.kind)?events[event.kind]:event.kind;
export function storyBattleView(battle){
 if(!battle||!Object.hasOwn(outcomes,battle.outcome)||!Number.isSafeInteger(battle.rounds)||battle.rounds<0||!Array.isArray(battle.log)||!battle.player||!battle.enemy)throw Error('invalid_story_battle');
 const format=n=>Number.isFinite(n)?displayNumber(n):'—';
 return {summary:outcomes[battle.outcome]+' · rundy: '+battle.rounds,player:'Gracz · HP: '+format(battle.player.hp)+' · KI: '+format(battle.player.ki),enemy:'Przeciwnik · HP: '+format(battle.enemy.hp)+' · KI: '+format(battle.enemy.ki),turns:battle.log.map(turn=>'Runda '+turn.round+' · '+(turn.side==='player'?'Gracz':'Przeciwnik')+' · '+turn.events.map(event=>eventName(event)+(Number.isFinite(event.amount)?' +'+format(event.amount):'')+(event.kind==='hpCost'?' −'+format(event.hpCost):'')+(event.kind==='formUpkeep'?' −'+format(event.kiCost)+' KI':'')+(Number.isFinite(event.damage)?': '+format(event.damage):'')+(event.critical?' (krytyczne)':'')).join(', '))};
}

// Mecz z drabinki w postaci, której oczekuje okno walki (`a` po lewej).
// Starsze wyniki nie mają `start`, więc odtwarzamy go z logu.
// shortcut: koszt KI zwykłej techniki nie trafia do logu, więc przy technice w pierwszej turze starego meczu pasek KI
// pierwszego zawodnika zaczyna się od wartości po jej użyciu; nowe wyniki mają dokładny `start`.
export function tournamentBattle(match){
 const log=match.log,end=log.at(-1)?.vitals??match.start??{player:{hp:0,ki:0},enemy:{hp:0,ki:0}};
 const derive=side=>{
  const first=log[0],own=log.find(turn=>turn.side===side),sum=(turn,key)=>(turn?.events??[]).reduce((n,event)=>n+(event[key]??0),0);
  const lost=first?first.side===side?sum(first,'hpCost'):sum(first,'damage'):0;
  return {hp:(first?.vitals[side].hp??end[side].hp)+lost,ki:(own?.vitals[side].ki??end[side].ki)+sum(own,'kiCost')};
 };
 return {outcome:match.draw?'draw':match.winnerId===match.a.id?'win':'loss',rounds:log.at(-1)?.round??0,
  start:match.start??{player:derive('player'),enemy:derive('enemy')},player:end.player,enemy:end.enemy,log};
}
