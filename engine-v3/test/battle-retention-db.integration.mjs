import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {battleRetentionDays,pruneWorldBattles} from '../src/db/battle-retention.mjs';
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
   `INSERT INTO active_world_battles(character_id,revision_id,encounter_id,status,state,created_at,updated_at)
    VALUES($1,$2,'x','finished',$3::jsonb,now()-$4::interval,now()) RETURNING id`,
   [hero.id,revision.id,JSON.stringify({processedThrough:now-endedAgo,lootClaimed:true,...state}),created])).rows[0].id;
  const justOver=await battle(month+minute),justUnder=await battle(month-minute),endedYesterday=await battle(86400000);
  const unclaimed=await battle(month*12,{lootClaimed:false,...pending}),latest=await battle(month*2,{},'1 day');
  assert.equal(await pruneWorldBattles(pool,{days:battleRetentionDays({})}),1);
  const left=(await pool.query('SELECT id FROM active_world_battles WHERE character_id=$1',[hero.id])).rows.map(r=>r.id).sort();
  assert.ok(!left.includes(justOver));
  assert.deepEqual(left,[justUnder,endedYesterday,unclaimed,latest].sort());
 }finally{await pool.end();}
});

test('okres przechowywania: domyślnie 30 dni, off wyłącza, inaczej dodatnia liczba całkowita',()=>{
 assert.equal(battleRetentionDays({}),30);
 assert.equal(battleRetentionDays({DBO_BATTLE_RETENTION_DAYS:''}),30);
 assert.equal(battleRetentionDays({DBO_BATTLE_RETENTION_DAYS:'7'}),7);
 assert.equal(battleRetentionDays({DBO_BATTLE_RETENTION_DAYS:'off'}),null);
 for(const value of ['0','-1','7d','1.5',' 7','999999'])assert.throws(()=>battleRetentionDays({DBO_BATTLE_RETENTION_DAYS:value}),/Invalid DBO_BATTLE_RETENTION_DAYS/,value);
});
