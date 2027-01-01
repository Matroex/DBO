import {loadCompetitiveRules,arenaFameCost} from '../content/competitive-rules.mjs';
import {arenaRanks} from './arena-ranking.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function arenaSelection(pool,accountId,id,{refresh=false,operationId}={}){
 if(typeof id!=='string'||!uuid.test(id)||typeof refresh!=='boolean'||(operationId!==undefined&&(!refresh||typeof operationId!=='string'||!uuid.test(operationId))))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const {arena:rules}=await loadCompetitiveRules(c);
  const owned='SELECT id FROM characters WHERE id=$1 AND account_id=$2';
  if(!(await c.query(owned,[id,accountId])).rowCount)throw Error('not_found');
  const readState=async()=>{
   const {rows:[clock]}=await c.query("SELECT (clock_timestamp() AT TIME ZONE 'Europe/Warsaw')::date::text AS day");
   // Potwierdzenie przed listą: powstają w jednej transakcji, więc widoczne potwierdzenie oznacza, że następne zapytanie widzi już nową listę.
   const receipt=refresh&&operationId?(await c.query('SELECT day::text FROM arena_refresh_receipts WHERE character_id=$1 AND operation_id=$2',[id,operationId])).rows[0]:null;
   const {rows:[selection]}=await c.query('SELECT refreshes,opponents FROM arena_selections WHERE character_id=$1 AND day=$2',[id,clock.day]);
   const {rows:[legacy]}=await c.query('SELECT refreshes,fights,opponent_ids FROM legacy_arena_state WHERE character_id=$1 AND day=$2',[id,clock.day]);
   if(receipt&&receipt.day!==clock.day)throw Error('arena_refresh_expired');
   return {day:clock.day,selection,legacy,draw:!selection||(refresh&&!receipt)};
  };
  // Blokada postaci tylko do losowania. Po niej stan czytany od nowa: równoległe żądanie mogło już wylosować.
  let state=await readState();
  if(state.draw){
   if(!(await c.query(owned+' FOR UPDATE',[id,accountId])).rowCount)throw Error('not_found');
   state=await readState();
  }
  const {day,legacy}=state;
  let {selection}=state;
  if(state.draw){
   const used=selection?.refreshes??legacy?.refreshes??0;
   if(refresh&&used>=rules.refreshLimit)throw Error('arena_refresh_limit');
   const preserved=!refresh&&legacy?.opponent_ids.length?(await c.query(
    'SELECT i.character_id AS id FROM unnest($1::text[]) WITH ORDINALITY AS o(legacy_id,n) JOIN legacy_test_imports i USING(legacy_id) WHERE i.character_id<>$2 ORDER BY o.n',
    [legacy.opponent_ids,id]
   )).rows:[];
   const rows=preserved.length?preserved:(await c.query(`WITH ratings AS (SELECT c.id,COALESCE(m.value,500) AS fame FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' WHERE c.deleted_at IS NULL), bands AS (SELECT r.id,CASE WHEN r.fame>a.fame+$2::int THEN 1 WHEN r.fame<a.fame-$2::int THEN 3 ELSE 2 END AS band FROM ratings r CROSS JOIN ratings a WHERE a.id=$1 AND r.id<>a.id), shuffled AS (SELECT id,band,row_number() OVER (PARTITION BY band ORDER BY random()) AS n FROM bands) SELECT id FROM shuffled WHERE n<=CASE WHEN band=2 THEN 3 ELSE 2 END ORDER BY band,n`,[id,rules.fameBand])).rows;
   const opponents=rows.map(r=>r.id),refreshes=used+(refresh?1:0);
   await c.query('INSERT INTO arena_selections(character_id,day,refreshes,opponents) VALUES($1,$2,$3,$4::uuid[]) ON CONFLICT(character_id,day) DO UPDATE SET refreshes=EXCLUDED.refreshes,opponents=EXCLUDED.opponents',[id,day,refreshes,opponents]);
   if(refresh&&operationId)await c.query('INSERT INTO arena_refresh_receipts(character_id,operation_id,day) VALUES($1,$2,$3)',[id,operationId,day]);
   selection={refreshes,opponents};
  }
  const {rows}=await c.query(`SELECT c.id,c.name,c.level,COALESCE(m.value,500)::text AS fame,COALESCE(GREATEST(0,ceil(extract(epoch FROM (GREATEST(last.started_at,to_timestamp((imported.cooldowns->>linkage.legacy_id)::bigint/1000.0))+($3::int * interval '1 minute')-clock_timestamp())))),0)::int AS cooldown_seconds,(SELECT count(*)::int FROM arena_matches WHERE character_id=$1 AND started_at>=$4::date::timestamp AT TIME ZONE 'Europe/Warsaw' AND started_at<($4::date+1)::timestamp AT TIME ZONE 'Europe/Warsaw') AS fights_used FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' LEFT JOIN LATERAL (SELECT max(started_at) AS started_at FROM arena_matches WHERE character_id=$1 AND opponent_id=c.id) last ON true LEFT JOIN legacy_test_imports linkage ON linkage.character_id=c.id LEFT JOIN legacy_arena_state imported ON imported.character_id=$1 WHERE c.deleted_at IS NULL AND c.id=ANY($2::uuid[]||$1::uuid)`,[id,selection.opponents,rules.cooldownMinutes,day]);
  // Bez blokady postać może zniknąć w trakcie odczytu.
  const self=rows.find(r=>r.id===id.toLowerCase());
  if(!self)throw Error('not_found');
  const used=self.fights_used;
  for(const r of rows)delete r.fights_used;
  const ranks=await arenaRanks(pool,c,rows);
  for(const r of rows)r.rank=ranks.get(r.id);
  const opponents=selection.opponents.map(x=>rows.find(r=>r.id===x)).filter(Boolean).map(r=>{return {...r,cost:arenaFameCost(BigInt(self.fame),BigInt(r.fame),rules).toString()};});
  await c.query('COMMIT');return {self,opponents,day,refreshes:selection.refreshes,refreshLimit:rules.refreshLimit,fights:used+(legacy?.fights??0),fightLimit:rules.fightLimit};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
