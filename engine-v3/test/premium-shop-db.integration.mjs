import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {PremiumShopService,starterContents} from '../src/character/premium-shop.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {TrainingService} from '../src/character/training-service.mjs';
import {SpiritService} from '../src/character/spirit-session.mjs';
import {CapsuleService,moveStored} from '../src/character/storage.mjs';
import {loadEffects,effectsAt} from '../src/character/dragon-shop.mjs';
import {timedBonuses} from '../src/character/timed-bonuses.mjs';
import {contractCommission} from '../src/character/market.mjs';
import {loadWorldMoveSpeedPct,loadWorldMapSpeedPct} from '../src/battle/world-travel-policy.mjs';

test('premium shop: purchases, limits, effects, capsule pages, warehouse lock and training queue',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const {id:account}=await new AuthService(pool).register('premium_'+randomUUID().slice(0,8),'test-password');
  const {rows:[revision]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[{id}]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,30,0,$3) RETURNING id",[account,'Prem '+randomUUID().slice(0,8),revision.id]);
  for(const stat of ['strength','speed','endurance','intelligence','ki'])await pool.query('INSERT INTO character_stats(character_id,stat_id,value) VALUES($1,$2,100)',[id,stat]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'zeni',5000),($1,'gold',0)",[id]);
  const shop=new PremiumShopService(pool);
  const buy=(key,option,expectedPrice,operationId=randomUUID())=>shop.buy(account,id,'own',{operationId,key,option,expectedPrice});
  const count=async definition=>Number((await pool.query('SELECT coalesce(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definition])).rows[0].n);
  const tx=async fn=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
  const use=async definition=>{
   const {rows:[item]}=await pool.query('SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[id,definition]);
   return tx(c=>openUsableItem(c,{characterId:id,itemId:item.id,operationId:randomUUID()}));
  };

  // Zwykły zakup, powtórka tej samej operacji, zła cena.
  const operation=randomUUID();
  assert.equal((await buy('change-scroll',5,131,operation)).zeni,'4869');
  assert.equal((await buy('change-scroll',5,131,operation)).zeni,'4869');
  assert.equal(await count('change-scroll'),5);
  await assert.rejects(buy('change-scroll',1,1),/price_changed/);
  await assert.rejects(buy('wzmocnienie-gildii',1,75),/premium_unavailable/);

  // Pakiet raz na postać; wszystko przypisane.
  let state=await buy('pakiet-startowy',1,200);
  for(const [definition,quantity] of starterContents)assert.equal(await count(definition),quantity,definition);
  assert.equal(state.starter.bought,true);
  await assert.rejects(buy('pakiet-startowy',1,200),/premium_owned/);
  await assert.rejects(buy('mroczna-chmurka',1,400),/premium_owned/);
  assert.equal((await pool.query("SELECT count(*) FROM inventory_items WHERE character_id=$1 AND attributes->>'dragonBound' IS NULL",[id])).rows[0].count,'0');

  // Przedmioty czasowe po użyciu: szybkość, bonusy w panelu, sklep z efektami.
  const speed=await loadWorldMoveSpeedPct(pool,id);
  await use('buty-odrzutowe');await use('kula-doswiadczenia');await use('smoczy-radar-precyzyjny');
  assert.equal(await loadWorldMoveSpeedPct(pool,id),speed+100);
  assert.ok(await loadWorldMapSpeedPct(pool,id)<=100);
  await buy('umowa-handlarza',14,150);await use('umowa-handlarza-14');
  assert.equal(await contractCommission(pool,id,1000),500);
  const buffs=effectsAt(await loadEffects(pool,id),Date.now());
  assert.equal(buffs.premiumXp,100);assert.equal(buffs.premiumDrop,100);

  // Magiczna fasolka bez odliczania nie znika.
  await buy('magiczna-fasolka',1,5);
  await assert.rejects(use('magiczna-fasolka'),/no_boss_cooldown/);
  assert.equal(await count('magiczna-fasolka'),1);
  await buy('punkty-transmisji',10,43);
  assert.equal((await pool.query('SELECT transmission_points FROM characters WHERE id=$1',[id])).rows[0].transmission_points,10);

  // Wzmocnienie gildii: efekt dla członka, limit 24 h.
  const {rows:[guild]}=await pool.query("INSERT INTO guilds(name,tag,leader_id) VALUES($1,$2,$3) RETURNING id",['Prem '+randomUUID().slice(0,8),randomUUID().slice(0,4),id]);
  await pool.query('INSERT INTO guild_members(guild_id,character_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[guild.id,id]);
  for(let i=0;i<8;i++)await buy('wzmocnienie-gildii',1,75);
  await assert.rejects(buy('wzmocnienie-gildii',1,75),/premium_limit/);
  assert.equal(effectsAt(await loadEffects(pool,id),Date.now()).guildXp,50);

  // Ulepszenia: trening 12 h i kolejka, limit 90 dni.
  const training=new TrainingService(pool);
  await assert.rejects(training.start(account,id,'strength',12),/training_hours_limit/);
  await buy('wszystkie-ulepszenia',30,36);
  await buy('ulepszenie-trening',30,15);await buy('ulepszenie-trening',30,15);
  await assert.rejects(buy('ulepszenie-trening',1,1),/premium_limit/);
  const panel=await timedBonuses(pool,id,revision.id);
  for(const effect of ['buty-odrzutowe','kula-doswiadczenia','wzmocnienie-gildii','ulepszenie-kolejka'])assert.ok(panel.bonuses.some(b=>b.effect===effect),effect);

  const first=await training.start(account,id,'strength',12);
  assert.deepEqual((await training.start(account,id,'ki',2)).queued,{attribute:'ki',hours:2});
  await assert.rejects(training.start(account,id,'ki',2),/training_busy/);
  await pool.query("UPDATE training_jobs SET starts_at=starts_at-interval '13 hours',ends_at=ends_at-interval '13 hours' WHERE id=$1",[first.id]);
  const second=await training.status(account,id);
  assert.equal(second.parameters.attribute,'ki');
  assert.equal(second.ready,false);
  assert.equal(Math.round((Date.now()-second.starts_at.getTime())/3600000),1);
  assert.equal(Number((await pool.query("SELECT value FROM character_stats WHERE character_id=$1 AND stat_id='strength'",[id])).rows[0].value),100+first.parameters.reward);
  await training.finish(account,id,second.id,{cancel:true});

  await pool.query("INSERT INTO character_quest_progress(character_id,quest_id,revision_id,step_index) VALUES($1,'forest-roshi',$2,1)",[id,revision.id]);
  const spirit=new SpiritService(pool);
  await spirit.start(account,id,360);await spirit.cancel(account,id);

  // Kapsuła: strony po 60, zamknięte pola pierwszej strony.
  await assert.rejects(buy('strona-kapsuly',1,150),/premium_unavailable/);
  await pool.query('INSERT INTO character_storage(character_id,capsule_level) VALUES($1,0)',[id]);
  await buy('strona-kapsuly',1,150);
  const capsules=new CapsuleService(pool);
  let capsule=await capsules.read(account,id);
  assert.equal(capsule.slots,120);assert.equal(capsule.locked.length,30);
  await buy('reinforcement-plans',1,35);
  await pool.query("UPDATE inventory_items SET attributes='{}' WHERE character_id=$1 AND definition_id='reinforcement-plans'",[id]);
  const {rows:[plan]}=await pool.query("SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id='reinforcement-plans'",[id]);
  await assert.rejects(capsules.move(account,id,'own',{from:'bag',to:'capsule',itemId:plan.id,cell:45}),/cell_occupied/);

  // Magazyn: bez rozszerzenia z zakładek V–VI nie da się wyjąć.
  const {rows:[stored]}=await pool.query("INSERT INTO stored_items(id,account_id,cell,definition_id,quality_id,quantity) VALUES(gen_random_uuid(),$1,300,'change-scroll','common',1) RETURNING id",[account]);
  const move=capacity=>tx(c=>moveStored(c,{characterId:id,box:'warehouse',owner:account,capacity,from:'warehouse',to:'bag',itemId:stored.id,cell:null}));
  await assert.rejects(move(240),/warehouse_page_locked/);
  state=await buy('rozszerzenie-magazynu',7,45);
  assert.ok(state.offers.find(o=>o.key==='rozszerzenie-magazynu').until);
  await move(360);
  assert.ok(state.history.length>10);
  assert.deepEqual([state.history[0].name,state.history[0].price],['Rozszerzenie magazynu (7 dni)',45]);

  // Czas każdego efektu to koniec jego własnej kolejki; efekt bez zakupu i zakończony nie ma czasu.
  await pool.query("UPDATE character_shop_effects SET starts_at=now()-interval '2 days',ends_at=now()-interval '1 day' WHERE character_id=$1 AND item_id='ulepszenie-duch'",[id]);
  state=await shop.read(account,id);
  const ends=new Map((await pool.query('SELECT item_id,max(ends_at) AS until FROM character_shop_effects WHERE character_id=$1 GROUP BY item_id',[id])).rows.map(r=>[r.item_id,r.until]));
  for(const key of ['ulepszenie-trening','ulepszenie-kolejka'])assert.deepEqual(state.upgrades.find(u=>u.key===key).until,ends.get(key),key);
  assert.equal(state.upgrades.find(u=>u.key==='ulepszenie-duch').until,null);
  assert.deepEqual(state.offers.find(o=>o.key==='rozszerzenie-magazynu').until,ends.get('rozszerzenie-magazynu'));
  assert.ok(state.offers.find(o=>o.key==='wzmocnienie-gildii').until>new Date());
  assert.equal(state.offers.find(o=>o.key==='buty-odrzutowe').until,null);

  // Pięć stron kapsuły to koniec: odmowa bez pobrania Zeni.
  await pool.query('UPDATE character_storage SET capsule_pages=5 WHERE character_id=$1',[id]);
  await assert.rejects(buy('strona-kapsuly',1,150),/premium_unavailable/);
  assert.equal((await shop.read(account,id)).zeni,state.zeni);

  // [L31] Przed płatnością zakup nie czyta portfela, efektów ani historii: każde z nich raz, dla odpowiedzi.
  const statements=[],counted={connect:async()=>{const c=await pool.connect();return {query:(sql,args)=>{statements.push(sql);return c.query(sql,args);},release:()=>c.release()};}};
  await new PremiumShopService(counted).buy(account,id,'own',{operationId:randomUUID(),key:'punkty-transmisji',option:1,expectedPrice:5});
  const reads=pattern=>statements.filter(sql=>pattern.test(sql)).length;
  assert.equal(reads(/max\(ends_at\)/),1);
  assert.equal(reads(/SELECT result,created_at/),1);
  assert.equal(reads(/SELECT balance FROM wallets WHERE character_id=\$1 AND currency_id='zeni'$/),1);
 }finally{await pool.end();}
});
