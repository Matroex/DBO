// Display-only countdowns and refresh scheduling. The server alone settles rewards.
export function remainingSeconds(end,now=Date.now()){
 const time=new Date(end).getTime();
 return end==null||!Number.isFinite(time)||!Number.isFinite(now)?null:Math.max(0,Math.ceil((time-now)/1000));
}
export function formatRemaining(seconds){
 if(seconds===null)return '—';
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
}
export function activityRefreshDue(view,now,lastRefresh){
 if(!view||!Number.isFinite(now)||now-lastRefresh<5000)return false;
 const t=view.training;
 return !!(t&&!t.ready&&remainingSeconds(t.ends_at,now)===0);
}

// Rozwój Duchowy w tle. Serwer podaje nextMs (czas do kolejnej minuty sesji), więc zegar gracza nie ma znaczenia.
// current() to {character,version,view,world}; odpowiedź sprzed zmiany którejkolwiek z pierwszych dwóch jest odrzucana.
export function spiritRefresher({api,current,apply,reload,fail,now=()=>performance.now()}){
 let seen,due=Infinity,running=false;
 const schedule=(spirit,at)=>{seen=spirit;const s=spirit?.session;due=s?.status==='active'?at+(s.nextMs??60000)+500:Infinity;};
 return async paused=>{
  const {character,version,view,world}=current(),spirit=view?.spirit;
  if(spirit!==seen)schedule(spirit,now());
  if(paused||running||now()<due)return;
  running=true;due=now()+60000; // po błędzie ponawiamy dopiero za minutę
  const stale=()=>{const latest=current();return latest.character!==character||latest.version!==version||!latest.view;};
  try{
   const next=await api.spirit(character),received=now();
   if(stale())return;
   if(next.session?.status!=='active'){await reload().catch(fail);return;}
   const advanced=next.state.level>spirit.state.level;
   const questWaits=(advanced||next.state.points>spirit.state.points)&&world?.catalog?.some(q=>q.requirement==='spirit-point'&&!q.requirementReady);
   const [quests,combat]=await Promise.all([questWaits?api.questCatalog(character):null,advanced?api.combatStats(character):null]);
   if(stale())return;
   apply({spirit:next,...(combat?{combat}:{})},quests?.catalog,advanced);
   schedule(next,received);
  }catch(e){if(!stale())fail(e);}
  finally{running=false;}
 };
}

// Polling never invents battle events; only the settlement endpoint advances combat.
export function battleRefreshDue(world,now,lastAttempt,openingDue=null){
 return world?.available===true&&world.battle?.status==='running'&&Number.isFinite(now)&&Number.isFinite(lastAttempt)&&
  (openingDue!==null?now>=openingDue:now-lastAttempt>=1000);
}

// Po rozliczeniu walki pobieramy tylko to, co się zmieniło. Pełny odczyt co 60 s łapie zmiany spoza walki (poczta, targ, GM).
export const battleFullRefreshMs=60000;
export function battleRefreshPlan(before,battle,profile,{sinceFull,sinceInventory,onInventory,orbStale}){
 const full=sinceFull>=battleFullRefreshMs;
 const player=battle.kills!==before.kills?battle.player??null:null;
 const leveled=!!player&&player.level!==profile?.level;
 // Piętro Wieży Mocy dolicza Zenkai do statystyk.
 const floor=battle.tower?.floor!==before.tower?.floor;
 const green=(battle.hero?.greenRemainingMs??0)>(before.hero?.greenRemainingMs??0);
 // Postęp Kuli rośnie co zabójstwo i widać go tylko w Ekwipunku: poza tą kartą najwyżej raz na 10 s.
 const orb=orbStale||battle.orbVersion!==before.orbVersion;
 return {full,player,orbStale:orb,
  profile:full||leveled||floor,
  inventory:full||leveled||battle.inventoryVersion!==before.inventoryVersion||orb&&(onInventory||sinceInventory>=10000),
  combat:full||leveled||floor||green,
  quests:full||leveled||battle.questVersion!==before.questVersion};
}
// Rozliczenie walki podmienia same HP/KI (atrybuty zostają tym samym obiektem): pełny odczyt nadal wchodzi, z nowszymi HP/KI.
export function mergeRefreshedCombat(current,source,fetched){
 if(current===source)return fetched;
 return current?.attributes===source?.attributes?{...fetched,vitals:current.vitals}:null;
}
// EXP, złoto i punkty walki z rozliczenia. Po awansie profil pobieramy w całości.
export function applyBattlePlayer(profile,player){
 if(!player||player.level!==profile.level)return profile;
 const progression=profile.progression;
 const left=progression&&!progression.capped?BigInt(progression.required)-BigInt(player.experience):null;
 return {...profile,experience:player.experience,
  ...(left===null?{}:{progression:{...progression,remaining:String(left>0n?left:0n)}}),
  ...(player.gold==null?{}:{wallets:{...profile.wallets,gold:player.gold}}),
  ...(player.battlePoints==null?{}:{dashboardMetrics:{...profile.dashboardMetrics,battlePoints:player.battlePoints}})};
}
