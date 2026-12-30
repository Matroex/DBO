import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {AuthService} from '../src/auth/service.mjs';
import {CharacterService} from '../src/character/service.mjs';
import {changeMarket} from '../src/character/market.mjs';
import {marketView,marketHandler} from '../src/character/market-http.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';
test('market escrow, concurrent purchase, exact commission and cancellation',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const players=await Promise.all(['a','b','c'].map(k=>auth.register('market_'+k+'_'+suffix,'test-password')));
  const [seller,buyer,other]=await Promise.all(players.map((p,i)=>chars.create(p.id,{name:'Market '+i+' '+suffix,raceId:'saiyan'})));
  const {rows:[def]}=await pool.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='true' AND d.definition_id NOT LIKE 'quest-%' AND lower(d.data->>'slot') NOT IN ('quest','questitem','fabularny') AND COALESCE(d.data->'tradeable','true'::jsonb)<>'false'::jsonb AND COALESCE(d.data->'questItem','false'::jsonb)='false'::jsonb AND jsonb_array_length(d.data->'qualityIds')>0 LIMIT 1");
  assert.ok(def);
  const {rows:[item]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,$2,$3,5,0,'{\"marketTest\":true}') RETURNING id",[seller.id,def.definition_id,def.data.qualityIds[0]]);
  const list={action:'list',itemId:item.id,quantity:3,price:101,operationId:randomUUID()};
  await assert.rejects(changeMarket(pool,players[1].id,seller.id,list),/not_found/);
  await assert.rejects(changeMarket(pool,players[0].id,seller.id,{...list,expectedCommissionBps:999}),/market_commission_conflict/);
  const offer=await changeMarket(pool,players[0].id,seller.id,list);assert.equal(offer.commissionBps,1000);
  assert.equal((await changeMarket(pool,players[0].id,seller.id.toUpperCase(),{...list,itemId:list.itemId.toUpperCase(),operationId:list.operationId.toUpperCase()})).replayed,true);
  assert.equal((await pool.query('SELECT quantity FROM inventory_items WHERE id=$1',[item.id])).rows[0].quantity,'2');
  await assert.rejects(changeMarket(pool,players[0].id,seller.id,{...list,price:102}),/operation_conflict/);
  const buy={action:'buy',offerId:offer.offerId,operationId:randomUUID()};
  await assert.rejects(changeMarket(pool,players[0].id,seller.id.toUpperCase(),buy),/market_forbidden/);
  await assert.rejects(changeMarket(pool,players[1].id,buyer.id,{...buy,action:'cancel'}),/market_forbidden/);
  await assert.rejects(changeMarket(pool,players[1].id,buyer.id,buy),/Insufficient funds/);
  const view=await marketView(pool,players[0].id,seller.id);assert.equal(view.ownOffers[0].id,offer.offerId);assert.equal(view.ownOffers[0].commission_bps,1000);assert.equal(view.rules.commissionBps,1000);
  await pool.query("UPDATE wallets SET balance=200 WHERE currency_id='gold' AND character_id=ANY($1::uuid[])",[[buyer.id,other.id]]);
  const attempts=await Promise.allSettled([changeMarket(pool,players[1].id,buyer.id,buy),changeMarket(pool,players[2].id,other.id,buy)]);
  assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
  const winner=attempts[0].status==='fulfilled'?1:2,hero=winner===1?buyer:other,loser=winner===1?other:buyer;
  const result=attempts[winner-1].value;
  assert.equal(result.fee,'11');assert.equal(result.net,'90');
  assert.equal((await changeMarket(pool,players[winner].id,hero.id,buy)).replayed,true);
  const balance=async id=>(await pool.query("SELECT balance FROM wallets WHERE character_id=$1 AND currency_id='gold'",[id])).rows[0].balance;
  assert.equal(await balance(seller.id),'90');assert.equal(await balance(hero.id),'99');assert.equal(await balance(loser.id),'200');
  const received=(await pool.query('SELECT * FROM inventory_items WHERE id=$1',[result.itemId])).rows[0];
  assert.equal(received.character_id,hero.id);assert.equal(received.quantity,'3');assert.deepEqual(received.attributes,{marketTest:true});
  assert.equal((await marketView(pool,players[winner].id,hero.id)).history[0].id,offer.offerId);
  const second=await changeMarket(pool,players[0].id,seller.id,{...list,quantity:2,operationId:randomUUID()});
  const cancel={action:'cancel',offerId:second.offerId,operationId:randomUUID()};
  const returned=await changeMarket(pool,players[0].id,seller.id.toUpperCase(),{...cancel,offerId:cancel.offerId.toUpperCase()});
  assert.equal((await changeMarket(pool,players[0].id,seller.id,cancel)).replayed,true);
  assert.equal((await pool.query('SELECT quantity FROM inventory_items WHERE id=$1',[returned.itemId])).rows[0].quantity,'2');
  assert.deepEqual((await marketView(pool,players[0].id,seller.id)).ownOffers,[]);
  const handler=marketHandler({authenticate:async()=>({id:players[0].id})},pool);
  assert.equal((await handler({method:'GET',headers:{}},'/api/v1/characters/'+seller.id+'/market')).status,401);
  assert.equal((await handler({method:'GET',headers:{authorization:'Bearer '+'a'.repeat(43)}},'/api/v1/characters/'+buyer.id+'/market')).status,404);
 }finally{await pool.end();}
});

