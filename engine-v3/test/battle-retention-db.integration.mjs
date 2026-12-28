import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {battleRetentionDays,battleSweeper,pruneWorldBattles} from '../src/db/battle-retention.mjs';
import {claimWorldLoot} from '../src/battle/world-loot-claim.mjs';
import {settleWorldBattle} from '../src/battle/world-settlement.mjs';
import {worldStatusHandler} from '../src/battle/world-status-http.mjs';

const pending={pendingLoot:[{definitionId:'fixture',qualityId:'common',quantity:1}]};

test('retencja walk: wyłączona nic nie rusza, włączona zostawia łup, walkę trwającą i ostatnią; status wybiera tę samą walkę',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ret_'+randomUUID()]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  let slot=0;
  const hero=async()=>(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,$2,'saiyan',$3) RETURNING id",[account.id,'Ret '+slot,slot++])).rows[0].id;
  // days: ile dni temu walka się zaczęła i skończyła (tu także ostatnio zmieniła, o ile test nie mówi inaczej).
  const at=days=>Date.now()-days*86400000;
  const battle=async(characterId,days,state={},status='finished')=>(await pool.query(
   `INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,created_at,updated_at)
    VALUES($1,$2,'x',$3,$4::jsonb,now()-make_interval(days=>$5),now()-make_interval(days=>$5)) RETURNING id`,
   [characterId,revision.id,status,JSON.stringify({status,processedThrough:at(days),enemies:[],hero:{hp:1,ki:1,maxHp:1,maxKi:1},...state}),days])).rows[0].id;
  const ids=async()=>(await pool.query('SELECT id FROM active_world_battles ORDER BY id')).rows.map(r=>r.id);
  const handler=worldStatusHandler({authenticate:async()=>({id:account.id})},pool);
  const status=async characterId=>(await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},`/api/v1/characters/${characterId}/world-battle`)).body.battle;

  const fighter=await hero(),looter=await hero(),idle=await hero(),fresh=await hero();
  const claimed=await battle(fighter,40,{lootClaimed:true,...pending}),empty=await battle(fighter,39,{pendingLoot:[]});
  const oldPending=await battle(fighter,38,pending),running=await battle(fighter,0,{},'running');
  const lootOld=await battle(looter,40,pending),lootOlder=await battle(looter,50,pending),lootLatest=await battle(looter,31);
  const idleOld=await battle(idle,60),idleLast=await battle(idle,45,{lootClaimed:true});
  const recentOld=await battle(fresh,3),recentLast=await battle(fresh,2);

  const chosen=async()=>Promise.all([fighter,looter,idle,fresh].map(async id=>(await status(id))?.id));
  const before=await chosen();
  assert.deepEqual(before,[running,lootOld,idleLast,recentLast],'trwająca, potem najnowszy nieodebrany łup, potem ostatnia');

  // Trwająca starsza niż inna walka tej postaci: chroni ją sam stan, nie to, że jest ostatnia.
  const climber=await hero(),climbing=await battle(climber,90,{},'running'),afterClimb=await battle(climber,1);

  const all=await ids();
  assert.equal(await pruneWorldBattles(pool,{days:battleRetentionDays({DBO_BATTLE_RETENTION_DAYS:'off'})}),0);
  assert.deepEqual(await ids(),all,'off: nic nie znika');

  const days=battleRetentionDays({});
  assert.equal(await pruneWorldBattles(pool,{days,limit:2}),2,'jedna partia nie przekracza limitu');
  assert.equal(await pruneWorldBattles(pool,{days}),1);
  assert.equal(await pruneWorldBattles(pool,{days}),0);
  assert.deepEqual(await ids(),[oldPending,running,lootOld,lootOlder,lootLatest,idleLast,recentOld,recentLast,climbing,afterClimb].sort());
  for(const gone of [claimed,empty,idleOld])assert.ok(!(await ids()).includes(gone));
  assert.deepEqual(await chosen(),before,'status pokazuje to samo po sprzątaniu');

  // Kolumna śledzi stan: po odebraniu łupu walka przestaje być chroniona.
  await pool.query(`UPDATE active_world_battles SET state=state||'{"lootClaimed":true}'::jsonb WHERE id=$1`,[lootOld]);
  assert.equal((await status(looter)).id,lootOlder);
  assert.equal(await pruneWorldBattles(pool,{days}),1,'odebrana stara walka jest teraz do usunięcia');
  assert.ok(!(await ids()).includes(lootOld));
 }finally{await pool.end();}
});

test('granica 30 dni liczy się od końca walki, nie od startu ani odbioru łupu',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ret_'+randomUUID()]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Ret Border','saiyan',0) RETURNING id",[account.id]);
  const minute=60000,month=30*86400000,now=Date.now();
  // Każda zaczęła się 40 dni temu; liczy się tylko to, kiedy się skończyła.
  const battle=async(endedAgo,state={},created='40 days')=>(await pool.query(
   `INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,created_at,updated_at,finished_at)
    VALUES($1,$2,'x','finished',$3::jsonb,now()-$4::interval,now(),to_timestamp($5::double precision/1000)) RETURNING id`,
   [hero.id,revision.id,JSON.stringify({processedThrough:now-endedAgo,lootClaimed:true,...state}),created,now-endedAgo])).rows[0].id;
  const justOver=await battle(month+minute),justUnder=await battle(month-minute),endedYesterday=await battle(86400000);
  const unclaimed=await battle(month*12,{lootClaimed:false,...pending}),latest=await battle(month*2,{},'1 day');
  assert.equal(await pruneWorldBattles(pool,{days:battleRetentionDays({})}),1);
  const left=(await pool.query('SELECT id FROM active_world_battles WHERE character_id=$1',[hero.id])).rows.map(r=>r.id).sort();
  assert.ok(!left.includes(justOver));
  assert.deepEqual(left,[justUnder,endedYesterday,unclaimed,latest].sort());
 }finally{await pool.end();}
});

