import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
test('technique upgrades enforce revision, exact decimal KI and atomic single payment',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['tech_'+randomUUID()]);
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,250,0,$3) RETURNING id",[account.id,'Tech '+randomUUID().slice(0,8),rev.id]);
  await pool.query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'ki',199.99999999)",[hero.id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',5000)",[hero.id]);
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'fala_uderzeniowa',1)",[hero.id]);
  await pool.query("INSERT INTO character_particles(character_id,particle_id,amount) VALUES($1,'zenkai',500)",[hero.id]);
  const status=()=>techniqueUpgradeService(pool,account.id,hero.id);
  const input={techniqueId:'fala_uderzeniowa',expectedRank:1,expectedRevisionId:rev.id};
  const upgrade=x=>techniqueUpgradeService(pool,account.id,hero.id,x);
  assert.equal((await status()).techniques[0].upgrade.reason,'required_ki');
  await assert.rejects(upgrade({...input,expectedRevisionId:randomUUID()}),/technique_revision_conflict/);
  await assert.rejects(upgrade(input),/required_ki/);
  await pool.query("UPDATE character_stats SET value=200 WHERE character_id=$1 AND stat_id='ki'",[hero.id]);
  assert.equal((await status()).techniques[0].upgrade.available,true);
  const results=await Promise.allSettled([upgrade(input),upgrade(input)]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.match(results.find(x=>x.status==='rejected').reason.message,/technique_rank_conflict/);
  assert.equal((await status()).techniques[0].level,2);
  assert.equal((await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[hero.id])).rows[0].balance,'0');
  // Próg Boskiej KI: blokuje bez niej, po spełnieniu nie zostaje zużyty. Opublikowanej treści nie wolno edytować, więc nowa rewizja.
  await pool.query('UPDATE characters SET level=500 WHERE id=$1',[hero.id]);
  const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[rev.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $1,kind,definition_id,data FROM content_definitions WHERE revision_id=$2',[next.id,rev.id]);
  await pool.query("UPDATE content_definitions SET data=data||jsonb_build_object('upgrades',$2::jsonb) WHERE revision_id=$1 AND kind='technique' AND definition_id='fala_uderzeniowa'",[next.id,JSON.stringify([{to:2,gold:0,kiStat:0,level:1},{to:3,gold:0,kiStat:0,divineKi:1000,level:1}])]);
  await pool.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[rev.id]);
  await pool.query("UPDATE content_revisions SET status='published' WHERE id=$1",[next.id]);
  // CI puszcza kolejne testy na tej samej bazie, więc po sprawdzeniu wraca oryginalna treść.
  try{
  const god={...input,expectedRank:2,expectedRevisionId:next.id};
  await assert.rejects(upgrade(god),/required_divine_ki/);
  await pool.query("INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,'divineKi',1000)",[hero.id]);
  assert.equal((await upgrade(god)).techniques[0].level,3);
  assert.equal((await pool.query("SELECT value FROM character_stats WHERE character_id=$1 AND stat_id='divineKi'",[hero.id])).rows[0].value,'1000.00000000');
  }finally{
   await pool.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[next.id]);
   await pool.query("UPDATE content_revisions SET status='published' WHERE id=$1",[rev.id]);
  }
 }finally{await pool.end();}
});
