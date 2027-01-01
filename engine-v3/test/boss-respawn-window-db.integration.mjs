import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {bossAvailability} from '../src/battle/boss-availability.mjs';
import {registerBossVictory} from '../src/battle/boss-victories.mjs';
import {usePremiumItem,bossBeanId} from '../src/character/premium-effects.mjs';

const bossId='centralforest:boss';

test('respawn and magic bean see every victory that still counts, whatever the day it was recorded on',async t=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const one=async(sql,...args)=>(await pool.query(sql,args)).rows[0];
  const published=(await one("SELECT id FROM content_revisions WHERE status='published'")).id;
  const rules=(await one("SELECT data FROM content_definitions WHERE revision_id=$1 AND kind='combat_rules' AND definition_id='boss_daily'",published)).data;
  // A fresh account and character per case, so no case sees another one's victories.
  const freshHero=async()=>{
   const accountId=(await one("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",'respawn_'+randomUUID())).id;
   return (await one("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,500) RETURNING id",accountId,'Resp'+randomUUID().slice(0,8))).id;
  };
  // The victory is recorded by the game's own code, which derives victory_day from the battle time.
  const win=async(characterId,createdAt)=>{
   const battle=await one(`INSERT INTO battle_records(character_id,revision_id,mode,outcome,rounds,result,created_at) VALUES($1,$2,'boss','win',1,$3,$4) RETURNING id`,characterId,published,{enemyId:bossId},createdAt);
   const c=await pool.connect();
   try{await c.query('BEGIN');await registerBossVictory(c,{characterId,battleId:battle.id});await c.query('COMMIT');}
   catch(error){await c.query('ROLLBACK');throw error;}finally{c.release();}
  };
  const revisionWith=async respawnMinutes=>{
   const id=(await one('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',published)).id;
   await pool.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'combat_rules','boss_daily',$2)",[id,{...rules,respawnMinutes}]);
   return id;
  };
  const respawnAt=async(characterId,revisionId,now)=>(await bossAvailability(pool,{characterId,bossId,revisionId,now,equipment:[]})).respawnAt;

  // Warsaw midnights, including both daylight saving changes and a year boundary.
  const moments=['2026-03-28T22:59:59.999Z','2026-03-28T23:00:00.000Z','2026-10-24T22:00:00.000Z','2026-10-25T22:59:59.999Z','2025-12-31T22:59:59.999Z','2026-06-15T12:00:00.000Z'].map(Date.parse);
  for(const minutes of [0,30,360,1440,10081,525600]){
   const revisionId=await revisionWith(minutes);
   await t.test(`respawn of ${minutes} min`,async()=>{
    for(const wonAt of moments){
     const id=await freshHero();await win(id,new Date(wonAt));
     const end=wonAt+minutes*60000;
     if(minutes)assert.equal(await respawnAt(id,revisionId,end-1),end,new Date(wonAt).toISOString()+' still counting');
     assert.equal(await respawnAt(id,revisionId,end),null,new Date(wonAt).toISOString()+' over');
    }
   });
  }

  await t.test('magic bean counts wins of the last 24 hours only',async()=>{
   const use=async characterId=>{const c=await pool.connect();try{return await usePremiumItem(c,characterId,bossBeanId);}finally{c.release();}};
   const ago=async hours=>(await one("SELECT now()-$1*interval '1 hour' AS at",hours)).at;
   const old=await freshHero();await win(old,await ago(25));
   await assert.rejects(use(old),/no_boss_cooldown/);
   for(const hours of [0,12,23.9]){
    const id=await freshHero();await win(id,await ago(hours));
    assert.equal((await use(id)).bossReset,true,hours+' h ago');
    await assert.rejects(use(id),/no_boss_cooldown/);
   }
  });
 }finally{await pool.end();}
});
