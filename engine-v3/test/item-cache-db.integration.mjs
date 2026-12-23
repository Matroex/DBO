// [H4] Katalog przedmiotów z pamięci: drugi odczyt nie czyta katalogu, publikację i zmianę plecaka widać od razu.
// Publikuje własne rewizje, więc w CI ma osobną bazę.
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {resetContentCache} from '../src/content/content-cache.mjs';
import {publishRevision} from './helpers/publish-revision.mjs';
import {seedWorld,places,countingPool,contentQueries,catalogReads,draftCopy,items,hero} from './helpers/item-cache-world.mjs';

test('item catalog is read once per published revision',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 try{
  await seedWorld(pool);
  const log=[],run=places(countingPool(pool,log));
  const measure=async name=>{log.length=0;const body=await run[name]();return {body,content:contentQueries(log),catalog:catalogReads(log)};};

  for(const name of Object.keys(run)){
   resetContentCache();
   const first=await measure(name),second=await measure(name);
   assert.ok(first.catalog.length>0,name+': pierwszy odczyt ładuje katalog');
   assert.deepEqual(second.catalog,[],name+': drugi odczyt nie czyta katalogu');
   assert.deepEqual(second.body,first.body,name+': odpowiedź z pamięci jest taka sama');
  }

  // Bez Skrzyni Postaci pobranie ekwipunku pyta o treść gry raz: o id rewizji.
  await pool.query("DELETE FROM inventory_items WHERE character_id=$1 AND definition_id='skrzynia-postaci'",[hero]);
  await run.inventory();
  const {content}=await measure('inventory');
  // Porządkowanie stosów (loadBagRows, [M25]) czyta przy tym definicje z bazy; to osobne zadanie.
  assert.deepEqual(content.map(q=>q.sql).filter(sql=>!sql.includes('LEFT JOIN LATERAL')),["SELECT id FROM content_revisions WHERE status='published'"]);

  // Zmiana w plecaku jest widoczna w następnym pobraniu.
  const dust=async()=>(await run.inventory()).items.find(i=>i.definition_id==='dragon-ball-dust').quantity;
  assert.equal(String(await dust()),'500');
  await pool.query("UPDATE inventory_items SET quantity=499 WHERE character_id=$1 AND definition_id='dragon-ball-dust'",[hero]);
  assert.equal(String(await dust()),'499');

  // Szkic niczego nie zmienia; po publikacji następne żądanie pokazuje nowe wartości w dymku i u kowala.
  const seen=async()=>{
   const [bag,shop,smith]=[await run.inventory(),await run.shop(),await run.smith()];
   return {bag:bag.items.find(i=>i.definition_id===items.smith).view.stats.techniqueAttackMax,
    shop:shop.stock.find(i=>i.definition_id===items.plain).definition.name,
    smith:smith.items.find(i=>i.name&&i.preview&&i.level===2&&i.image===bag.items.find(x=>x.definition_id===items.smith).definition.image).preview.current.techniqueAttackMax};
  };
  const before=await seen();
  const data=async id=>(await pool.query("SELECT d.data FROM content_definitions d JOIN content_revisions r ON r.id=d.revision_id WHERE r.status='published' AND d.kind='item' AND d.definition_id=$1",[id])).rows[0].data;
  const blade=await data(items.smith),kimono=await data(items.plain);
  const draft=await draftCopy(pool,[
   ['item',items.smith,{...blade,base:{...blade.base,techniqueAttackMax:blade.base.techniqueAttackMax*3}}],
   ['item',items.plain,{...kimono,name:'Kimono po publikacji'}]
  ]);
  assert.deepEqual(await seen(),before,'szkic');
  await publishRevision(pool,draft.parent,draft.id);
  const after=await seen();
  assert.ok(after.bag>before.bag,'dymek');
  assert.ok(after.smith>before.smith,'kowal');
  assert.equal(after.shop,'Kimono po publikacji');
 }finally{await pool.end();}
});
