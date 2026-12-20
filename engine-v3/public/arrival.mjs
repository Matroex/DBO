// Przeładowanie świata po dotarciu (szybka podróż, lot do kwatery gildii) nie może przepaść:
// czeka na koniec trwającej akcji i na powrót do karty, błędy ponawia po 2, 4, 8, potem co 15 s, a po 2 min się poddaje.
export const arrivalRetryMs=[2000,4000,8000,15000];
export function arrivalReloader({busy,hidden,onVisible,fail,giveUpMs=120000}){
 let task=null,timer=0,started=0,failures=0,running=false;
 const later=ms=>{clearTimeout(timer);timer=setTimeout(attempt,ms);};
 async function attempt(){
  timer=0;
  if(!task||running||hidden())return; // w karcie w tle czekamy na onVisible
  if(busy())return later(100); // bez zapytań: tylko sprawdzamy, czy akcja już się skończyła
  const current=task;running=true;let ok=false;
  try{await current();ok=true;}catch{}
  running=false;
  if(task!==current)return void attempt(); // w trakcie przyszło nowe dotarcie
  if(ok){task=null;return;}
  if(Date.now()-started>=giveUpMs){task=null;fail();return;}
  // Ostatnia próba wypada dokładnie po 2 min, nie później.
  later(Math.min(arrivalRetryMs[Math.min(failures++,arrivalRetryMs.length-1)],started+giveUpMs-Date.now()));
 }
 onVisible(()=>{if(!timer)void attempt();});
 return {
  // Jedno dotarcie naraz: nowe zastępuje poprzednie i zaczyna odliczanie 2 min od nowa.
  start(next){task=next;started=Date.now();failures=0;clearTimeout(timer);timer=0;void attempt();}
 };
}
