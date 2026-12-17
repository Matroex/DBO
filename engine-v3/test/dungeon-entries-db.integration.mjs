import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {reserveDungeonEntry,dungeonEntriesRemaining,dungeonEntryLimit} from '../src/battle/high-tower-dungeon.mjs';
test('spirit dungeon bonus raises the daily entry limit',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('dng_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Dng '+suffix,raceId:'saiyan'});
  await pool.query('UPDATE characters SET level=50 WHERE id=$1',[hero.id]);
  assert.equal(await dungeonEntryLimit(pool,hero.id),1);
  await reserveDungeonEntry(pool,hero.id);
  await assert.rejects(reserveDungeonEntry(pool,hero.id),/dungeon_daily_limit/);
  await pool.query("INSERT INTO character_spirit_progress(character_id,bonuses) VALUES($1,$2::jsonb) ON CONFLICT(character_id) DO UPDATE SET bonuses=EXCLUDED.bonuses",[hero.id,JSON.stringify({dungeon:2})]);
  assert.deepEqual(await dungeonEntriesRemaining(pool,hero.id),{entriesRemaining:2,entryLimit:3});
  await reserveDungeonEntry(pool,hero.id);await reserveDungeonEntry(pool,hero.id);
  await assert.rejects(reserveDungeonEntry(pool,hero.id),/dungeon_daily_limit/);
  assert.deepEqual(await dungeonEntriesRemaining(pool,hero.id),{entriesRemaining:0,entryLimit:3});
 }finally{await pool.end();}
});
