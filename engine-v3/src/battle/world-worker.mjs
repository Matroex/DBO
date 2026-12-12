// Walki na expie liczymy także bez otwartej gry, żeby po powrocie nie było zaległości ani starego poziomu na liście postaci.
// Aktywnie oglądaną walkę rozlicza klient co sekundę, więc tu trafiają tylko te sprzed ponad 30 s
// (lista postaci odświeża się najwyżej pół minuty później, a serwer robi 3 razy mniej pracy).
const staleMs=30000;
export async function settleStaleWorldBattles(pool,service,{onError=()=>{},now=Date.now}={}){
 const {rows}=await pool.query("SELECT b.id,b.character_id,c.account_id FROM active_world_battles b JOIN characters c ON c.id=b.character_id WHERE b.status='running' AND b.state->'manualTower' IS NULL AND (b.state->>'processedThrough')::numeric<$1",[now()-staleMs]);
 let behind=0;
 // Po jednej porcji na walkę w każdym przejściu: długa zaległość jednej postaci nie blokuje pozostałych.
 for(const row of rows){
  try{const {status,state}=await service.settle(row.account_id,row.character_id,row.id);if(status==='running'&&now()-state.processedThrough>staleMs)behind++;}
  catch(error){onError(error,row);}
 }
 return behind;
}
// shortcut: walki rozliczane po kolei w jednym procesie; przy setkach grających jednocześnie podzielić na równoległe partie.
export function startWorldBattleWorker(pool,service,{intervalMs=5000,onError=()=>{}}={}){
 let stopped=false,pending=null;
 // Zaległość po przerwie nadrabiamy z 50% przerwami, żeby nie zajmować bazy i procesora kosztem graczy online.
 const drain=async()=>{for(;;){const started=Date.now();if(stopped||await settleStaleWorldBattles(pool,service,{onError})<=0)return;await new Promise(r=>setTimeout(r,Math.min(5000,Date.now()-started)));}};
 const tick=()=>{
  if(stopped||pending)return;
  pending=drain().catch(error=>onError(error)).finally(()=>{pending=null;});
 };
 const timer=setInterval(tick,intervalMs);timer.unref();tick();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}
