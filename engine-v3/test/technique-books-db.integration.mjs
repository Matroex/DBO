import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {openUsableItem,add} from '../src/inventory/usable-items.mjs';
import {loadOwnedTechniques} from '../src/character/technique-catalog.mjs';
import {techniqueUpgradeService} from '../src/character/technique-upgrade.mjs';
import {previewName} from '../src/character/technique-books.mjs';

const rewinder='miniaturowy-cofacz-czasu';
const pass=()=>0,fail=()=>9999;

test('[49] księgi techniki i rozwoju: limit, cofacz, obca rasa i brak podwójnego zużycia',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
 const tx=async run=>{const c=await pool.connect();try{await c.query('BEGIN');const r=await run(c);await c.query('COMMIT');return r;}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}};
 let hero;
 try{
  const {rows:[rev]}=await pool.query("SELECT id FROM content_revisions WHERE status='published'");
  const {rows:[account]}=await pool.query("INSERT INTO accounts(login,password_hash) VALUES($1,'test') RETURNING id",['bk_'+randomUUID()]);
  ({rows:[hero]}=await pool.query("INSERT INTO characters(account_id,name,race_id,slot,level,experience,creation_revision_id) VALUES($1,$2,'ziemianin',0,10,0,$3) RETURNING id",[account.id,'Bk '+randomUUID().slice(0,8),rev.id]));
  const give=(id,n=1)=>tx(c=>add(c,hero.id,rev.id,id,n));
  const count=async id=>Number((await pool.query('SELECT COALESCE(sum(quantity),0) AS n FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero.id,id])).rows[0].n);
  const use=async(id,roll=pass)=>{
   const {rows:[item]}=await pool.query('SELECT id FROM inventory_items WHERE character_id=$1 AND definition_id=$2',[hero.id,id]);
   return tx(c=>openUsableItem(c,{characterId:hero.id,itemId:item.id,operationId:randomUUID(),roll}));
  };
  // Galick Gun jest tylko dla Saiyan: dla Ziemianina to obca rasa.
  const unlock='ksiega-techniki-galick_gun',read='ksiega-rozwoju-galick_gun',other='ksiega-rozwoju-kiko';
  assert.equal(previewName(unlock,'x'),'Księga techniki');
  assert.equal(previewName(read,'x'),'Księga rozwoju techniki');

  await give(read,11);
  await assert.rejects(use(read),/technique_book_missing/);
  await give(unlock,2);
  assert.equal((await use(unlock)).effect.book.name,'Galick Gun');
  await assert.rejects(use(unlock),/technique_owned/);
  assert.equal(await count(unlock),1,'niepotrzebna księga się nie zużywa');
  assert.deepEqual(await loadOwnedTechniques(pool,hero.id,rev.id,{all:true}),[],'zablokowanej nie da się użyć');

  // Równoległe kliknięcia: jedno czytanie, jedna zużyta księga.
  const results=await Promise.allSettled([use(read),use(read),use(read)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  for(const r of results.filter(r=>r.status==='rejected'))assert.match(r.reason.message,/technique_read_today/);
  assert.equal(await count(read),10);

  // Limit jest na technikę: druga ma własny.
  await give('ksiega-techniki-kiko');await give(other,2);
  await use('ksiega-techniki-kiko');
  assert.equal((await use(other,fail)).effect.book.success,false);
  assert.equal(await count(other),1,'nieudane czytanie zużywa księgę');
  await assert.rejects(use(other),/technique_read_today/);

  await give(rewinder,12);
  assert.equal((await use(rewinder)).effect.book.reset,2);
  await assert.rejects(use(rewinder),/rewinder_no_limit/);
  assert.equal(await count(rewinder),11,'bez limitu cofacz się nie zużywa');

  const failed=(await use(read,fail)).effect.book;
  assert.deepEqual([failed.success,failed.successes],[false,1],'nieudane nie cofa postępu');
  for(let successes=2;successes<=10;successes++){
   await use(rewinder);
   await give(read);
   const done=(await use(read)).effect.book;
   assert.deepEqual([done.successes,done.unlocked],[successes,successes===10]);
  }
  const before=await count(read);
  await assert.rejects(use(read),/technique_owned/);
  await assert.rejects(use(unlock),/technique_owned/);
  assert.equal(await count(read),before);

  const [owned]=await loadOwnedTechniques(pool,hero.id,rev.id);
  assert.deepEqual([owned.id,owned.level],['galick_gun',1]);
  const view=await techniqueUpgradeService(pool,account.id,hero.id);
  assert.deepEqual(view.techniques.map(t=>t.id),['galick_gun']);
  assert.equal(view.techniques[0].upgrade.to,2,'ulepszanie jak u właściwej rasy');
  assert.deepEqual(view.locked.map(t=>[t.id,t.successes,t.chancePct]),[['kiko',0,90]]);
 }finally{
  if(hero)await pool.query('DELETE FROM characters WHERE id=$1',[hero.id]);
  await pool.end();
 }
});
