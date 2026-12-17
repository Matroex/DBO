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
 }finally{await pool.end();}
});
