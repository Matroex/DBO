import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantReward} from '../src/content/quest-service.mjs';
import {requiredExperience,validateExperienceRules} from '../dist/domain/progression.js';
test('level-exp-pct reward is a percent of the experience a whole level costs',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('lxp_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Lxp '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[def]}=await pool.query("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='experience'",[rev.id]);
  const need=requiredExperience(validateExperienceRules(def.data),1);
  const p={character_id:hero.id,revision_id:rev.id};
  await grantReward(pool,p,{type:'level-exp-pct',amount:50});
  const half=(await pool.query('SELECT level,experience::text FROM characters WHERE id=$1',[hero.id])).rows[0];
  assert.equal(half.level,1);assert.equal(BigInt(half.experience),need/2n);
  await grantReward(pool,p,{type:'level-exp-pct',amount:1000});
  assert.ok((await pool.query('SELECT level FROM characters WHERE id=$1',[hero.id])).rows[0].level>1);
  await assert.rejects(grantReward(pool,p,{type:'level-exp-pct',amount:-1}),/quest_reward_unsupported/);
 }finally{await pool.end();}
});
