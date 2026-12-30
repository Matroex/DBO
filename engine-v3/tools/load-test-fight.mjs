// Walczący gracz w teście obciążenia: co przeglądarka czyta po rozliczeniu i co zrobił worker z porzuconymi walkami.
import {battleRefreshPlan} from '../src/client/activity-clock.mjs';

// Ten sam plan co w grze (public/play.mjs), dla gracza, który patrzy na mapę, a nie na ekwipunek.
// seen: stan z poprzedniego rozliczenia; na starcie {battle, level, full, inventory, orbStale:false}.
export function followUpReads(seen,battle,now){
 const plan=battleRefreshPlan(seen.battle,battle,{level:seen.level},{sinceFull:now-seen.full,sinceInventory:now-seen.inventory,onInventory:false,orbStale:seen.orbStale});
 const paths=[plan.profile&&'',plan.inventory&&'/inventory',plan.combat&&'/combat-stats',plan.quests&&'/quests/catalog'].filter(p=>typeof p==='string');
 return {paths,seen:{battle,level:plan.player?.level??seen.level,full:plan.full?now:seen.full,
  inventory:plan.inventory?now:seen.inventory,orbStale:plan.inventory?false:plan.orbStale}};
}

// Porzuconych walk nikt nie odpytuje, więc każda nowa wersja wiersza to rozliczenie przez worker.
export function workerSummary(battles,before,after,seconds){
 const settled=after.version-before.version;
 return `worker: porzuconych walk ${battles}, rozliczeń w oknie ${settled} (${(settled/seconds).toFixed(2)}/s), największa zaległość ${(after.lagMs/1000).toFixed(0)} s`
  +(battles&&!settled?' — UWAGA: worker nic nie policzył, więc ten pomiar go nie obejmuje; wydłuż okno':'');
}
