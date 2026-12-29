import {changeMarket} from '../src/character/market.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {WorldService} from '../src/battle/world-service.mjs';
import {buildWorldStart,buildWorldContext} from '../src/battle/world-adapters.mjs';
import {calculateWorldKill} from '../src/battle/world-rewards.mjs';
import {publicWorldStatus} from '../src/battle/world-status-http.mjs';
import {equipItem} from '../src/inventory/equipment.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {buildDuelParticipant} from '../src/battle/duel-participants.mjs';
import {listBagUpgrades,upgradeBagItem} from '../src/inventory/upgrade.mjs';
import {validateItemDefinition} from '../src/content/item-definition.mjs';
import {jewelryCost} from '../dist/domain/pvp-jewelry.js';
import {previewItem} from '../src/content/item-preview.mjs';
test('jewelry survives settlement, claim, scaling, use and endless upgrading',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
 const accountId=(await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['jel_'+randomUUID()])).rows[0].id;
 const id=(await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level) VALUES($1,$2,'saiyan',0,500) RETURNING id",[accountId,'Gem'+randomUUID().slice(0,8)])).rows[0].id;
 const query=(sql,...args)=>pool.query(sql,[id,...args]);
 for(const stat of ['strength','speed','endurance','intelligence','ki'])await query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,10000)',stat);
 const revisionId=(await pool.query("SELECT id FROM content_revisions WHERE status='published'")).rows[0].id;
 const defs=(await pool.query("SELECT definition_id AS id,data,kind FROM content_definitions WHERE revision_id=$1 AND (kind='combat_rules' OR kind='item' AND definition_id ~ '^pvp-([0-9]+|saiyan|ziemianin)-')",[revisionId])).rows;
 const items=defs.filter(d=>d.kind==='item');assert.equal(items.length,104);
 for(const {id:key,data} of items){
  validateItemDefinition(data);assert.equal(data.category,'pvp');assert.equal(data.requiredRace,key.endsWith('-whip')?'nameczanin':key.match(/^pvp-(saiyan|ziemianin)-/)?.[1]);
  for(const level of [0,1,9,18,100])for(const qualityId of data.qualityIds){
   const {resolved}=previewItem(defs,{id:key,data,qualityId,level});
   const mult=defs.find(x=>x.id==='item_scaling').data.qualityMultipliers[data.qualityIds.indexOf(qualityId)]??2.5;
   for(const [k,v] of Object.entries(data.base)){
    // Buty Kowalskie: po +10 przyrost co 10 poziomów, legendarne mają ×1,6 w dół.
    const boots=key==='pvp-70-buty'&&k==='upgradeChancePct';
    const grown=v+(boots&&level>10?10+Math.floor((level-10)/10):level);
    assert.equal(resolved[k],boots&&qualityId==='legendary'?Math.floor(grown*8/5):Math.round(grown*mult*100)/100,key+' '+k);
   }
  }
 }
 const service=new WorldService(pool,{buildStart:(c,args)=>buildWorldStart(c,args,Date.now()-10000),buildContext:(c,s,r)=>buildWorldContext(c,s,r,()=>.99),calculateKill:(c,r,k)=>calculateWorldKill(c,r,k,()=>0)});
 const battle=await service.start(accountId,id,'forest:mob:0');
 const end=await service.stop(accountId,id,battle.id);
 const pending=publicWorldStatus(end).pendingLoot.filter(x=>x.definitionId.startsWith('pvp-'));
 assert.deepEqual(pending.map(x=>x.definitionId),['pvp-saiyan-1-rekawice','pvp-majin-1-zbroja']);assert.equal(pending[0].qualityId,'legendary');assert.equal(pending[0].upgradeLevel,4);
 await service.claim(accountId,id,battle.id);
 const loot=(await query("SELECT * FROM inventory_items WHERE character_id=$1 AND definition_id LIKE 'pvp-%'")).rows;
 assert.ok(loot.length>=1&&loot.every(i=>i.upgrade_level===4&&i.quality_id==='legendary'));
 const add=async(key,slot,level=0,qty=1)=>(await query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,upgrade_level) VALUES($1,$2,'common',$3,$4,$5) RETURNING id",key,qty,slot,level)).rows[0].id;
 const equip=async(itemId,slot,set='pvp')=>{
  const c=await pool.connect();try{await c.query('BEGIN');await equipItem(c,{characterId:id,itemId,revisionId,set,slot});await c.query('COMMIT');}
  catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
 const foreign=await add('pvp-ziemianin-1-opaska',310);
 await assert.rejects(equip(foreign,'opaska'),/Required race/);
 await changeMarket(pool,accountId,id,{action:'list',itemId:foreign,quantity:1,price:100,operationId:randomUUID()});
 assert.equal((await query("select * from market_offers where seller_id=$1 and definition_id='pvp-ziemianin-1-opaska'")).rowCount,1);

 const necklace=await add('pvp-400-naszyjnik',350,9);
 await assert.rejects(equip(necklace,'naszyjnik','main'),/Wrong item category/);
 await equip(necklace,'naszyjnik');
 await equip(await add('pvp-99-kolczyki',351,4),'kolczyki');
 await equip(await add('pvp-500-pierscien',352,5),'pierscien');
 const p=await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'});
 for(const race_id of ['saiyan','ziemianin','nameczanin','demon-mrozu','majin']){
  const {fighter:f}=buildDuelParticipant(p,{...p,character:{race_id}},[]);
  assert.equal(f.normal.outgoingRacePct,5);assert.equal(f.technique.outgoingRacePct,5);
  assert.equal(f.normal.incomingRacePct,10);assert.equal(f.bleedChancePct,13);
 }
 assert.equal((await loadPlayerSnapshot(pool,id,revisionId)).bonuses.bleedChance,0);
 await equip(await add('pvp-saiyan-500-zbroja',312),'zbroja');
 const armored=await loadPlayerSnapshot(pool,id,revisionId,{mode:'pvp'});
 // [46b] 10% i 5% z dwóch przedmiotów mnożą się: 1−0,9×0,95.
 assert.equal(buildDuelParticipant(p,armored,[]).fighter.normal.incomingRacePct,14.5);
 const keys=['pvp-500-naszyjnik','pvp-saiyan-500-opaska'];
 await query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',1000000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000000");
 await query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'kowalstwo',1)");
 for(const [index,key] of keys.entries()){
 const itemId=await add(key,355+index,17);
 const before=await listBagUpgrades(pool,{characterId:id,accountId}),entry=before.items.find(i=>i.id===itemId);
 assert.equal(entry.quote.chance,0);assert.equal(entry.quote.gold,90000);assert.equal(entry.preview.next.allStatsPct,index?28:23);
 for(const [i,m] of jewelryCost(key,18).entries())await add(m.id,360+index*5+i,0,m.count);
 const upgraded=await upgradeBagItem(pool,{accountId,characterId:id,itemId,operationId:randomUUID(),bonuses:{smithRank:1,smithChanceBonus:130}});
 assert.equal(upgraded.level,18);assert.ok(upgraded.success);
 }
 }finally{await pool.end();}
});
