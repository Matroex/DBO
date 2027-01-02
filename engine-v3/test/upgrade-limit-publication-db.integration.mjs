import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {claimMailAttachment,grantOrMail} from '../src/character/mail.mjs';
import {grantGmItem} from '../src/character/gm-items.mjs';
import {sendGmMail,broadcastGmMail} from '../src/character/gm-mail.mjs';
import {editGmInventory} from '../src/character/gm-inventory.mjs';
import {grantItem,defaultBagCapacity} from '../src/inventory/repository.mjs';
import {listBagUpgrades,upgradeBagItem} from '../src/inventory/upgrade.mjs';
import {grantReward} from '../src/content/quest-service.mjs';
import {applyQuestUpgrade,listQuestUpgradeItems} from '../src/content/quest-upgrade.mjs';
import {loadPlayerSnapshot} from '../src/battle/player-snapshot.mjs';
import {isEndlessEquipment} from '../dist/domain/item-scaling.js';
import {ContentStudioRepository} from '../src/content/studio-repository.mjs';
import {studioPublisher,patchDefinition} from './helpers/publish-during-activity.mjs';

// Publikacja z niższym limitem ulepszeń trwale obniża przedmioty graczy do nowego limitu.
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
test.after(()=>pool.end());
const rows=async(sql,args)=>(await pool.query(sql,args)).rows;
const publishedRevision=async()=>(await rows("SELECT id FROM content_revisions WHERE status='published'"))[0].id;

let publisher;
async function publishLimit(maxUpgrade){
 publisher??=studioPublisher(pool,(await new AuthService(pool).register('pub_'+randomUUID().slice(0,8),'test-password')).id);
 return (await publisher)(patchDefinition('combat_rules','item_scaling',{maxUpgrade}));
}
async function hero(){
 const account=await new AuthService(pool).register('ul_'+randomUUID().slice(0,8),'test-password');
 const {id}=await new CharacterService(pool).create(account.id,{name:'Ul '+randomUUID().slice(0,8),raceId:'saiyan'});
 await pool.query('UPDATE characters SET level=50 WHERE id=$1',[id]);
 return {account:account.id,id};
}
async function gm(){
 const account=await new AuthService(pool).register('gm_'+randomUUID().slice(0,8),'test-password');
 await pool.query("INSERT INTO account_roles(account_id,role) VALUES($1,'gm')",[account.id]);
 return account.id;
}
// Broń z limitem i broń PvP (bez limitu).
async function weapons(){
 const found=await rows("SELECT definition_id AS id,data FROM content_definitions WHERE revision_id=$1 AND kind='item' AND data->>'slot'='bron' AND data->>'stackable'='false' AND data->'qualityIds' ? 'common' AND data->>'requiredRace' IS NULL AND data->'requiredRaces' IS NULL ORDER BY definition_id",[await publishedRevision()]);
 return {limited:found.find(x=>x.data.category!=='pvp'&&!isEndlessEquipment(x.id)).id,endless:found.find(x=>x.data.category==='pvp').id};
}
const put=async(h,definitionId,level,{slot=null,bag=null}={})=>(await rows("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,upgrade_level,equipment_slot,bag_slot) VALUES($1,$2,'common',1,$3,$4,$5) RETURNING id",[h.id,definitionId,level,slot,bag]))[0].id;
const level=async id=>(await rows('SELECT upgrade_level FROM inventory_items WHERE id=$1',[id]))[0].upgrade_level;
const mail=async(h,attachment)=>(await rows("INSERT INTO character_mail(recipient_id,sender_label,subject,body,attachment) VALUES($1,'GM','Paczka','',$2::jsonb) RETURNING id",[h.id,JSON.stringify(attachment)]))[0].id;
const attachment=async id=>(await rows('SELECT attachment FROM character_mail WHERE id=$1',[id]))[0].attachment;
const offer=async(h,definitionId,upgradeLevel,status='open')=>(await rows("INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price,status,settled_at) VALUES($1,$2,'common',$3,1,'{}',1,$4,CASE WHEN $4='open' THEN NULL ELSE now() END) RETURNING id",[h.id,definitionId,upgradeLevel,status]))[0].id;
const offerLevel=async id=>(await rows('SELECT upgrade_level FROM market_offers WHERE id=$1',[id]))[0].upgrade_level;

