// Gracz testowy: biegnie najkrótszą drogą, skacze pod cel i bije młotkiem, gdy ma go przed sobą.
import {advanceKaio,kaioDelta} from '../src/battle/kaio-game.mjs';

export function botInput({kind,hero,prey,tick}){
 const d=kaioDelta(hero.s,prey.s),monkey=kind==='catch-monkey';
 let input=0;
 if(Math.abs(d)>(monkey?4:20)||d*hero.face<0)input|=d>0?4:2;
 if(Math.abs(d)<60&&prey.h>hero.h+(monkey?14:34))input|=1;
 if(!monkey&&Math.abs(d)<34&&tick%2)input|=8;
 return input;
}
export function botRun(state){
 const inputs=[];
 while(!state.cleared&&!state.over){const input=botInput(state);inputs.push(input);state=advanceKaio(state,input);}
 return {inputs,state};
}