test('market limits open offers per seller to 100 inside the listing transaction',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  const auth=new AuthService(pool),chars=new CharacterService(pool),suffix=randomUUID().slice(0,8);
  const makeSeller=async key=>{const p=await auth.register('market_limit_'+key+'_'+suffix,'test-password');const hero=await chars.create(p.id,{name:'Limit '+key+' '+suffix,raceId:'saiyan'});return {account:p.id,id:hero.id};};
  const seller=await makeSeller('a'),racer=await makeSeller('b'),legacy=await makeSeller('c');
  const {rows:[def]}=await pool.query("SELECT d.definition_id,d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.data->>'stackable'='true' AND d.definition_id NOT LIKE 'quest-%' AND lower(d.data->>'slot') NOT IN ('quest','questitem','fabularny') AND COALESCE(d.data->'tradeable','true'::jsonb)<>'false'::jsonb AND COALESCE(d.data->'questItem','false'::jsonb)='false'::jsonb AND jsonb_array_length(d.data->'qualityIds')>0 LIMIT 1");
  assert.ok(def);
  const quality=def.data.qualityIds[0];
  const seed=async(sellerId,n)=>(await pool.query("INSERT INTO market_offers(seller_id,definition_id,quality_id,upgrade_level,quantity,attributes,price,commission_bps) SELECT $1,$2,$3,0,1,'{}'::jsonb,10,1000 FROM generate_series(1,$4) RETURNING id",[sellerId,def.definition_id,quality,n])).rows.map(r=>r.id);
  const addItem=sellerId=>(async()=>{const {rows:[item]}=await pool.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot,attributes) VALUES($1,$2,$3,5,0,'{}') RETURNING id",[sellerId,def.definition_id,quality]);return item.id;})();
  const list=(itemId,operationId=randomUUID())=>({action:'list',itemId,quantity:1,price:50,operationId});
  const countOpen=async sellerId=>(await pool.query("SELECT count(*)::int AS n FROM market_offers WHERE seller_id=$1 AND status='open'",[sellerId])).rows[0].n;

  // 100. oferta przechodzi, 101. odrzucona bez zabrania przedmiotu; po wycofaniu jednej znów można wystawić.
  await seed(seller.id,99);
  const item=await addItem(seller.id),firstRequest=list(item);
  const first=await changeMarket(pool,seller.account,seller.id,firstRequest);
  assert.equal(await countOpen(seller.id),100);
  assert.equal((await pool.query('SELECT quantity FROM inventory_items WHERE id=$1',[item])).rows[0].quantity,'4');
  assert.equal((await changeMarket(pool,seller.account,seller.id,firstRequest)).replayed,true);
  assert.equal(await countOpen(seller.id),100);
  await assert.rejects(changeMarket(pool,seller.account,seller.id,list(item)),/market_listing_limit/);
  assert.equal(await countOpen(seller.id),100);
  assert.equal((await pool.query('SELECT quantity FROM inventory_items WHERE id=$1',[item])).rows[0].quantity,'4');
  const handler=marketHandler({authenticate:async()=>({id:seller.account})},pool);
  const body=Buffer.from(JSON.stringify({...list(item),expectedCommissionBps:1000}));
  const req={method:'POST',headers:{authorization:'Bearer '+'a'.repeat(43),'content-type':'application/json'},async *[Symbol.asyncIterator](){yield body;}};
  const response=await handler(req,'/api/v1/characters/'+seller.id+'/market');
  assert.deepEqual({status:response.status,error:response.body.error},{status:409,error:'market_listing_limit'});
  const cancelled=await changeMarket(pool,seller.account,seller.id,{action:'cancel',offerId:first.offerId,operationId:randomUUID()});
  assert.equal(cancelled.status,'cancelled');
  assert.equal(await countOpen(seller.id),99);
  await changeMarket(pool,seller.account,seller.id,list(item));
  assert.equal(await countOpen(seller.id),100);
  await assert.rejects(changeMarket(pool,seller.account,seller.id,list(item)),/market_listing_limit/);

  // Dwa równoległe wystawienia od 99 ofert: tylko jedno tworzy ofertę.
  await seed(racer.id,99);
  const [racerItemA,racerItemB]=await Promise.all([addItem(racer.id),addItem(racer.id)]);
  const raced=await Promise.allSettled([changeMarket(pool,racer.account,racer.id,list(racerItemA)),changeMarket(pool,racer.account,racer.id,list(racerItemB))]);
  assert.deepEqual(raced.map(r=>r.status).sort(),['fulfilled','rejected']);
  assert.match(raced.find(r=>r.status==='rejected').reason.message,/^market_listing_limit$/);
  assert.equal(await countOpen(racer.id),100);

  // Istniejące oferty ponad limit zostają i da się je wycofać; nowej nie można dodać, dopóki otwartych jest 100 lub więcej.
  const oldOffers=await seed(legacy.id,105),legacyItem=await addItem(legacy.id);
  await assert.rejects(changeMarket(pool,legacy.account,legacy.id,list(legacyItem)),/market_listing_limit/);
  assert.equal(await countOpen(legacy.id),105);
  await changeMarket(pool,legacy.account,legacy.id,{action:'cancel',offerId:oldOffers[0],operationId:randomUUID()});
  assert.equal(await countOpen(legacy.id),104);
  await assert.rejects(changeMarket(pool,legacy.account,legacy.id,list(legacyItem)),/market_listing_limit/);

  // Limit obejmuje też oferty kart.
  const {rows:[live]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[next]}=await pool.query('INSERT INTO content_revisions(schema_version,parent_revision_id) SELECT schema_version,id FROM content_revisions WHERE id=$1 RETURNING id',[live.id]);
  await pool.query('INSERT INTO content_definitions(revision_id,kind,definition_id,data) SELECT $2,kind,definition_id,data FROM content_definitions WHERE revision_id=$1',[live.id,next.id]);
  const cards=[{id:'m28-card',name:'M28',kind:'warrior',color:'yellow',cost:1,power:1000,rarity:'common',text:''}];
  await pool.query("UPDATE content_definitions SET data=data||$2::jsonb WHERE revision_id=$1 AND definition_id='card_rules'",[next.id,JSON.stringify({enabled:true,cards})]);
  await publishRevision(pool,live.id,next.id);
  await pool.query('INSERT INTO character_cards(character_id,card_id,normal) VALUES($1,$2,2)',[seller.id,'m28-card']);
  await assert.rejects(changeMarket(pool,seller.account,seller.id,{action:'listCard',operationId:randomUUID(),cardId:'m28-card',holo:false,quantity:1,price:100}),/market_listing_limit/);
  assert.equal((await pool.query("SELECT normal FROM character_cards WHERE character_id=$1 AND card_id='m28-card'",[seller.id])).rows[0].normal,2);
 }finally{await pool.end();}
});