test('publishing a lower limit lowers items everywhere they are held',async()=>{
 await publishLimit(10);
 const h=await hero(),buyer=await hero(),{limited,endless}=await weapons();
 await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',1000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000",[buyer.id]);
 const worn=await put(h,limited,8,{slot:'main:bron'}),bag=await put(h,limited,10,{bag:0}),low=await put(h,limited,3,{bag:1});
 const pvp=await put(h,endless,8,{bag:2}),rod=await put(h,'wedka',8,{bag:3});
 const stored=randomUUID();
 await pool.query("INSERT INTO stored_items(id,character_id,definition_id,quality_id,upgrade_level,cell) VALUES($1,$2,$3,'common',9,0)",[stored,h.id,limited]);
 const open=await offer(h,limited,7),cancelled=await offer(h,limited,7,'cancelled');
 const parcel=await mail(h,{definitionId:limited,qualityId:'common',quantity:1,upgradeLevel:9});
 const reward=await mail(h,{definitionId:limited,qualityId:'common',quantity:1,enhancement:9});
 const claimed=await mail(h,{definitionId:limited,qualityId:'common',quantity:1,upgradeLevel:9});
 await pool.query('UPDATE character_mail SET claimed_at=now() WHERE id=$1',[claimed]);

 await publishLimit(5);

 assert.deepEqual([await level(worn),await level(bag),await level(low),await level(pvp),await level(rod)],[5,5,3,8,8]);
 assert.equal((await rows('SELECT upgrade_level FROM stored_items WHERE id=$1',[stored]))[0].upgrade_level,5);
 assert.deepEqual([await offerLevel(open),await offerLevel(cancelled)],[5,7]);
 assert.equal((await attachment(parcel)).upgradeLevel,5);
 assert.equal((await attachment(reward)).enhancement,5);
 assert.equal((await attachment(claimed)).upgradeLevel,9);
 await loadPlayerSnapshot(pool,h.id,await publishedRevision());
 const bought=await changeMarket(pool,buyer.account,buyer.id,{action:'buy',offerId:open,operationId:randomUUID()});
 assert.equal(await level(bought.itemId),5);

 // Podniesienie limitu nie przywraca dawnych poziomów.
 await publishLimit(10);
 assert.deepEqual([await level(worn),await level(bag),await offerLevel(bought.offerId)],[5,5,5]);
});

