import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {grantReward} from '../src/content/quest-service.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {marketView} from '../src/character/market-http.mjs';
import {ShopService} from '../src/character/shop.mjs';
import {moveStored} from '../src/character/storage.mjs';
import {destroyBagItem,restackBag,grantItem,defaultBagCapacity} from '../src/inventory/repository.mjs';
import {consumeMaterials,listBagUpgrades,upgradeBagItem} from '../src/inventory/upgrade.mjs';
import {finishCraft} from '../src/inventory/craft.mjs';
import {kiMerge,settleKiItems} from '../src/inventory/ki-energy.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';

test('quest item rewards stay bound to the character',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const tx=async fn=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await fn(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 const rows=async(id,definitionId)=>(await pool.query('SELECT id,quantity,quality_id,upgrade_level,attributes,bag_slot FROM inventory_items WHERE character_id=$1 AND definition_id=$2 ORDER BY bag_slot,id',[id,definitionId])).rows;
 const bound=list=>list.filter(r=>r.attributes.dragonBound);
 try{
  const account=await new AuthService(pool).register('bound_'+randomUUID().slice(0,8),'test-password');
  const {id}=await new CharacterService(pool).create(account.id,{name:'Bound '+randomUUID().slice(0,8),raceId:'saiyan'});
  const {rows:[{id:revisionId}]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  await pool.query('DELETE FROM inventory_items WHERE character_id=$1',[id]);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',1000000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000000",[id]);
  const grant=(c,definitionId,quantity,isBound)=>grantItem(c,{characterId:id,revisionId,definitionId,qualityId:'common',quantity,capacity:defaultBagCapacity,bound:isBound});
  const quest=(item,amount)=>tx(c=>grantReward(c,{character_id:id,revision_id:revisionId},{type:'item',item,amount}));

  // Zwykła i przypisana sztuka: osobne stosy, także po porządkowaniu.
  await tx(c=>grant(c,'dragon-ball-dust',5,false));
  await quest('dragon-ball-dust',3);await quest('dragon-ball-dust',2);
  await tx(c=>restackBag(c,id));
  const dust=await rows(id,'dragon-ball-dust');
  assert.deepEqual(dust.map(r=>[!!r.attributes.dragonBound,r.quantity]).sort(),[[false,'5'],[true,'5']]);
  assert.notEqual(dust[0].bag_slot,dust[1].bag_slot);

  // Targ: nie wystawisz i nie widać na liście do wystawienia.
  const mine=bound(dust)[0];
  await assert.rejects(changeMarket(pool,account.id,id,{action:'list',itemId:mine.id,quantity:1,price:100,operationId:randomUUID()}),/market_invalid_item/);
  assert.ok(!(await marketView(pool,account.id,id)).items.some(i=>i.id===mine.id));

  // Handlarz.
  const shop=new ShopService(pool,{loadMap:async()=>null});
  const rules={traders:[],sale:{'dragon-ball-dust':{sellable:true,price:1}}},trader={id:'t',name:'T',greeting:'',stock:[]};
  shop.locked=(a,hero,npc,fn)=>tx(c=>fn(c,{rules,trader}));
  await assert.rejects(shop.sell(account.id,id,trader.id,{itemIds:[mine.id],total:'1',operationId:randomUUID()}),/item_not_sellable/);
  await shop.sell(account.id,id,trader.id,{itemIds:[dust.find(r=>!r.attributes.dragonBound).id],total:'5',operationId:randomUUID()});
  await tx(c=>grant(c,'dragon-ball-dust',5,false));

  // Magazyn konta zablokowany, kapsuła CC przyjmuje i oddaje z przypisaniem.
  const move=(to,itemId,from='bag')=>tx(c=>moveStored(c,{characterId:id,box:to==='bag'?from:to,owner:to==='warehouse'?account.id:id,capacity:30,from,to,itemId,cell:null}));
  await assert.rejects(move('warehouse',mine.id),/item_bound/);
  await move('capsule',mine.id);
  const {rows:[stored]}=await pool.query('SELECT id,attributes FROM stored_items WHERE character_id=$1',[id]);
  assert.equal(stored.attributes.dragonBound,true);
  await move('bag',stored.id,'capsule');
  assert.equal(bound(await rows(id,'dragon-ball-dust'))[0].quantity,'5');

  // Wytwarzanie: najpierw schodzą zwykłe, dopiero potem przypisane (i wtedy wynik jest przypisany).
  assert.equal(await tx(c=>consumeMaterials(c,id,null,[{id:'dragon-ball-dust',count:4}])),false);
  assert.equal(await tx(c=>consumeMaterials(c,id,null,[{id:'dragon-ball-dust',count:2}])),true);
  assert.deepEqual((await rows(id,'dragon-ball-dust')).map(r=>[!!r.attributes.dragonBound,r.quantity]),[[true,'4']]);
  const operationId=randomUUID();
  await pool.query("INSERT INTO craft_attempts(character_id,operation_id,revision_id,recipe_id,status,result) VALUES($1,$2,$3,'test','pending',$4::jsonb)",[id,operationId,revisionId,JSON.stringify({success:true,definitionId:'starter-white-belt',bound:true})]);
  await finishCraft(pool,{accountId:account.id,characterId:id,operationId,action:'claim'});
  assert.equal(bound(await rows(id,'starter-white-belt')).length,1);

  // Zniszczyć można.
  const [left]=await rows(id,'dragon-ball-dust');
  await tx(c=>destroyBagItem(c,{characterId:id,itemId:left.id}));
  assert.equal((await rows(id,'dragon-ball-dust'))[0].quantity,'3');

  // Ulepszanie zachowuje przypisanie.
  await quest('starter-red-staff',1);
  await pool.query("INSERT INTO character_skills(character_id,skill_id,level) VALUES($1,'kowalstwo',1) ON CONFLICT DO NOTHING",[id]);
  const [staff]=await rows(id,'starter-red-staff');
  const entry=(await listBagUpgrades(pool,{accountId:account.id,characterId:id})).items.find(i=>i.id===staff.id);
  for(const m of entry.quote.materials)await tx(c=>grant(c,m.id,m.count,false));
  const upgraded=await upgradeBagItem(pool,{accountId:account.id,characterId:id,itemId:staff.id,operationId:randomUUID(),bonuses:{smithRank:1,smithChanceBonus:130}});
  assert.ok(upgraded.success);
  assert.equal((await rows(id,upgraded.definitionId))[0].attributes.dragonBound,true);

  // Skrzynia z nagrody: zawartość też jest przypisana.
  await quest('skrzynia-lesnego-wojownika',1);
  const [chest]=await rows(id,'skrzynia-lesnego-wojownika');
  const opened=await tx(c=>openUsableItem(c,{characterId:id,itemId:chest.id,operationId:randomUUID()}));
  for(const {definitionId} of opened.rewards)assert.ok(bound(await rows(id,definitionId)).length,definitionId);

  // Energia KI z nagrody zachowuje wylosowane bonusy, a połączona z niej też jest przypisana.
  await quest('energia-ki-ataku',1);
  const [{quality_id:qualityId}]=await rows(id,'energia-ki-ataku');
  await tx(c=>grantItem(c,{characterId:id,revisionId,definitionId:'energia-ki-ataku',qualityId,capacity:defaultBagCapacity}));
  await tx(c=>settleKiItems(c,id));
  const ki=await rows(id,'energia-ki-ataku');
  assert.ok(ki.every(r=>r.attributes.bonuses));assert.equal(bound(ki).length,1);
  await tx(c=>kiMerge(c,{characterId:id,itemId:ki[0].id,otherId:ki[1].id},()=>0));
  assert.equal(bound(await rows(id,'energia-ki-ataku')).length,1);
 }finally{await pool.end();}
});
