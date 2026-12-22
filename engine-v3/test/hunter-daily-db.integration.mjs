import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {HunterService} from '../src/character/hunter.mjs';
import {emptyHunterRules} from '../src/content/hunter-rules.mjs';
test('claiming a hunter task counts one daily quest, repeats count nothing',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const account=await new AuthService(pool).register('hunt_'+randomUUID().slice(0,8),'test-password');
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Hunt '+randomUUID().slice(0,8),rev.id]);
  await pool.query("INSERT INTO character_world_location(character_id,map_id,position_x,position_y,position_at) VALUES($1,'test',0,0,now())",[hero.id]);
  const service=new HunterService(pool,{loadMap:async()=>({npc:[{hunterId:'test',x:0,y:0}]})});
  service.npc=async()=>({rules:emptyHunterRules(),hunter:{id:'test'}});
  const c=await pool.connect();let day;try{day=await service.today(c);}finally{c.release();}
  const quest={questId:'mistrz-treningu',day};
  await pool.query('INSERT INTO character_hunter_quests(character_id,day,quest_id,data,progress,accepted) VALUES($1,$2,$3,$4::jsonb,1,true)',[hero.id,day,quest.questId,JSON.stringify({type:'training',count:1,button:'T',story:'',rewards:[]})]);
  const counted=async()=>(await pool.query('SELECT COALESCE(sum(quests),0)::int AS n FROM character_daily_activities WHERE character_id=$1',[hero.id])).rows[0].n;
  await Promise.all([service.claim(account.id,hero.id,'test',quest),service.claim(account.id,hero.id,'test',quest)]);
  assert.equal(await counted(),1);
  await service.claim(account.id,hero.id,'test',quest);
  assert.equal(await counted(),1);
 }finally{await pool.end();}
});
