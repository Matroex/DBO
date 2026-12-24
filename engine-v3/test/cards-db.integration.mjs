import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {AuthService} from '../src/auth/service.mjs';
import {openUsableItem} from '../src/inventory/usable-items.mjs';
import {cardsView,changeCards} from '../src/character/cards.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {marketView} from '../src/character/market-http.mjs';
import {calculateWorldKill,createKillBatch} from '../src/battle/world-rewards.mjs';
import {loadCardRules,validateCardRules,rarities} from '../src/content/card-rules.mjs';
import {knowledgeHandler} from '../src/content/knowledge-http.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';

const cards=rarities.map(rarity=>({id:'test-'+rarity.replace('_','-'),name:'Test '+rarity,kind:'warrior',color:'red',cost:1,power:1000,rarity,text:''}));
const common='test-common';
// Kopia opublikowanej treści z nadpisanymi zasadami kart.
async function publishCards(pool,patch){
 const {rows:[old]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
 const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[old.id]);
 await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[old.id,next.id]);
 await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify(patch)]);
 await publishRevision(pool,old.id,next.id);
}

test('cards stay off until enabled; album keeps the last copy; dust, holo and market never charge twice',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const shipped=validateCardRules(await loadCardRules(pool,rev.id));
  assert.equal(shipped.enabled,false);assert.deepEqual(shipped.cards,[]);

  const hero=async()=>{
   const account=await new AuthService(pool).register('cards_'+randomUUID().slice(0,8),'test-password');
   const {rows:[row]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'saiyan',0,1,0,$3) RETURNING id",[account.id,'Cards '+randomUUID().slice(0,8),rev.id]);
   return {account:account.id,id:row.id};
  };
  const seller=await hero(),buyer=await hero();
  const give=async(definitionId,quantity,slot)=>(await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',$3,$4) RETURNING id",[seller.id,definitionId,quantity,slot])).rows[0].id;
  const open=(itemId,quantity)=>tx(c=>openUsableItem(c,{characterId:seller.id,itemId,operationId:randomUUID(),quantity}));
  const view=who=>tx(c=>cardsView(c,who.account,who.id));
  const card=async who=>(await view(who)).cards.find(x=>x.id===common);
  const change=(input,operationId=randomUUID())=>tx(c=>changeCards(c,seller.account,seller.id,{operationId,cardId:common,...input}));
  const dust=async()=>(await view(seller)).dust;

  const knowledge=async()=>(await knowledgeHandler({authenticate:async()=>({id:1})},pool)({method:'GET',url:'/api/v1/knowledge?kind=item&q=Booster',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/knowledge')).body.entries.map(e=>e.id);
  assert.deepEqual(await knowledge(),[]);

  // Wyłączony system: przedmiot się nie zużywa, album i akcje są niedostępne.
  const pack=await give('booster-dbo',2,0);
  await assert.rejects(open(pack),/item_not_usable/);
  assert.deepEqual(await view(seller),{enabled:false});
  await assert.rejects(change({action:'holo'}),/cards_disabled/);

  await publishCards(pool,{enabled:true,cards});

  assert.ok((await knowledge()).includes('booster-dbo'));

  const opened=await open(pack,2);
  assert.equal(opened.cards.length,20);
  const total=(await view(seller)).cards.reduce((n,x)=>n+x.normal+x.holo,0);
  assert.equal(total,20);

  // Ukryty drop z moba po włączeniu: los poniżej 0,1%.
  const {rows:[enemy]}=await pool.query("SELECT definition_id FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id AND r.status='published' WHERE kind='enemy' AND data->>'mode'='mob' ORDER BY definition_id LIMIT 1");
  const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const kill=random=>tx(c=>calculateWorldKill(c,{character_id:seller.id,revision_id:live.id,state:{}},{enemy:{id:enemy.definition_id},at:Date.now(),playerLevel:1,batch:createKillBatch(),pendingLoot:[]},random));
  assert.ok((await kill(()=>0)).items.some(i=>i.definitionId==='karta-dbo'));
  assert.ok(!(await kill(()=>0.99)).items.some(i=>i.definitionId==='karta-dbo'));

  // Ostatnia sztuka zostaje; dwa równoległe niszczenia jednego nadmiaru dają Pył raz.
  await pool.query('DELETE FROM character_cards WHERE character_id=$1',[seller.id]);
  await pool.query('INSERT INTO character_cards(character_id,card_id,normal) VALUES($1,$2,2)',[seller.id,common]);
  await assert.rejects(change({action:'destroy',holo:false,quantity:2}),/card_unavailable/);
  const destroyed=await Promise.allSettled([change({action:'destroy',holo:false,quantity:1}),change({action:'destroy',holo:false,quantity:1})]);
  assert.deepEqual(destroyed.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.equal(await dust(),'5');assert.equal((await card(seller)).normal,1);

  // To samo żądanie dwa razy: jedna operacja.
  await pool.query('UPDATE character_cards SET normal=3 WHERE character_id=$1',[seller.id]);
  const operation=randomUUID(),input={action:'destroy',holo:false,quantity:1};
  await change(input,operation);assert.equal((await change(input,operation)).replayed,true);
  assert.equal(await dust(),'10');assert.equal((await card(seller)).normal,2);

  // Holo: 10× wartość; przy Pyle na jedno ulepszenie dwa równoległe kliknięcia pobierają raz.
  await assert.rejects(change({action:'holo'}),/Insufficient funds/);
  assert.equal((await card(seller)).holo,0);
  await pool.query("UPDATE wallets SET balance=50 WHERE character_id=$1 AND currency_id='card_dust'",[seller.id]);
  const upgraded=await Promise.allSettled([change({action:'holo'}),change({action:'holo'})]);
  assert.deepEqual(upgraded.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.equal(await dust(),'0');
  assert.deepEqual([(await card(seller)).normal,(await card(seller)).holo],[1,1]);

  // Targ: wystawić można tylko nadmiar; karta idzie z albumu do albumu.
  const list=(holo,quantity=1,operationId=randomUUID())=>changeMarket(pool,seller.account,seller.id,{action:'listCard',operationId,cardId:common,holo,quantity,price:100});
  await assert.rejects(list(false,2),/card_unavailable/);
  const listed=await Promise.allSettled([list(true),list(false)]);
  assert.deepEqual(listed.map(r=>r.status).sort(),['fulfilled','rejected']);
  const offer=listed.find(r=>r.status==='fulfilled').value.offerId;
  const shown=(await marketView(pool,buyer.account,buyer.id)).offers.find(o=>o.id===offer);
  assert.match(shown.name,/^Test common/);
  await pool.query("INSERT INTO wallets(character_id,currency_id,balance) VALUES($1,'gold',1000) ON CONFLICT(character_id,currency_id) DO UPDATE SET balance=1000",[buyer.id]);
  const buy=operationId=>changeMarket(pool,buyer.account,buyer.id,{action:'buy',operationId,offerId:offer});
  const bought=await Promise.allSettled([buy(randomUUID()),buy(randomUUID())]);
  assert.deepEqual(bought.map(r=>r.status).sort(),['fulfilled','rejected']);
  const got=await card(buyer),left=await card(seller);
  assert.equal(got.normal+got.holo,1);assert.equal(left.normal+left.holo,1);
  assert.equal((await pool.query("SELECT balance::text AS b FROM wallets WHERE character_id=$1 AND currency_id='gold'",[buyer.id])).rows[0].b,'900');
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM inventory_items WHERE character_id=$1',[buyer.id])).rows[0].n,0);

  // Karty z przypisanego Boostera zostają przypisane: nie na targ, także po ulepszeniu do Holo.
  await pool.query('DELETE FROM character_cards WHERE character_id=$1',[seller.id]);
  const boundPack=await give('booster-dbo',1,1);
  await pool.query(`UPDATE inventory_items SET attributes='{"dragonBound":true}' WHERE id=$1`,[boundPack]);
  await open(boundPack);
  const mine=(await view(seller)).cards.filter(x=>x.normal);
  assert.equal(mine.reduce((n,x)=>n+x.boundNormal,0),10);
  await pool.query('DELETE FROM character_cards WHERE character_id=$1',[seller.id]);
  await pool.query('INSERT INTO character_cards(character_id,card_id,normal,bound_normal) VALUES($1,$2,2,2)',[seller.id,common]);
  await assert.rejects(list(false),/card_unavailable/);
  await pool.query("UPDATE wallets SET balance=50 WHERE character_id=$1 AND currency_id='card_dust'",[seller.id]);
  await change({action:'holo'});
  assert.deepEqual([(await card(seller)).boundNormal,(await card(seller)).boundHolo],[1,1]);
  await assert.rejects(list(true),/card_unavailable/);
  await assert.rejects(list(false),/card_unavailable/);
  await change({action:'destroy',holo:true,quantity:1});
  assert.equal((await card(seller)).boundHolo,0);
  await pool.query('UPDATE character_cards SET normal=2,bound_normal=0 WHERE character_id=$1 AND card_id=$2',[seller.id,common]);

  // Karta usunięta z listy: oferty nie da się kupić, wycofać można.
  const gone=(await list(false)).offerId;
  await publishCards(pool,{cards:cards.map(x=>x.id===common?{...x,id:'test-common-new'}:x)});
  assert.ok(!(await marketView(pool,buyer.account,buyer.id)).offers.some(o=>o.id===gone));
  assert.equal((await marketView(pool,seller.account,seller.id)).ownOffers.find(o=>o.id===gone).name,'Karta usunięta z listy');
  await assert.rejects(changeMarket(pool,buyer.account,buyer.id,{action:'buy',operationId:randomUUID(),offerId:gone}),/card_unavailable/);
  assert.equal((await changeMarket(pool,seller.account,seller.id,{action:'cancel',operationId:randomUUID(),offerId:gone})).status,'cancelled');
  await publishCards(pool,{cards});

  // Po wyłączeniu oferty z kartami znikają z targu i nie da się ich kupić, a wystawca może je wycofać.
  await pool.query('UPDATE character_cards SET normal=normal+1 WHERE character_id=$1',[seller.id]);
  const second=(await list(false)).offerId;
  await publishCards(pool,{enabled:false});
  // Walka przypięta do rewizji z włączonym systemem też przestaje dawać karty.
  assert.ok(!(await kill(()=>0)).items.some(i=>i.definitionId==='karta-dbo'));
  assert.ok(!(await marketView(pool,buyer.account,buyer.id)).offers.some(o=>o.id===second));
  await assert.rejects(changeMarket(pool,buyer.account,buyer.id,{action:'buy',operationId:randomUUID(),offerId:second}),/cards_disabled/);
  await assert.rejects(list(false),/cards_disabled/);
  assert.equal((await changeMarket(pool,seller.account,seller.id,{action:'cancel',operationId:randomUUID(),offerId:second})).status,'cancelled');
 }finally{await pool.end();}
});