test('paths with their own ceiling stay within the published limit',async()=>{
 await publishLimit(5);
 const h=await hero(),actor=await gm(),{limited,endless}=await weapons(),revisionId=await publishedRevision();
 const tx=async run=>{
  const c=await pool.connect();
  try{await c.query('BEGIN');const result=await run(c);await c.query('COMMIT');return result;}
  catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 };
 const give=(definitionId,upgradeLevel)=>tx(c=>grantItem(c,{characterId:h.id,revisionId,definitionId,qualityId:'common',capacity:defaultBagCapacity,upgradeLevel}));
 const [granted]=await give(limited,8),[free]=await give(endless,8);
 assert.deepEqual([await level(granted.id),await level(free.id)],[5,8]);

 const [rewarded]=await tx(c=>grantOrMail(c,{characterId:h.id,revisionId,definitionId:limited,qualityId:'common',quantity:1,enhancement:8,senderLabel:'Zadania'}));
 assert.equal(await level(rewarded.id),5);
 await tx(c=>grantReward(c,{character_id:h.id,revision_id:revisionId},{type:'item',item:limited,amount:1,enhancement:8}));
 assert.equal((await rows('SELECT max(upgrade_level)::int AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[h.id,limited]))[0].n,5);
 const claim=await claimMailAttachment(pool,h.account,h.id,await mail(h,{definitionId:limited,qualityId:'common',quantity:1,enhancement:8}));
 assert.equal(await level(claim.items[0].id),5);

 const item={definitionId:limited,qualityId:'common',quantity:1,upgradeLevel:6};
 await assert.rejects(grantGmItem(pool,actor,{...item,recipientId:h.id,operationId:randomUUID()}),/invalid_item/);
 await assert.rejects(sendGmMail(pool,actor,{recipientId:h.id,subject:'x',body:'',attachment:item,operationId:randomUUID()}),/mail_invalid_attachment/);
 await assert.rejects(broadcastGmMail(pool,actor,{subject:'x',body:'',attachment:item,operationId:randomUUID()}),/mail_invalid_attachment/);
 await assert.rejects(editGmInventory(pool,actor,{characterId:h.id,itemId:granted.id,qualityId:'common',expectedQualityId:'common',expectedUpgradeLevel:5,upgradeLevel:6,operationId:randomUUID()}),/invalid_item/);

 const low=(await give(limited,3))[0].id;
 const step={requirement:'upgrade',count:1,target:limited,upgradePolicy:{mode:'absolute',value:9}};
 const offered=await tx(c=>listQuestUpgradeItems(c,{characterId:h.id,revisionId,step}));
 assert.deepEqual(offered.filter(o=>o.id===low||o.id===granted.id).map(o=>o.to),[5]);
 assert.equal((await tx(c=>applyQuestUpgrade(c,{characterId:h.id,revisionId,step,itemId:low}))).to,5);

 const below=(await give(limited,4))[0].id;
 const smith=(await listBagUpgrades(pool,{accountId:h.account,characterId:h.id})).items.map(i=>i.id);
 assert.ok(smith.includes(below),'kowal pokazuje przedmiot pod limitem');
 assert.ok(!smith.includes(granted.id),'kowal nie ulepsza ponad limit');
 await assert.rejects(upgradeBagItem(pool,{accountId:h.account,characterId:h.id,itemId:granted.id,operationId:randomUUID(),bonuses:{smithRank:1}}),/Upgrade unavailable/);
});

// Transakcja gracza trzyma wiersz przedmiotu albo dopiero co odczytała stary limit: publikacja czeka na nią.
test('publication is refused while a player transaction holds an affected item',async()=>{
 await publishLimit(10);
 const h=await hero(),{limited}=await weapons(),id=await put(h,limited,8,{bag:0});
 const c=await pool.connect();
 try{
  await c.query('BEGIN');
  await c.query('SELECT id FROM inventory_items WHERE id=$1 FOR UPDATE',[id]);
  // Bez blokady publikacja czekałaby na wiersz bez końca: po chwili puszczamy go sami.
  const release=setTimeout(()=>c.query('ROLLBACK'),5000);
  await assert.rejects(publishLimit(5),/content_runtime_busy/);
  clearTimeout(release);
 }finally{await c.query('ROLLBACK');c.release();}
 assert.equal(await level(id),8);
 await publishLimit(5);
 assert.equal(await level(id),5);
});

// Nagroda przyznana w trakcie publikacji nie wnosi poziomu sprzed obniżki.
test('a grant that started during the publication gets the new limit',async()=>{
 await publishLimit(10);
 const h=await hero(),{limited}=await weapons(),revisionId=await publishedRevision();
 const repository=new ContentStudioRepository(pool),draft=(await repository.createDraft(revisionId)).id;
 await patchDefinition('combat_rules','item_scaling',{maxUpgrade:5})(pool,draft);
 const publication=await pool.connect(),c=await pool.connect();
 try{
  // Stan publikacji tuż przed zatwierdzeniem: tabela zajęta, nowy limit jeszcze niewidoczny.
  await publication.query('BEGIN');
  await publication.query('LOCK TABLE inventory_items IN EXCLUSIVE MODE');
  await publication.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[revisionId]);
  await publication.query("UPDATE content_revisions SET status='published' WHERE id=$1",[draft]);
  await c.query('BEGIN');
  const grant=grantItem(c,{characterId:h.id,revisionId,definitionId:limited,qualityId:'common',capacity:defaultBagCapacity,upgradeLevel:8});
  await new Promise(done=>setTimeout(done,300));
  await publication.query('COMMIT');
  const [item]=await grant;
  await c.query('COMMIT');
  assert.equal(await level(item.id),5);
 }finally{c.release();publication.release();}
});
