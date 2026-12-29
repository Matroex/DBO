import {settleTournament} from './tournament-settlement.mjs';
import {pruneTournaments} from '../db/tournament-retention.mjs';
// Recover unfinished tournaments after restart, including those from previous days.
export async function settleDueTournaments(pool,{onError=()=>{}}={}){
 const {rows}=await pool.query("SELECT day::text AS day,category FROM tournaments WHERE finished_at IS NULL AND (day<(now() AT TIME ZONE 'Europe/Warsaw')::date OR (day=(now() AT TIME ZONE 'Europe/Warsaw')::date AND (now() AT TIME ZONE 'Europe/Warsaw')::time>=time '18:00')) ORDER BY day,category");
 let settled=0;
 for(const row of rows){
  try{const result=await settleTournament(pool,row.day,row.category);if(result.result&&!result.replayed)settled++;}
  catch(error){onError(error,row);}
 }
 return settled;
}
export function startTournamentWorker(pool,{intervalMs=30000,onError=()=>{}}={}){
 let stopped=false,pending=null;
 const tick=()=>{
  if(stopped||pending)return;
  pending=settleDueTournaments(pool,{onError}).then(()=>pruneTournaments(pool)).catch(error=>onError(error)).finally(()=>{pending=null;});
 };
 const timer=setInterval(tick,intervalMs);timer.unref();tick();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}
