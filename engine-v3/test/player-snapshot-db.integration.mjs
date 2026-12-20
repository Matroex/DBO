import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {grantQuestStats} from '../src/character/quest-stat-rewards.mjs';
import {setGmStat} from '../src/character/gm-stats.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('persistent snapshot, quest replay and GM permissions',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
 const account=async()=>(await pool.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['snapshot_'+randomUUID(),'test'])).rows[0].id;
 const owner=await account(),gm=await account();
 await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[gm]);
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Snapshot Hero','saiyan',0) RETURNING id",[owner])).rows[0].id;
 const revision=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100)',[id,stat]);
 await pool.query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'medytacja',6)",[id]);
 await pool.query("INSERT INTO character_spirit_progress(character_id,bonuses) VALUES($1,$2)",[id,JSON.stringify({stats:5})]);
 const guild=(await pool.query("INSERT INTO guilds(name,level,buildings) VALUES('Snapshot Guild',40,$1) RETURNING id",[JSON.stringify({arena:10})])).rows[0].id;
 await pool.query('INSERT INTO guild_members(character_id,guild_id) VALUES($1,$2)',[id,guild]);
 const claim={characterId:id,revisionId:revision,rewardId:'snapshot-test',deltas:{strength:20,questMaxHp:-20,questDefenseBonus:50}};
 const grant=async()=>{const c=await pool.connect();try{await c.query('BEGIN');const result=await grantQuestStats(c,claim);await c.query('COMMIT');return result;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const results=await Promise.all([grant(),grant()]);assert.equal(results.filter(r=>r.applied).length,1);
 await assert.rejects(setGmStat(pool,{actorId:owner,characterId:id,stat:'gmMaxHp',value:1000}),/Forbidden/);
 await setGmStat(pool,{actorId:gm,characterId:id,stat:'gmMaxHp',value:1000});
 const x=await loadPlayerSnapshot(pool,id,revision);
 near(x.attributes.strength,(120*1.05+300)*1.02);
 near(x.attributes.endurance,(100*1.05+300)*1.02);
 near(x.maxHp,980*1.01);
 near(x.armor,(x.attributes.endurance*.5+50)*1.01);
 assert.equal((await pool.query("SELECT count(*) FROM admin_audit WHERE target_id=$1 AND action='character.stat.set'",[id])).rows[0].count,'1');
 await setGmStat(pool,{actorId:gm,characterId:id,stat:'gmMaxHp',value:null});
 const y=await loadPlayerSnapshot(pool,id,revision);
 near(y.maxHp,(300+y.attributes.endurance*1.25-20)*1.01);
 }finally{await pool.end();}
});
