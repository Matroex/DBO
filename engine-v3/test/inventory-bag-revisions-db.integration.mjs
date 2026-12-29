import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {loadBagRows} from '../src/inventory/repository.mjs';

test('bag slots come from the published revision first, then the passed one, never from others',async()=>{
 const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});const c=await pool.connect();
 try{
  await c.query('BEGIN');
  const draft=async items=>{
   const id=(await c.query('INSERT INTO content_revisions(schema_version) VALUES(1) RETURNING id')).rows[0].id;
   for(const [item,slot] of Object.entries(items))await c.query("INSERT INTO content_definitions(revision_id,kind,definition_id,data) VALUES($1,'item',$2,$3)",[id,item,{slot}]);
   return id;
  };
  const published=await draft({both:'bron',live:'pas'});
  const passed=await draft({both:'zbroja',passed:'buty'});
  const other=await draft({passed:'opaska',other:'pierscien'});
  const archived=await draft({old:'rekawice'});
  await c.query("UPDATE content_revisions SET status='archived' WHERE status='published'");
  await c.query("UPDATE content_revisions SET status='published' WHERE id=$1",[published]);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[archived]);
  const account=(await c.query('INSERT INTO accounts(login,password_hash) VALUES($1,$2) RETURNING id',['bag_'+randomUUID(),'test'])).rows[0].id;
  const character=(await c.query("INSERT INTO characters(account_id,name,race_id,slot) VALUES($1,'Bag revisions','saiyan',0) RETURNING id",[account])).rows[0].id;
  const items=['both','live','passed','other','old'];
  for(const [cell,item] of items.entries())await c.query("INSERT INTO inventory_items(character_id,definition_id,quality_id,quantity,bag_slot) VALUES($1,$2,'common',1,$3)",[character,item,cell]);
  const slots=async revision=>(await loadBagRows(c,character,revision)).map(row=>row.definition.slot);
  assert.deepEqual(await slots(null),['bron','pas',null,null,null]);
  assert.deepEqual(await slots(published),['bron','pas',null,null,null]);
  assert.deepEqual(await slots(passed),['bron','pas','buty',null,null]);
  assert.deepEqual(await slots(other),['bron','pas','opaska','pierscien',null]);
  assert.deepEqual(await slots(archived),['bron','pas',null,null,'rekawice']);
  await c.query("UPDATE content_revisions SET status='archived' WHERE id=$1",[published]);
  assert.deepEqual(await slots(passed),['zbroja',null,'buty',null,null]);
  assert.deepEqual(await slots(null),[null,null,null,null,null]);
 }finally{await c.query('ROLLBACK');c.release();await pool.end();}
});
