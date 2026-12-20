import {TrainingService} from '../src/character/training-service.mjs';
import {equipItem,unequipItem} from '../src/inventory/equipment.mjs';
import {listBagUpgrades} from '../src/inventory/upgrade.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import pg from 'pg';
test('universal PvP boots affect smith, training and duels only when worn',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const login='bot'+randomUUID().slice(0,8);
  const {id:accountId}=await new AuthService(pool).register(login,randomUUID());
  const {id:characterId}=await new CharacterService(pool).create(accountId,{name:login,raceId:'saiyan'});
  await pool.query('update characters set level=500 where id=$1',[characterId]);
  const revisionId=(await pool.query("select id from content_revisions where status='published'")).rows[0].id;
  const opts= {characterId,revisionId,set:'pvp',slot:'buty',capacity:360};
  const add=async(lv,slot,level=0)=>(await pool.query("insert into inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) values($1,$2,'common',1,$3,$4) returning id",[characterId,'pvp-'+lv+'-buty',slot,level])).rows[0].id;
  const change=async itemId=>{
   const c=await pool.connect();try{await c.query('begin');
    if(itemId)await equipItem(c,{...opts,itemId});else await unequipItem(c,opts);
    await c.query('commit');
   }catch(e){await c.query('rollback');throw e}finally{c.release()}
  };
  const id=await add(1,20);
  for(const race of ['saiyan','ziemianin','nameczanin','demon-mrozu','majin']){
   await pool.query('update characters set race_id=$1 where id=$2',[race,characterId]);
   await change(id);await change();
  }
  await pool.query("update characters set race_id='saiyan' where id=$1",[characterId]);
  const chance=async()=> (await listBagUpgrades(pool,{characterId,accountId})).items.find(i=>i.id===id).quote.chance;
  const initial=await chance();
  await change(await add(70,21,2));assert.equal(await chance(),initial+3);
  await change();assert.equal(await chance(),initial);
  const training=new TrainingService(pool),preview=async h=>(await training.preview(accountId,characterId,'strength',h)).reward;
  const before=await preview(2);
  await change(await add(449,22));
  const subtotal=Math.floor(before*1.01);
  assert.equal(await preview(2),subtotal+Math.floor(subtotal/100));
  await change();assert.equal(await preview(2),before);
  await change(await add(200,23));
  const main=await loadPlayerSnapshot(pool,characterId,revisionId),pvp=await loadPlayerSnapshot(pool,characterId,revisionId,{mode:'pvp'});
  assert.equal(buildDuelParticipant(pvp,pvp,[]).fighter.technique.extraTechniqueReductionPct,1);
  assert.equal(buildDuelParticipant(pvp,main,[]).fighter.technique.extraTechniqueReductionPct,0);
 }finally{await pool.end()}
});