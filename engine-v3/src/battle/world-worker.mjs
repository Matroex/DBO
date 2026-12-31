// Walki na expie liczymy także bez otwartej gry, żeby po powrocie nie było zaległości ani starego poziomu na liście postaci.
// Aktywnie oglądaną walkę rozlicza klient co sekundę, więc tu trafiają tylko te sprzed ponad 30 s (porzucone: 5 min)
// (lista postaci odświeża się najwyżej pół minuty później, a serwer robi 3 razy mniej pracy).
const staleMs=30000;
// Konto bez bicia serca gry (characters.last_seen_at) od 5 min: nikt tej walki nie ogląda, więc wystarczy rzadziej i większymi porcjami.
export const idleMs=300000;
// Bonusy kwatery i serii liczą się na dzień rozliczenia, więc przy północy (Warszawa) wszyscy wracają do 30 s.
const warsawDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw'});
// Tyle walk rozliczamy naraz; reszta puli połączeń (10) zostaje dla graczy online.
const parallel=4;
export async function settleStaleWorldBattles(pool,service,{onError=()=>{},now=Date.now}={}){
 // Postać usunięta nie ma już właściciela: jej walka zostaje w bazie, ale nie próbujemy jej liczyć.
 const at=now(),slowMs=warsawDay.format(at-idleMs)===warsawDay.format(at+idleMs)?idleMs:staleMs;
 // Częściej zostają: World Boss (wspólne HP), walka po limicie czasu (kończy się od razu) i postać, której przemiana sięga poza rozliczony czas (kontekst bierze ją z chwili rozliczenia).
 // jsonb_to_record rozpakowuje state raz na walkę (każde b.state-> robiło to od nowa). Świeże walki odpadają przed warunkami "idle": próg idle nigdy nie jest późniejszy niż $1.
 // Nie zawężaj po updated_at: porcja nadrabiania i odbiór łupu odświeżają go, choć walka dalej ma zaległość.
 const {rows}=await pool.query(`SELECT b.id,b.character_id,c.account_id,i.idle FROM active_world_battles b JOIN characters c ON c.id=b.character_id
  CROSS JOIN LATERAL jsonb_to_record(b.state) AS s("processedThrough" numeric,started numeric,"clockRules" jsonb,"worldBoss" jsonb,"manualTower" jsonb)
  CROSS JOIN LATERAL (SELECT jsonb_typeof(s."worldBoss") IS DISTINCT FROM 'object'
   AND NOT EXISTS(SELECT 1 FROM characters o WHERE o.account_id=c.account_id AND o.last_seen_at>now()-make_interval(secs=>$3))
   AND NOT EXISTS(SELECT 1 FROM character_transformation_state t WHERE t.character_id=c.id AND t.active_until>to_timestamp(s."processedThrough"/1000))
   AND s.started+COALESCE((s."clockRules"->>'maxDurationMs')::numeric,43200000)>$4 AS idle) i
  WHERE c.deleted_at IS NULL AND b.status='running' AND s."manualTower" IS NULL AND s."processedThrough"<$1::numeric AND s."processedThrough"<CASE WHEN i.idle THEN $2::numeric ELSE $1::numeric END
  ORDER BY s."processedThrough"`,[at-staleMs,at-slowMs,idleMs/1000,at]);
 let behind=0,next=0;
 // Po jednej porcji na walkę w każdym przejściu: długa zaległość jednej postaci nie blokuje pozostałych.
 await Promise.all(Array.from({length:Math.min(parallel,rows.length)},async()=>{
  while(next<rows.length){
   const row=rows[next++];
   try{const {status,state}=await service.settle(row.account_id,row.character_id,row.id);if(status==='running'&&now()-state.processedThrough>(row.idle?slowMs:staleMs))behind++;}
   catch(error){onError(error,row);}
  }
 }));
 return behind;
}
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