// Gra zapisuje koniec sama; tu idzie prawdziwą drogą „Przerwij” z porzuconej ręcznej Wysokiej Wieży.
test('porzucona walka przerwana po 40 dniach liczy 30 dni od przerwania, nie od ostatniego ruchu',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ret_'+randomUUID()]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Ret Tower','saiyan',0) RETURNING id",[account.id]);
  const started=Date.now()-40*86400000;
  const state={started,processedThrough:started,status:'running',mode:'dungeon',manualTower:{v:2,tick:0},enemies:[],hero:{hp:1,ki:1,maxHp:1,maxKi:1}};
  const {rows:[abandoned]}=await pool.query(
   "INSERT INTO active_world_battles(character_id,revision_id,encounter_id,state,created_at,updated_at) VALUES($1,$2,'x',$3::jsonb,now()-interval '40 days',now()-interval '40 days') RETURNING id",
   [hero.id,revision.id,JSON.stringify(state)]);
  const stopped=await settleWorldBattle(pool,{characterId:hero.id,battleId:abandoned.id,accountId:account.id,stop:true});
  assert.equal(stopped.status,'finished');
  assert.equal((await pool.query("SELECT finished_at>now()-interval '1 minute' AS ok FROM active_world_battles WHERE id=$1",[abandoned.id])).rows[0].ok,true,'koniec zapisany');
  await pool.query("INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state) VALUES($1,$2,'x','finished','{}')",[hero.id,revision.id]);
  assert.equal(await pruneWorldBattles(pool,{days:30}),0);
  assert.equal((await pool.query('SELECT 1 FROM active_world_battles WHERE id=$1',[abandoned.id])).rowCount,1);
 }finally{await pool.end();}
});

test('walka bez zapisanej daty końca (sprzed migracji) liczy się od ostatniej zmiany, nie od startu',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ret_'+randomUUID()]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Ret Legacy','saiyan',0) RETURNING id",[account.id]);
  const battle=async(created,updated)=>(await pool.query(
   "INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,created_at,updated_at) VALUES($1,$2,'x','finished','{}',now()-$3::interval,now()-$4::interval) RETURNING id",
   [hero.id,revision.id,created,updated])).rows[0].id;
  const stale=await battle('60 days','31 days'),touched=await battle('50 days','1 day'),latest=await battle('1 day','1 day');
  await pruneWorldBattles(pool,{days:30});
  const left=(await pool.query('SELECT id FROM active_world_battles WHERE character_id=$1',[hero.id])).rows.map(r=>r.id).sort();
  assert.ok(!left.includes(stale));
  assert.deepEqual(left,[touched,latest].sort());
 }finally{await pool.end();}
});

test('sprzątacz kasuje według ustawienia, a odbiór łupu nie przesuwa końca walki',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['ret_'+randomUUID()]);
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Ret Sweep','saiyan',0) RETURNING id",[account.id]);
  const battle=async(days,state)=>(await pool.query(
   "INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,created_at,updated_at,finished_at) VALUES($1,$2,'x','finished',$3::jsonb,now()-make_interval(days=>$4),now()-make_interval(days=>$4),now()-make_interval(days=>$4)) RETURNING id",
   [hero.id,revision.id,JSON.stringify(state),days])).rows[0].id;
  const old=await battle(40,{lootClaimed:true});await battle(1,{lootClaimed:true});
  const exists=async id=>(await pool.query('SELECT 1 FROM active_world_battles WHERE id=$1',[id])).rowCount===1;
  const quiet={log(){},warn(){}};
  // Cała droga od .env do DELETE: log może mówić „off”, a przebieg i tak kasować.
  const sweep=value=>battleSweeper(pool,{DBO_BATTLE_RETENTION_DAYS:value},quiet)();
  for(const value of ['OFF','45']){await sweep(value);assert.ok(await exists(old),value+': walka sprzed 40 dni zostaje');}
  await sweep('');assert.ok(!(await exists(old)),'puste = 30 dni');

  const unclaimed=await battle(10,{lootClaimed:false,pendingLoot:[]});
  const finishedAt=async()=>(await pool.query('SELECT finished_at::text AS at FROM active_world_battles WHERE id=$1',[unclaimed])).rows[0].at;
  const before=await finishedAt();
  assert.equal((await claimWorldLoot(pool,{characterId:hero.id,battleId:unclaimed,accountId:account.id})).replayed,false);
  assert.equal(await finishedAt(),before,'odbiór łupu nie zmienia daty końca');
 }finally{await pool.end();}
});
