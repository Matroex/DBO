// Przeładowanie świata po dotarciu (szybka podróż, lot do kwatery gildii) nie może przepaść.
// Całe zadanie (rozliczenie lotu + przeładowanie) idzie w jednym run(), więc inna akcja nie wejdzie między nie.
// run() z play.mjs nic nie robi, gdy trwa inna akcja: wtedy czekamy i próbujemy znowu, bez zapytań.
// Błędy ponawiamy po 2, 4, 8, potem co 15 s; w karcie w tle czekamy na powrót; po 2 min (czasu w widocznej karcie) się poddajemy.
export const arrivalRetryMs=[2000,4000,8000,15000];
export function arrivalReloader({run,characterId,hidden,onVisible,fail,giveUpMs=120000}){
 let task=null,timer=0,started=0,failures=0,running=false,hiddenAt=null;
 const later=ms=>{clearTimeout(timer);timer=setTimeout(attempt,ms);};
 async function attempt(){
  timer=0;
  if(!task||running)return;
  if(hidden()){hiddenAt??=Date.now();return;} // onVisible wznowi
  const current=task;running=true;let ran=false,failed=false;
  // Zmiana postaci albo wylogowanie kończy ponowienia.
  if(current.hero===characterId())await run(async()=>{ran=true;try{await current.body(current.hero);}catch(e){failed=true;throw e;}});
  else ran=true;
  running=false;
  if(task!==current)return void attempt(); // w trakcie przyszło nowe dotarcie
  if(!ran)return later(100); // trwała inna akcja
  if(!failed){task=null;return;}
  if(Date.now()-started>=giveUpMs){task=null;fail();return;}
  // Ostatnia próba wypada dokładnie po 2 min, nie później.
  later(Math.min(arrivalRetryMs[Math.min(failures++,arrivalRetryMs.length-1)],started+giveUpMs-Date.now()));
 }
 onVisible(()=>{if(hiddenAt!==null){started+=Date.now()-hiddenAt;hiddenAt=null;}if(!timer)void attempt();});
 return {
  // Jedno dotarcie naraz: nowe zastępuje poprzednie i zaczyna odliczanie 2 min od nowa.
  start(body){task={body,hero:characterId()};started=Date.now();failures=0;hiddenAt=null;clearTimeout(timer);timer=0;void attempt();}
 };
}
// Szybka podróż: settled=true, gdy panel już rozliczył lot (wtedy bez drugiego GET /travel).
export const travelArrival=(arrival,{settle,refresh})=>settled=>arrival.start(async()=>{if(settled||await settle())await refresh();});
// Kwatera gildii: lot rozlicza dopiero GET /guild/hq; landed() np. przełącza widok na mapę świata.
export const hqArrival=(arrival,{guildHq,landed,refresh})=>()=>arrival.start(async hero=>{await guildHq(hero);landed();await refresh();});
