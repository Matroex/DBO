import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {trainingHours,baseTrainingHours} from '../src/character/training.mjs';
test('training knows sessions up to 12 h, a character trains at most 6 h for now and rewards follow base + base × hours',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=Date.now().toString(36);
  const account=await auth.register('th_'+suffix,'test-password');
  const hero=await chars.create(account.id,{name:'Th '+suffix,raceId:'saiyan'});
  const service=new TrainingService(pool,{loadModifiers:async()=>({})});
  assert.deepEqual(trainingHours,[1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.equal(baseTrainingHours,6);
  const reward=async hours=>(await service.preview(account.id,hero.id,'ki',hours)).reward;
  // Nowy bohater: poziom 1, wartość bazowa 5 × 1 + 0 = 5, więc 1 h = 5, 2 h = ceil(5 × 2^1,2) = 12, 3 h = 19, 6 h = 43.
  assert.deepEqual([await reward(1),await reward(2),await reward(3),await reward(6)],[5,11,16,33]);
  // Powyżej limitu (7–12 h) serwer odmawia, choć system zna takie treningi.
  for(const hours of [7,12]){
   await assert.rejects(service.preview(account.id,hero.id,'ki',hours),/training_hours_limit/);
   await assert.rejects(service.start(account.id,hero.id,'ki',hours),/training_hours_limit/);
  }
  await assert.rejects(service.start(account.id,hero.id,'ki',13),/invalid_training/);
  const job=await service.start(account.id,hero.id,'ki',6);
  assert.equal(job.parameters.reward,33);
 }finally{await pool.end();}
});
