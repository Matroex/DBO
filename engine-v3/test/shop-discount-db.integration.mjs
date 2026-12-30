// [M26] Kupno u handlarza liczy rabat z założonych rzeczy raz, a odpowiedź pokazuje te same ceny co pobrany opłatą rabat.
// Publikuje własne rewizje, więc w CI ma osobną bazę.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {publishRevision} from './helpers/publish-revision.mjs';
import {ShopService} from '../src/character/shop.mjs';
import {seedWorld,countingPool,draftCopy,items,account,hero} from './helpers/item-cache-world.mjs';

test('shop purchase reuses the merchant discount unless content changed meanwhile',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await seedWorld(pool);
  // Założone kimono (main:zbroja) daje rabat z definicji przedmiotu.
  const withDiscount=async pct=>{
   const {rows:[{data}]}=await pool.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[items.plain]);
   const draft=await draftCopy(pool,[['item',items.plain,{...data,base:{...data.base,merchantDiscountPct:pct}}]]);
   return ()=>publishRevision(pool,draft.parent,draft.id);
  };
  await (await withDiscount(10))();
  const loadMap=async()=>({npc:[{traderId:'cache-shop',x:0,y:0}]});
  const log=[],shop=new ShopService(countingPool(pool,log),{loadMap});
  const gold=async()=>BigInt((await shop.read(account,hero,'cache-shop')).gold);
  const priceOf=body=>body.stock.find(i=>i.definition_id===items.weapon).price;
  const characterReads=()=>log.filter(q=>q.sql.includes('AS quest_bonuses')).length;
  let operation=0;
  const buy=(service,price)=>service.buy(account,hero,'cache-shop',{itemId:items.weapon,quantity:1,price,operationId:'00000000-0000-4000-8000-'+String(7000+ ++operation).padStart(12,'0')});

  const offered=await shop.read(account,hero,'cache-shop'),price=priceOf(offered),before=await gold();
  const full=(await pool.query("SELECT t->'stock' AS stock FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id, jsonb_array_elements(d.data->'traders') t WHERE r.status='published' AND d.definition_id='shops'")).rows[0].stock.find(s=>s.itemId===items.weapon).price;
  assert.equal(price,Math.ceil(full*90/100),'rabat 10% z założonej rzeczy');
  await assert.rejects(buy(shop,full),/price_changed/);
  log.length=0;
  const bought=await buy(shop,price);
  assert.equal(characterReads(),1,'rabat liczony raz na kupno');
  assert.equal(BigInt(bought.gold),before-BigInt(price));
  assert.equal(priceOf(bought),price);
  assert.deepEqual(await shop.read(account,hero,'cache-shop'),bought,'odpowiedź kupna = świeży odczyt okna');

  // Publikacja po pobraniu opłaty, przed zbudowaniem odpowiedzi: ceny w odpowiedzi są już z nowej treści.
  const publish=await withDiscount(50);
  let pending=publish;
  const racing=new ShopService({connect:async()=>{const c=await pool.connect();return {release:()=>c.release(),query:async(sql,values)=>{
   const result=await c.query(sql,values);
   if(pending&&String(sql).startsWith('INSERT INTO character_item_operation_receipts')){const run=pending;pending=null;await run();}
   return result;
  }};}},{loadMap});
  const during=await buy(racing,price);
  assert.equal(pending,null,'publikacja nastąpiła w trakcie kupna');
  assert.equal(priceOf(during),Math.ceil(full*50/100));
 }finally{await pool.end();}
});
