import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {DailyActivityService,recordDailyActivity} from '../src/character/daily-activities.mjs';
test('daily reward transactions are owner-only and idempotent across concurrent claims',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),account=await auth.register('daily_'+randomUUID().slice(0,8),'test-password'),other=await auth.register('daily_'+randomUUID().slice(0,8),'test-password');
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Daily '+randomUUID().slice(0,8),rev.id]);
  const service=new DailyActivityService(pool),initial=await service.status(account.id,hero.id);
  await assert.rejects(service.status(other.id,hero.id),/character_missing/);
  await assert.rejects(service.claim(account.id,hero.id,initial.day,0),/daily_not_ready/);
  const c=await pool.connect();try{await c.query('BEGIN');for(const [kind,n] of [['kills',15],['bosses',3],['quests',1]])for(let i=0;i<n;i++)await recordDailyActivity(c,{characterId:hero.id,kind});await c.query('COMMIT');}finally{c.release();}
  await assert.rejects(service.claim(account.id,hero.id,'2000-01-01',0),/daily_day_conflict/);
  await Promise.all([service.claim(account.id,hero.id,initial.day,0),service.claim(account.id,hero.id,initial.day,0)]);
  await service.claim(account.id,hero.id,initial.day,1);await service.claim(account.id,hero.id,initial.day,2);
  const final=await service.claim(account.id,hero.id,initial.day,2);
  assert.equal(final.points,'1');assert.equal(final.coins,'3');assert.ok(final.tasks.every(t=>t.claimed));
  assert.equal((await pool.query("SELECT sum(quantity)::text AS n FROM inventory_items WHERE character_id=$1 AND definition_id='smith-symbol'",[hero.id])).rows[0].n,'3');
 }finally{await pool.end();}
});
