import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {arenaSelection} from '../src/battle/arena-selection.mjs';
import {arenaRankingTtlMs} from '../src/battle/arena-ranking.mjs';

test('arena ranks match the full ranking, share one read and refresh in time',async t=>{
 const db=new pg.Pool({connectionString:process.env.DATABASE_URL});
 let now=1_000_000,reads=0,failNextRead=false;
 t.mock.method(performance,'now',()=>now);
 // Ten sam klucz pamięci podręcznej przez cały test; liczymy odczyty całej kolejności.
 const pool={connect:async()=>{
  const c=await db.connect();
  return {release:()=>c.release(),query:(sql,values)=>{
   if(/name_order/.test(sql)){
    reads++;
    if(failNextRead){failNextRead=false;return Promise.reject(Error('read_failed'));}
   }
   return c.query(sql,values);
  }};
 }};
 const add=async(name,fame,level)=>{
  const {rows:[a]}=await db.query("INSERT INTO accounts(login,password_hash) VALUES($1,'x') RETURNING id",['rank_'+randomUUID()]);
  const {rows:[c]}=await db.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,$3) RETURNING id",[a.id,name,level]);
  if(fame!==null)await db.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'fame',$2)",[c.id,fame]);
  return {id:c.id,account:a.id};
 };
 const setFame=(who,fame)=>db.query("INSERT INTO character_dashboard_metrics(character_id,metric,value) VALUES($1,'fame',$2) ON CONFLICT(character_id,metric) DO UPDATE SET value=EXCLUDED.value",[who.id,fame]);
 /** Miejsca liczone pełnym sortowaniem w bazie: wzorzec, który arena musi pokazać. */
 const expected=async()=>new Map((await db.query("SELECT c.id,row_number() OVER(ORDER BY COALESCE(m.value,500) DESC,c.level DESC,lower(c.name),c.id)::text AS rank FROM characters c LEFT JOIN character_dashboard_metrics m ON m.character_id=c.id AND m.metric='fame' WHERE c.deleted_at IS NULL")).rows.map(r=>[r.id,r.rank]));
 const view=who=>arenaSelection(pool,who.account,who.id);
 const shown=s=>[s.self,...s.opponents].map(r=>[r.id,r.rank]);
 const assertExact=async who=>{
  const s=await view(who),truth=await expected();
  assert.deepEqual(shown(s),shown(s).map(([id])=>[id,truth.get(id)]));
  return s;
 };
 try{
  // Remisy sławy i poziomu, brak wiersza sławy (500), ujemna sława, wielkość liter i polskie znaki.
  const names=['zenek','Żaneta','adam','Ada_2','ada-1','Łukasz','lena','Ola','ola2','Ćma','cezary','Bolek'];
  const heroes=[];
  for(const [i,name] of names.entries())heroes.push(await add(name,[null,500,700,-20][i%4],1+i%3));
  const [me,a,b,outsider]=heroes;
  const pick=async(who,others)=>{
   await view(who);
   await db.query('UPDATE arena_selections SET opponents=$2::uuid[] WHERE character_id=$1',[who.id,others.map(o=>o.id)]);
  };
  await pick(me,[a,b,heroes[4],heroes[5],heroes[6],heroes[7],heroes[8]]);
  assert.equal((await assertExact(me)).opponents.length,7);

  // Po walce: nowa sława obu stron daje dokładne miejsca od razu, bez ponownego sortowania.
  reads=0;await setFame(me,900);await setFame(a,100);
  await assertExact(me);
  assert.equal(reads,0);

  // Cudza zmiana jest widoczna najpóźniej po TTL.
  const kept=shown(await view(me));
  await setFame(outsider,100000);
  now+=arenaRankingTtlMs-1;
  assert.deepEqual(shown(await view(me)),kept);
  now+=1;
  await assertExact(me);
  assert.equal(reads,1);

  // Nowa i przemianowana postać wśród pokazywanych wymuszają świeżą kolejność.
  const fresh=await add('Abc',700,3);
  now+=1;await pick(me,[a,b,fresh]);
  await assertExact(me);
  now+=1;await db.query("UPDATE characters SET name='aaa' WHERE id=$1",[b.id]);
  await assertExact(me);

  // Usunięta postać znika z listy od razu, a z cudzych miejsc po TTL.
  await db.query('UPDATE characters SET deleted_at=now(),deleted_account_id=account_id,account_id=NULL WHERE id=$1',[a.id]);
  assert.ok((await view(me)).opponents.every(o=>o.id!==a.id));
  now+=arenaRankingTtlMs;
  await assertExact(me);

  // Współbieżne żądania różnych postaci czekają na jeden odczyt.
  now+=arenaRankingTtlMs;reads=0;
  await Promise.all(heroes.slice(4,9).map(view));
  assert.equal(reads,1);

  // Nieudany odczyt nie zostaje w pamięci.
  now+=arenaRankingTtlMs;failNextRead=true;
  await assert.rejects(view(me),/read_failed/);
  await assertExact(me);
 }finally{await db.end();}
});
