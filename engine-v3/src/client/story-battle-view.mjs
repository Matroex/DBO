import {displayNumber} from './display-number.mjs';

const outcomes={win:'Zwycięstwo',loss:'Porażka',draw:'Remis'};
const events={hit:'Atak',technique:'Technika',dodge:'Unik',guard:'Obrona',transformation:'Kaioken',stun:'Ogłuszenie',stunned:'Pominięta tura',bleed:'Krwawienie',bleedTick:'Obrażenia od krwawienia'};
export function storyBattleView(battle){
 if(!battle||!Object.hasOwn(outcomes,battle.outcome)||!Number.isSafeInteger(battle.rounds)||battle.rounds<0||!Array.isArray(battle.log)||!battle.player||!battle.enemy)throw Error('invalid_story_battle');
 const format=n=>Number.isFinite(n)?displayNumber(n):'—';
 return {summary:outcomes[battle.outcome]+' · rundy: '+battle.rounds,player:'Gracz · HP: '+format(battle.player.hp)+' · KI: '+format(battle.player.ki),enemy:'Przeciwnik · HP: '+format(battle.enemy.hp)+' · KI: '+format(battle.enemy.ki),turns:battle.log.map(turn=>'Runda '+turn.round+' · '+(turn.side==='player'?'Gracz':'Przeciwnik')+' · '+turn.events.map(event=>(Object.hasOwn(events,event.kind)?events[event.kind]:event.kind)+(Number.isFinite(event.damage)?': '+format(event.damage):'')+(event.critical?' (krytyczne)':'')).join(', '))};
}
