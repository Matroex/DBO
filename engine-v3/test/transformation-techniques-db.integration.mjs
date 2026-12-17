import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {loadOwnedTechniques,validateTechniqueDefinition} from '../src/character/technique-catalog.mjs';
test('transformation techniques are passive and stay out of combat techniques',async()=>{
 assert.throws(()=>validateTechniqueDefinition({id:'x',name:'X',cost:0,baseDamage:0,kind:'transformation',formId:'nope',levels:Array.from({length:5},()=>({costKi:1,costHpPct:1,statMultiplier:1,damagePct:1,durationMinutes:60,durationRounds:1,cooldownRounds:0,backlashMultiplier:1}))},'x'),/invalid_technique_definition/);
 assert.throws(()=>validateTechniqueDefinition({id:'x',name:'X',cost:0,baseDamage:0,formId:'ssj'},'x'),/invalid_technique_definition/);
 assert.equal(validateTechniqueDefinition({id:'x',name:'X',cost:0,baseDamage:0,kind:'transformation',formId:'ssj',levels:Array.from({length:5},()=>({costKi:1,costHpPct:1,statMultiplier:1,damagePct:1,durationMinutes:60,durationRounds:1,cooldownRounds:0,backlashMultiplier:1}))},'x').formId,'ssj');
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const suffix=Date.now().toString(36),auth=new AuthService(pool),chars=new CharacterService(pool);
  const player=await auth.register('trf_'+suffix,'test-password'),hero=await chars.create(player.id,{name:'Trf '+suffix,raceId:'saiyan'});
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const c=await pool.connect();
  try{
   await c.query('BEGIN');await c.query('SET LOCAL session_replication_role=replica');
   await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'technique','kaioken-test',$2::jsonb) ON CONFLICT DO NOTHING",[rev.id,JSON.stringify({id:'kaioken-test',name:'Kaioken',cost:0,baseDamage:0,kind:'transformation',formId:'kaioken',levels:Array.from({length:5},()=>({costKi:1,costHpPct:1,statMultiplier:1,damagePct:1,durationMinutes:60,durationRounds:1,cooldownRounds:0,backlashMultiplier:1}))})]);
   await c.query('COMMIT');
  }finally{c.release();}
  await pool.query("INSERT INTO character_techniques(character_id,technique_id,level) VALUES($1,'kaioken-test',1) ON CONFLICT DO NOTHING",[hero.id]);
  assert.equal((await loadOwnedTechniques(pool,hero.id,rev.id)).some(t=>t.id==='kaioken-test'),false);
  const passive=await loadOwnedTechniques(pool,hero.id,rev.id,{transformations:true});
  assert.deepEqual(passive.map(t=>[t.id,t.formId]),[['kaioken-test','kaioken']]);
 }finally{await pool.end();}
});
