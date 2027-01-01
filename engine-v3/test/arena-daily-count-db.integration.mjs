import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {arenaSelection} from '../src/battle/arena-selection.mjs';

// [L19] Licznik dzisiejszych walk: doba warszawska (także 23 i 25 godzin) i zakres indeksu zamiast całej historii.
test('arena fights counter follows the Warsaw day and reads only that day from the index',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const accounts=await Promise.all(['a','b'].map(x=>auth.register('count_'+x+'_'+suffix,'test-password')));
  const [a,b]=await Promise.all(accounts.map((p,i)=>chars.create(p.id,{name:'Count '+suffix+' '+i,raceId:'saiyan'})));
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const fought=instants=>pool.query(`WITH battles AS (INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result) SELECT $1,$2,'pvp','draw',1,'{}'::jsonb FROM unnest($4::timestamptz[]) RETURNING id),
   numbered AS (SELECT id,row_number() OVER () AS n FROM battles)
   INSERT INTO arena_matches(battle_id,character_id,opponent_id,operation_id,started_at,player_fame_delta,opponent_fame_delta) SELECT id,$1,$3,gen_random_uuid(),($4::timestamptz[])[n],0,0 FROM numbered`,[a.id,revision.id,b.id,instants]);
  // Historia sprzed badanych dni: to jej licznik nie ma czytać.
  await fought(Array.from({length:3000},(_,i)=>new Date(Date.UTC(2025,0,1)+i*3600000).toISOString()));
  // Wybrany dzień zamiast dzisiejszego: arenaSelection pyta bazę o datę jednym zapytaniem i tylko ono jest podmienione.
  const sql=[];
  const on=day=>({connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:async(text,values)=>{
   if(text.includes('::date::text AS day'))return {rows:[{day}]};
   sql.push({text,values});return c.query(text,values);
  }};}});
  // [dzień, pierwsza chwila doby, ostatnia chwila doby, pierwsza chwila następnej]
  const days=[
   ['2027-01-15','2027-01-14T23:00:00Z','2027-01-15T22:59:59.999999Z','2027-01-15T23:00:00Z'],
   ['2027-03-28','2027-03-27T23:00:00Z','2027-03-28T21:59:59.999999Z','2027-03-28T22:00:00Z'], // 23 godziny
   ['2027-10-31','2027-10-30T22:00:00Z','2027-10-31T22:59:59.999999Z','2027-10-31T23:00:00Z'] // 25 godzin
  ];
  for(const [day,first,last,next] of days){
   await fought([new Date(Date.parse(first)-1).toISOString(),first,last,next]);
   assert.equal((await arenaSelection(on(day),accounts[0].id,a.id)).fights,2,day);
  }
  await pool.query('ANALYZE arena_matches');
  const counting=sql.findLast(q=>q.text.includes('AS fights_used'));
  const {rows}=await pool.query('EXPLAIN (ANALYZE,FORMAT JSON) '+counting.text,counting.values);
  const walk=node=>[node,...(node.Plans??[]).flatMap(walk)];
  // Licznik to jedyny InitPlan z agregatem.
  const count=walk(rows[0]['QUERY PLAN'][0].Plan).find(n=>n['Parent Relationship']==='InitPlan'&&n['Node Type']==='Aggregate');
  const nodes=walk(count),sum=key=>nodes.reduce((total,n)=>total+(n[key]??0),0);
  const conditions=nodes.map(n=>n['Index Cond']??'').join(' '),discarded=sum('Rows Removed by Filter');
  t.diagnostic(JSON.stringify({nodes:nodes.map(n=>n['Node Type']),conditions,filter:nodes.map(n=>n.Filter).filter(Boolean),discarded,ms:count['Actual Total Time']}));
  assert.match(conditions,/started_at/);
  assert.equal(discarded,0);
 }finally{await pool.end();}
});
