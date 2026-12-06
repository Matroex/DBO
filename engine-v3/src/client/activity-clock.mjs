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
 const t=view.training,s=view.spirit?.session;
 return !!(t&&!t.ready&&remainingSeconds(t.ends_at,now)===0||s?.status==='active'&&now-lastRefresh>=15000||s?.status==='active'&&remainingSeconds(s.ends_at,now)===0);
}

// Polling never invents battle events; only the settlement endpoint advances combat.
export function battleRefreshDue(world,now,lastAttempt,openingDue=null){
 return world?.available===true&&world.battle?.status==='running'&&Number.isFinite(now)&&Number.isFinite(lastAttempt)&&
  (openingDue!==null?now>=openingDue:now-lastAttempt>=1000);
}
