import {loadCompetitiveRules,arenaFameCost} from '../content/competitive-rules.mjs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export async function arenaSelection(pool,accountId,id,{refresh=false,operationId}={}){
 if(typeof id!=='string'||!uuid.test(id)||typeof refresh!=='boolean'||(operationId!==undefined&&(!refresh||typeof operationId!=='string'||!uuid.test(operationId))))throw Error('invalid_request');
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock_shared(21472040)');
  const {arena:rules}=await loadCompetitiveRules(c);
  if(!(await c.query('SELECT id FROM characters WHERE id=$1 AND account_id=$2 FOR UPDATE',[id,accountId])).rowCount)throw Error('not_found');
  const {rows:[clock]}=await c.query("SELECT (clock_timestamp() AT TIME ZONE 'Europe/Warsaw')::date::text AS day");
  let {rows:[selection]}=await c.query('SELECT refreshes,opponents FROM arena_selections WHERE character_id=$1 AND day=$2',[id,clock.day]);
  const {rows:[legacy]}=await c.query('SELECT refreshes,fights,opponent_ids FROM legacy_arena_state WHERE character_id=$1 AND day=$2',[id,clock.day]);
  const receipt=refresh&&operationId?(await c.query('SELECT day::text FROM arena_refresh_receipts WHERE character_id=$1 AND operation_id=$2',[id,operationId])).rows[0]:null;
  if(receipt&&receipt.day!==clock.day)throw Error('arena_refresh_expired');
  if(!selection||(refresh&&!receipt)){
   const used=selection?.refreshes??legacy?.refreshes??0;
   if(refresh&&used>=rules.refreshLimit)throw Error('arena_refresh_limit');
   const preserved=!refresh&&legacy?.opponent_ids.length?(await c.query(
    'SELECT i.character_id AS id FROM unnest($1::text[]) WITH ORDINALITY AS o(legacy_id,n) JOIN legacy_test_imports i USING(legacy_id) WHERE i.character_id<>$2 ORDER BY o.n',
    [legacy.opponent_ids,id]
   )).rows:[];
   const rows=preserved.length?preserved:(await c.query(`WITH ratings AS (SELECT c.id,COALESCE(m.value,500) AS fame FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' WHERE c.deleted_at IS NULL), bands AS (SELECT r.id,CASE WHEN r.fame>a.fame+$2::int THEN 1 WHEN r.fame<a.fame-$2::int THEN 3 ELSE 2 END AS band FROM ratings r CROSS JOIN ratings a WHERE a.id=$1 AND r.id<>a.id), shuffled AS (SELECT id,band,row_number() OVER (PARTITION BY band ORDER BY random()) AS n FROM bands) SELECT id FROM shuffled WHERE n<=CASE WHEN band=2 THEN 3 ELSE 2 END ORDER BY band,n`,[id,rules.fameBand])).rows;
   const opponents=rows.map(r=>r.id),refreshes=used+(refresh?1:0);
   await c.query('INSERT INTO arena_selections(character_id,day,refreshes,opponents) VALUES($1,$2,$3,$4::uuid[]) ON CONFLICT(character_id,day) DO UPDATE SET refreshes=EXCLUDED.refreshes,opponents=EXCLUDED.opponents',[id,clock.day,refreshes,opponents]);
   if(refresh&&operationId)await c.query('INSERT INTO arena_refresh_receipts(character_id,operation_id,day) VALUES($1,$2,$3)',[id,operationId,clock.day]);
   selection={refreshes,opponents};
  }
  const {rows}=await c.query(`WITH ranked AS (SELECT c.id,c.name,c.level,COALESCE(m.value,500) AS fame,row_number() OVER(ORDER BY COALESCE(m.value,500) DESC,c.level DESC,lower(c.name),c.id) AS rank FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' WHERE c.deleted_at IS NULL) SELECT r.id,r.name,r.level,r.fame::text,r.rank::text,COALESCE(GREATEST(0,ceil(extract(epoch FROM (GREATEST(last.started_at,to_timestamp((imported.cooldowns->>linkage.legacy_id)::bigint/1000.0))+($3::int * interval '1 minute')-clock_timestamp())))),0)::int AS cooldown_seconds FROM ranked r LEFT JOIN LATERAL (SELECT max(started_at) AS started_at FROM arena_matches WHERE character_id=$1 AND opponent_id=r.id) last ON true LEFT JOIN legacy_test_imports linkage ON linkage.character_id=r.id LEFT JOIN legacy_arena_state imported ON imported.character_id=$1 WHERE r.id=$1 OR r.id=ANY($2::uuid[])`,[id,selection.opponents,rules.cooldownMinutes]);
  const {rows:[count]}=await c.query("SELECT count(*)::int AS used FROM arena_matches WHERE character_id=$1 AND (started_at AT TIME ZONE 'Europe/Warsaw')::date=$2",[id,clock.day]);
  const self=rows.find(r=>r.id===id.toLowerCase());
  const opponents=selection.opponents.map(x=>rows.find(r=>r.id===x)).filter(Boolean).map(r=>{return {...r,cost:arenaFameCost(BigInt(self.fame),BigInt(r.fame),rules).toString()};});
  await c.query('COMMIT');return {self,opponents,day:clock.day,refreshes:selection.refreshes,refreshLimit:rules.refreshLimit,fights:count.used+(legacy?.fights??0),fightLimit:rules.fightLimit};
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
